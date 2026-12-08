export interface Appearance {
  examYear: string;
  questionNumber: string;
  marks: number;
  originalWording: string;
}

export interface QuestionItem {
  _id: string;
  subjectCode: string;
  moduleNumber: number;
  canonicalText: string;
  topicTag: string;
  appearances: Appearance[];
  repeatCount: number;
  score?: number;
}

export interface ModuleItem {
  moduleNumber: number;
  title: string;
  syllabusText: string;
}

export interface LabExperiment {
  experimentNumber: number;
  experimentName: string;
  description: string;
  vivaQuestions: { question: string; answer: string }[];
}

export interface YoutubeResource {
  moduleNumber: number;
  title: string;
  url: string;
}

export interface SubjectItem {
  _id: string;
  subjectCode: string;
  name: string;
  cycle: string;
  ingestedPapers: string[];
  modules: ModuleItem[];
  labExperiments: LabExperiment[];
  youtubeResources: YoutubeResource[];
}
