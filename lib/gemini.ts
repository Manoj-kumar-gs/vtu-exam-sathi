// lib/gemini.ts
import { GoogleGenAI } from "@google/genai";

export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
  apiVersion: "v1beta",
});

type GenerateParams = Parameters<typeof ai.models.generateContent>[0];

const FALLBACK_MODELS = [
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
  "gemini-3.6-flash",
];

function isRetryableError(error: any): boolean {
  const status = error?.status;
  const code = String(error?.code || error?.cause?.code || "");
  const msg = String(error?.message || error?.cause?.message || "");

  return (
    status === 503 ||
    status === 429 ||
    status === 408 ||
    (typeof status === "number" && status >= 500) ||
    code === "ECONNRESET" ||
    code === "ETIMEDOUT" ||
    code === "EPIPE" ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("ECONNRESET") ||
    msg.includes("fetch failed")
  );
}

export async function generateContentWithRetry(
  params: GenerateParams,
  maxRetriesPerModel = 2
) {
  const modelsToTry = Array.from(
    new Set([params.model, ...FALLBACK_MODELS].filter(Boolean))
  );
  let lastError: any;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= maxRetriesPerModel; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model,
        });
      } catch (error: any) {
        lastError = error;
        const status = error?.status;
        const msg = String(error?.message || "");

        // Jump straight to next model if model ID isn't found
        if (status === 404 || msg.includes("NOT_FOUND")) {
          console.warn(`Model ${model} not found (404), trying next model...`);
          break;
        }

        // Stop immediately on permanent client errors (e.g., 400 / 403)
        if (!isRetryableError(error)) {
          throw error;
        }

        if (attempt < maxRetriesPerModel) {
          const delayMs = attempt * 1000 + Math.floor(Math.random() * 400);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    console.warn(`Model ${model} busy or connection reset, trying next fallback...`);
  }

  throw lastError || new Error("All AI models are currently busy.");
}
