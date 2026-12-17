import mongoose from "mongoose";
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

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid question ID" }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));

    const question = await Question.findById(id);
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    const allowedMarks: number[] = Array.from(
      new Set<number>(
        (question.appearances || [])
          .map((app: { marks: number }) => Number(app.marks))
          .filter((m: number) => Number.isInteger(m) && m > 0)
      )
    ).sort((a, b) => a - b);

    if (allowedMarks.length === 0) {
      return NextResponse.json(
        { error: "No valid exam marks recorded for this question." },
        { status: 400 }
      );
    }

    const requestedMarks =
      body?.marks !== undefined && body?.marks !== null
        ? Number(body.marks)
        : allowedMarks[allowedMarks.length - 1];

    if (!Number.isInteger(requestedMarks) || !allowedMarks.includes(requestedMarks)) {
      return NextResponse.json(
        {
          error: `Answers can only be generated for this question's recorded marks (${allowedMarks.join(", ")}).`,
        },
        { status: 400 }
      );
    }

    const marks = requestedMarks;
    const markKey = String(marks);

    const existingCachedAnswer = question.cachedAiAnswers?.get(markKey);
    if (existingCachedAnswer) {
      return NextResponse.json({
        answer: existingCachedAnswer,
        marks,
        cached: true,
      });
    }

    const subject = await Subject.findOne({
      subjectCode: question.subjectCode,
    }).lean();

    const moduleInfo = subject?.modules?.find(
      (m: { moduleNumber: number }) => m.moduleNumber === question.moduleNumber
    );

    const prompt = [
      "You are an expert VTU (Visvesvaraya Technological University) 1st-year engineering professor.",
      `Write a clear, high-scoring VTU semester exam answer for **${marks} Marks**.`,
      `Subject: ${subject?.name || question.subjectCode} (${question.subjectCode})`,
      `Module ${question.moduleNumber}: ${moduleInfo?.title || ""}`,
      `Official VTU Syllabus Topics: ${moduleInfo?.syllabusText || "Standard VTU 1st-year curriculum"}`,
      `Question: "${question.canonicalText}"`,
      "",
      `Formatting rules for ${marks} Marks:`,
      "- Stay strictly within the scope of the official VTU syllabus topics listed above.",
      "- Do NOT use LaTeX or $ symbols. Write all chemical formulas, Greek letters, and powers using plain Unicode characters (e.g., CaSO₄, SiO₂, 10⁻⁶, λ, θ, °C).",
      "- Structure with clean Markdown headings, bullet points, key formulas/equations, and a neat ASCII block diagram if the question asks for construction/working.",
      `- Calibrate depth to ${marks} marks (~${marks * 45}-${marks * 60} words; concise for 6M, thorough with derivation/applications for 8M-10M).`,
    ].join("\n");

    const aiResponse = await generateContentWithRetry({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: prompt,
    });

    const generatedAnswer = aiResponse.text?.trim();
    if (!generatedAnswer) {
      throw new Error("AI returned an empty answer.");
    }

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
    const msg = String(error?.message || "");
    const isBusy =
      error?.status === 503 ||
      error?.status === 429 ||
      msg.includes("503") ||
      msg.includes("UNAVAILABLE");

    return NextResponse.json(
      {
        error: isBusy
          ? "AI servers are temporarily busy. Please try again in a few seconds."
          : "Failed to generate answer. Please try again.",
      },
      { status: isBusy ? 503 : 500 }
    );
  }
}
