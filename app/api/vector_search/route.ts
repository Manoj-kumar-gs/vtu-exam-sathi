import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Question } from "@/models/Question";
import { generateQuestionEmbedding } from "@/lib/embeddings";

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(req.url);
    const subjectCode = searchParams.get("subjectCode")?.trim().toUpperCase();
    const moduleNumber = searchParams.get("module"); 
    const examYear = searchParams.get("examYear"); 
    const query = searchParams.get("q")?.trim(); 
    if (!subjectCode) {
      return NextResponse.json(
        { error: "subjectCode query parameter is required" },
        { status: 400 }
      );
    }

    if (query) {
      const queryVector = await generateQuestionEmbedding(query);

      const filter: Record<string, any> = { subjectCode };
      if (moduleNumber) filter.moduleNumber = Number(moduleNumber);

      const pipeline: any[] = [
        {
          $vectorSearch: {
            index: "question_vector_index",
            path: "embedding",
            queryVector,
            numCandidates: 50,
            limit: 15,
            filter,
          },
        },
        {
          $project: {
            embedding: 0,
          },
        },
        {
          $addFields: {
            score: { $meta: "vectorSearchScore" },
          },
        },
      ];

      if (examYear) {
        pipeline.push({ $match: { "appearances.examYear": examYear } });
      }

      const questions = await Question.aggregate(pipeline);
      return NextResponse.json({ questions });
    }

    const mongoFilter: Record<string, any> = { subjectCode };
    if (moduleNumber) mongoFilter.moduleNumber = Number(moduleNumber);
    if (examYear) mongoFilter["appearances.examYear"] = examYear;

    const questions = await Question.find(mongoFilter)
      .select("-embedding")
      .sort({ repeatCount: -1, moduleNumber: 1 })
      .lean();

    return NextResponse.json({ questions });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch questions" },
      { status: 500 }
    );
  }
}
