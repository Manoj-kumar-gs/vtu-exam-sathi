// app/api/upload/syllabus/route.ts
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { connectDB } from "@/lib/mongodb";
import { Subject } from "@/models/Subject";
import { SyllabusExtractionSchema, VideoMappingSchema } from "@/lib/schemas";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

async function fetchYoutubeTitle(url: string): Promise<string> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`
    );
    if (!res.ok) return "VTU Reference Lecture";
    const data = await res.json();
    return data.title || "VTU Reference Lecture";
  } catch {
    return "VTU Reference Lecture";
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminKey = req.headers.get("x-admin-key");
    if (adminKey !== process.env.ADMIN_SECRET_KEY) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No PDF file provided" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const base64Pdf = Buffer.from(bytes).toString("base64");

    // Step 1: Extract Subject, 5 Modules, Lab Experiments (with description & viva Q&A), and YouTube URLs
    const pdfResponse = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: [
        {
          inlineData: {
            data: base64Pdf,
            mimeType: "application/pdf",
          },
        },
        "Extract the VTU 1st-year subject code, full subject name, cycle (P_CYCLE or C_CYCLE), and all 5 modules with their exact syllabus topics. If a Practical/List of Experiments section is present, extract each experiment number and name, and generate a concise 3-4 sentence description (aim, principle, brief procedure) plus 3 to 5 important VTU viva questions with concise answers for each experiment. If YouTube video links are present, extract all URLs; otherwise return empty arrays.",
      ],
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(SyllabusExtractionSchema),
      },
    });

    const parsedSyllabus = SyllabusExtractionSchema.parse(
      JSON.parse(pdfResponse.text || "{}")
    );

    const rawUrls = parsedSyllabus.rawYoutubeUrls || [];
    let youtubeResources: {
      url: string;
      title: string;
      moduleNumber: number;
      topicName: string;
    }[] = [];

    // Step 2: Fetch YouTube titles via oEmbed and map each video to a Module (1-5) or Lab (0)
    if (rawUrls.length > 0) {
      const videosWithTitles = await Promise.all(
        rawUrls.map(async (url) => ({
          url,
          title: await fetchYoutubeTitle(url),
        }))
      );

      const mapResponse = await ai.models.generateContent({
        model: "gemini-flash-latest",
        contents: `
          Match each YouTube video below to the most relevant VTU Module (1-5) or Lab Experiment (use moduleNumber: 0 for labs) from this syllabus.
          
          Syllabus Modules:
          ${JSON.stringify(parsedSyllabus.modules)}
          
          Lab Experiments:
          ${JSON.stringify(
            (parsedSyllabus.labExperiments || []).map((exp) => ({
              experimentNumber: exp.experimentNumber,
              experimentName: exp.experimentName,
            }))
          )}
          
          YouTube Videos:
          ${JSON.stringify(videosWithTitles)}
        `,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(VideoMappingSchema),
        },
      });

      const parsedMapping = VideoMappingSchema.parse(
        JSON.parse(mapResponse.text || "{}")
      );
      youtubeResources = parsedMapping.mappedVideos;
    }

    // Step 3: Save complete Subject document to MongoDB
    await connectDB();
    const savedSubject = await Subject.findOneAndUpdate(
      { subjectCode: parsedSyllabus.subjectCode.toUpperCase() },
      {
        $set: {
          subjectCode: parsedSyllabus.subjectCode.toUpperCase(),
          name: parsedSyllabus.name,
          cycle: parsedSyllabus.cycle,
          modules: parsedSyllabus.modules,
          labExperiments: parsedSyllabus.labExperiments || [],
          youtubeResources,
        },
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      message: "Syllabus, labs, viva Q&A, and mapped YouTube resources saved successfully",
      subject: savedSubject,
    });
  } catch (error: any) {
    console.error("Syllabus upload error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to process syllabus PDF" },
      { status: 500 }
    );
  }
}