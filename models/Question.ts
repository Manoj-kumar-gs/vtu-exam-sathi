// models/Question.ts
import mongoose, { Schema, Document } from "mongoose";

export interface IAppearance {
  examYear: string;
  questionNumber: string;
  marks: number;
  originalWording: string;
}

export interface IQuestion extends Document {
  subjectCode: string;       // Links to Subject (e.g., "BPHYS102")
  moduleNumber: number;      // 1 to 5 (mapped by AI using Syllabus)
  canonicalText: string;     // The main question text shown to students
  topicTag: string;          // Short sub-topic from syllabus (e.g., "Laser Action")
  embedding: number[];       // Array of numbers from Gemini Embedding API for Vector Search
  appearances:IAppearance[];
  repeatCount: number;       // Automatically equals appearances.length
  cachedAiAnswers?: Record<string, string>; // Saved RAG answer so you don't pay API cost twice!
}

const QuestionSchema = new Schema<IQuestion>({
  subjectCode: { type: String, required: true, index: true },
  moduleNumber: { type: Number, required: true, min: 1, max: 5 },
  canonicalText: { type: String, required: true },
  topicTag: { type: String, required: true },
  embedding: { type: [Number], required: true }, // Used by MongoDB $vectorSearch
  appearances: [
    {
      examYear: { type: String, required: true },
      questionNumber: { type: String, required: true },
      marks: { type: Number, required: true },
      originalWording: { type: String, required: true },
    },
  ],
  repeatCount: { type: Number, default: 1, index: true },
  cachedAiAnswers: { //In Mongoose, type: Map with of: String defines a key-value dictionary where the keys are dynamic strings and every value must be a String.
    type: Map,
    of: String,
    default: {},
  },
});

export const Question =
  mongoose.models.Question || mongoose.model<IQuestion>("Question", QuestionSchema);