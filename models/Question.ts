import mongoose, { Schema, Document } from "mongoose";

export interface IAppearance {
  examYear: string;
  questionNumber: string;
  marks: number;
  originalWording: string;
}

export interface IQuestion extends Document {
  subjectCode: string;  
  moduleNumber: number;  
  canonicalText: string; 
  topicTag: string;       
  embedding: number[];      
  appearances:IAppearance[];
  repeatCount: number;      
  cachedAiAnswers?: Map<string, string>;
}

const QuestionSchema = new Schema<IQuestion>({
  subjectCode: { type: String, required: true, index: true },
  moduleNumber: { type: Number, required: true, min: 1, max: 5 },
  canonicalText: { type: String, required: true },
  topicTag: { type: String, required: true },
  embedding: { type: [Number], required: true }, 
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