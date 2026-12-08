// models/Subject.ts
import mongoose, { Schema, Document } from "mongoose";

export interface IModule {
  moduleNumber: number;
  title: string;
  syllabusText: string;
}

export interface IVivaQuestion {
  question: string;
  answer: string;
}
 
export interface ILabExperiment {
  experimentNumber: number;
  experimentName: string;
  description: string;
  vivaQuestions: IVivaQuestion[];
}

export interface IYoutubeResource {
  url: string;
  title: string;
  moduleNumber: number; // 1-5 for theory modules, 0 for lab experiments
  topicName: string;
}

export interface ISubject extends Document {
  subjectCode: string;
  name: string;
  cycle: "P_CYCLE" | "C_CYCLE";
  schemeYear: number;
  modules: IModule[];
  labExperiments: ILabExperiment[];
  youtubeResources: IYoutubeResource[];
  ingestedPapers: string[];
}

const SubjectSchema = new Schema<ISubject>({
  subjectCode: { type: String, required: true, unique: true, uppercase: true },
  name: { type: String, required: true },
  cycle: { type: String, enum: ["P_CYCLE", "C_CYCLE"], required: true },
  schemeYear: { type: Number, default: 2025 },
  modules: [
    {
      moduleNumber: { type: Number, required: true, min: 1, max: 5 },
      title: { type: String, required: true },
      syllabusText: { type: String, required: true },
    },
  ],
  labExperiments: {
    type: [
      {
        experimentNumber: { type: Number, required: true },
        experimentName: { type: String, required: true },
        description: { type: String, required: true },
        vivaQuestions: [
          {
            question: { type: String, required: true },
            answer: { type: String, required: true },
          },
        ],
      },
    ],
    default: [],
  },
  youtubeResources: {
    type: [
      {
        url: { type: String, required: true },
        title: { type: String, required: true },
        moduleNumber: { type: Number, required: true, min: 0, max: 5 },
        topicName: { type: String, required: true },
      },
    ],
    default: [],
  },
  ingestedPapers: { type: [String], default: [] },
});

export const Subject =
  mongoose.models.Subject || mongoose.model<ISubject>("Subject", SubjectSchema);