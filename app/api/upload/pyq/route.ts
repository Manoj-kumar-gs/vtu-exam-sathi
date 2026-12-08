// app/api/upload/pyq/route.ts
import { NextRequest, NextResponse } from "next/server";
import { promise, z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { Subject } from "@/models/Subject";
import { Question } from "@/models/Question";
import { PyqExtractionSchema } from "@/lib/schemas";
import { generateQuestionEmbedding } from "@/lib/embeddings";
import { generateContentWithRetry } from "@/lib/gemini";
const SIMILARITY_THRESHOLD = 0.92;

export async function POST(req: NextRequest) {
  try {
    // 1. Admin authentication
    const adminKey = req.headers.get("x-admin-key");
    if (adminKey !== process.env.ADMIN_SECRET_KEY) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Read PDF file and subjectCode from FormData
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawSubjectCode = formData.get("subjectCode") as string | null;

    if (!file || !rawSubjectCode) {
      return NextResponse.json(
        { error: "Both 'file' (PDF) and 'subjectCode' are required" },
        { status: 400 }
      );
    }

    function normalizeSubjectCode(raw: string): string {
      const firstCode = raw.split("/")[0].trim().toUpperCase();
      // Converts Sem-2 suffix (e.g., "1BCHES202" or "BPHYS202") to Sem-1 ("1BCHES102" / "BPHYS102")
      return firstCode.replace(/2(\d{2})$/, "1$1");
    }
    const subjectCode = normalizeSubjectCode(rawSubjectCode.trim().toUpperCase());

    // 3. Fetch the Subject syllabus so Gemini maps questions to exact modules
    await connectDB();
    const subject = await Subject.findOne({ subjectCode });
    if (!subject) {
      return NextResponse.json(
        { error: `Subject ${subjectCode} not found. Upload its syllabus PDF first.` },
        { status: 404 }
      );
    }

    // 4. Convert PYQ PDF to Base64 and extract all questions via Gemini
    const bytes = await file.arrayBuffer();
    const base64Pdf = Buffer.from(bytes).toString("base64");

    const pdfResponse = await generateContentWithRetry({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: [
        {
          inlineData: {
            data: base64Pdf,
            mimeType: "application/pdf",
          },
        },
        `Extract the exam session/year and every sub-question (e.g., 1a, 1b, 2a...) with its marks from this VTU question paper.

     How to determine moduleNumber (1-5):
     1. If the question paper explicitly groups questions under Module headings (e.g., "Module-1", "Module-2"), assign that moduleNumber directly and verify it against the syllabus below.
     2. If the question paper is combined without Module headings, read the question and match it to the most accurate moduleNumber (1-5) using this official syllabus:
     ${JSON.stringify(subject.modules)}`,
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(PyqExtractionSchema),
      },
    });

    const parsedPyq = PyqExtractionSchema.parse(
      JSON.parse(pdfResponse.text || "{}")
    );

    // 5. Duplicate paper guard: prevent inflating repeatCount if this paper was already uploaded
    if (subject.ingestedPapers.includes(parsedPyq.examYear)) {
      return NextResponse.json(
        {
          error: `Paper '${parsedPyq.examYear}' has already been ingested for ${subjectCode}.`,
        },
        { status: 409 }
      );
    }

    let insertedCount = 0;
    let mergedCount = 0;

    // 6. Embed each question and compare only against previously uploaded papers
    for (const q of parsedPyq.questions) {
      const embedding = await generateQuestionEmbedding(q.canonicalText);

      const matches = await Question.aggregate([
        {
          $vectorSearch: {
            index: "question_vector_index",
            path: "embedding",
            queryVector: embedding,
            numCandidates: 50,
            limit: 1,
            filter: { subjectCode }, // Uses only your existing indexed field
          },
        },
        {
          $project: {
            _id: 1,
            canonicalText: 1,
            appearances: 1,
            score: { $meta: "vectorSearchScore" },
          },
        },
      ]);

      const bestMatch = matches[0];
      const newAppearance = {
        examYear: parsedPyq.examYear,
        questionNumber: q.questionNumber,
        marks: q.marks,
        originalWording: q.originalWording,
      };

      const alreadyMergedFromThisPaper = bestMatch?.appearances?.some(
        (app: { examYear: string }) => app.examYear === parsedPyq.examYear
      );

      if (bestMatch && bestMatch.score >= SIMILARITY_THRESHOLD && !alreadyMergedFromThisPaper) {
        await Question.findByIdAndUpdate(bestMatch._id, {
          $push: { appearances: newAppearance },
          $inc: { repeatCount: 1 },
        });
        mergedCount++;
      } else {
        await Question.create({
          subjectCode,
          moduleNumber: q.moduleNumber,
          canonicalText: q.canonicalText,
          topicTag: q.topicTag,
          embedding,
          appearances: [newAppearance],
          repeatCount: 1,
        });
        insertedCount++;
      }
    }

    // 7. Record this examYear in Subject.ingestedPapers
    await Subject.findByIdAndUpdate(subject._id, {
      $addToSet: { ingestedPapers: parsedPyq.examYear },
    });

    return NextResponse.json({
      message: "PYQ processed and deduplicated successfully",
      examYear: parsedPyq.examYear,
      totalExtracted: parsedPyq.questions.length,
      newQuestionsAdded: insertedCount,
      repeatedQuestionsMerged: mergedCount,
    });
  } catch (error: any) {
    console.error("PYQ upload error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process PYQ PDF" },
      { status: 500 }
    );
  }
}