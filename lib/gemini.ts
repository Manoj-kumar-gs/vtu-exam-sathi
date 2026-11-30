// lib/gemini.ts
import { GoogleGenAI } from "@google/genai";

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  apiVersion: "v1beta",
});

type GenerateParams = Parameters<typeof ai.models.generateContent>[0];

export async function generateContentWithRetry(
  params: GenerateParams,
  maxRetries = 3
) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (error: any) {
      const msg = String(error?.message || "");
      const isOverloaded =
        error?.status === 503 ||
        error?.status === 429 ||
        msg.includes("503") ||
        msg.includes("UNAVAILABLE");

      if (!isOverloaded || attempt === maxRetries) {
        throw error;
      }

      // Waits 2s on 1st retry, 4s on 2nd retry
      const delayMs = attempt * 2000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw new Error("Gemini request failed after retries");
}