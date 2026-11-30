import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  apiVersion: "v1beta",
});

export async function generateQuestionEmbedding(text: string): Promise<number[]> {
  const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: text,
    config: {
      outputDimensionality: 768, // Must match numDimensions: 768 in MongoDB Atlas
    },
  });

  const values = response.embeddings?.[0]?.values;
  if (!values || values.length !== 768) {
    throw new Error("Failed to generate 768-dimensional embedding");
  }
  return values;
}