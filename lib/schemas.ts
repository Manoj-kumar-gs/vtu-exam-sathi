// lib/schemas.ts
import { z } from "zod";

// 1A. Schema for extracting Syllabus PDF + generating Lab Descriptions & Viva Q&A
export const SyllabusExtractionSchema = z.object({
  subjectCode: z.string().describe("Primary Semester-1 VTU subject code only, without '/202', e.g., '1BCHES102' instead of '1BCHES102/202'"),
  name: z.string().describe("Full subject title from the syllabus"),
  cycle: z.enum(["P_CYCLE", "C_CYCLE"]).describe("Whether this belongs to Physics or Chemistry cycle"),
  modules: z
    .array(
      z.object({
        moduleNumber: z.number().int().min(1).max(5),
        title: z.string().describe("Module heading/title"),
        syllabusText: z.string().describe("Complete syllabus topics listed under this module"),
      })
    )
    .length(5)
    .describe("VTU subjects always have exactly 5 modules"),
  labExperiments: z
    .array(
      z.object({
        experimentNumber: z.number().int().min(1).describe("Experiment serial number (1, 2, 3...)"),
        experimentName: z.string().describe("Full title of the practical experiment from the syllabus"),
        description: z
          .string()
          .describe("Concise 3-4 sentence overview covering the aim, principle, and brief procedure of this experiment"),
        vivaQuestions: z
          .array(
            z.object({
              question: z.string().describe("Common VTU practical viva question for this experiment"),
              answer: z.string().describe("Concise, exam-ready viva answer (1-3 sentences)"),
            })
          )
          .describe("3 to 5 important VTU practical viva questions and answers for this experiment"),
      })
    )
    .optional()
    .describe("Extract each experiment if a Practical/List of Experiments section is present; otherwise return an empty array"),
  rawYoutubeUrls: z
    .array(z.string())
    .optional()
    .describe("Extract all YouTube URLs if listed under Web links/Video Lectures; otherwise return an empty array"),
});

// 1B. Schema for mapping oEmbed video titles to Module Number & Topic Name
export const VideoMappingSchema = z.object({
  mappedVideos: z.array(
    z.object({
      url: z.string(),
      title: z.string(),
      moduleNumber: z
        .number()
        .int()
        .min(0)
        .max(5)
        .describe("Matched theory module number (1-5), or 0 if it belongs to a Lab Experiment"),
      topicName: z
        .string()
        .describe("Specific syllabus topic name or lab experiment name covered by this video"),
    })
  ),
});

// 2. Schema for extracting all questions from a single VTU PYQ PDF
export const PyqExtractionSchema = z.object({
  examYear: z.string().describe("Exam session and year printed on the paper, e.g., 'Jan 2025' or 'July 2024'"),
  questions: z.array(
    z.object({
      questionNumber: z.string().describe("Question label on the paper, e.g., '1a', '2b', '5c'"),
      originalWording: z.string().describe("Exact question text from the PDF, excluding sub-question numbers"),
      canonicalText: z
        .string()
        .describe("Clean, standardized version of the question with any OCR typos fixed"),
      marks: z.number().int().min(1).max(20).describe("Marks allotted to this sub-question"),
      moduleNumber: z
        .number()
        .int()
        .min(1)
        .max(5)
        .describe("Matched VTU module number (1-5) based on the provided syllabus"),
      topicTag: z.string().describe("2-4 word syllabus topic tag, e.g., 'Conductometric Sensor'"),
    })
  ),
});

export type SyllabusExtraction = z.infer<typeof SyllabusExtractionSchema>;
export type VideoMapping = z.infer<typeof VideoMappingSchema>;
export type PyqExtraction = z.infer<typeof PyqExtractionSchema>;