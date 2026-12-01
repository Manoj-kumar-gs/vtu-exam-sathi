// To Display syllabus data in the frontend
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Subject } from "@/models/Subject";

export async function GET() {
  try {
    await connectDB();
    // Fetch all subjects sorted alphabetically by subjectCode
    const subjects = await Subject.find({}).sort({ subjectCode: 1 }).lean();
    console.log("Fetched subjects:", subjects);
    return NextResponse.json({ subjects });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch subjects" },
      { status: 500 }
    );
  }
}