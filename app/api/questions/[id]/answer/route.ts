import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Question } from "@/models/Question";
import { Subject } from "@/models/Subject";
import { generateContentWithRetry } from "@/lib/gemini";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const marks = Number(body.marks) || 8; // Defaults to 8 marks if not specified
    const markKey = String(marks);

    // 1. Fetch the question
    const question = await Question.findById(id);
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    // 2. Check per-mark cache (e.g., cachedAiAnswers.get("6") or cachedAiAnswers.get("10"))
    const existingCachedAnswer = question.cachedAiAnswers?.get(markKey);
    if (existingCachedAnswer) {
      return NextResponse.json({
        answer: existingCachedAnswer,
        marks,
        cached: true,
      });
    }

    // 3. Fetch matching module syllabus for RAG grounding
    const subject = await Subject.findOne({ subjectCode: question.subjectCode }).lean();
    const moduleInfo = subject?.modules?.find(
      (m: any) => m.moduleNumber === question.moduleNumber
    );

    // 4. Generate VTU exam-formatted answer using Gemini + syllabus context
    const aiResponse = await generateContentWithRetry({
      model: "gemini-flash-latest",
      contents: [
        `You are an expert VTU (Visvesvaraya Technological University) 1st-year engineering professor.
Write a clear, high-scoring VTU semester exam answer for **${marks} Marks**.

Subject: ${subject?.name || question.subjectCode} (${question.subjectCode})
Module ${question.moduleNumber}: ${moduleInfo?.title || ""}
Official VTU Syllabus Topics: ${moduleInfo?.topics?.join(", ") || "Standard VTU 1st-year curriculum"}

Question: "${question.canonicalText}"

Formatting rules for ${marks} Marks:
- Stay strictly within the scope of the official VTU syllabus topics listed above.
- Structure with clean Markdown headings, bullet points, key formulas/equations, and a neat ASCII block diagram if the question asks for construction/working.
// - Calibrate depth to ${marks} marks (~${marks * 45}-${marks * 60} words; concise for 6M, thorough with derivation/applications for 8M-10M).`,
      ],
    });

    const generatedAnswer = aiResponse.text || "Unable to generate answer.";

    // 5. Save into cachedAiAnswers under the specific mark key (e.g., "cachedAiAnswers.6")
    await Question.findByIdAndUpdate(id, {
      $set: { [`cachedAiAnswers.${markKey}`]: generatedAnswer },
    });

    return NextResponse.json({
      answer: generatedAnswer,
      marks,
      cached: false,
    });
  } catch (error: any) {
    console.error("RAG answer generation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate answer" },
      { status: 500 }
    );
  }
}
