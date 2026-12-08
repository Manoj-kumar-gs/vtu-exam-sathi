"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SubjectItem } from "@/types/exam";

interface UploadModalProps {
  subjects: SubjectItem[];
  onUploadComplete: (tab: "syllabus" | "pyq", subjectCode?: string) => void;
}

const MAX_DIRECT_BYTES = 4 * 1024 * 1024; // 4.0 MB guard below Vercel's 4.5 MB body cap

export default function UploadModal({
  subjects,
  onUploadComplete,
}: UploadModalProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"syllabus" | "pyq">("syllabus");

  // Auth & form state
  const [adminKey, setAdminKey] = useState("");
  const [subjectCode, setSubjectCode] = useState(subjects[0]?.subjectCode || "");
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg("");
    setStatusMsg("");
    const picked = e.target.files?.[0] || null;
    if (!picked) return;

    if (picked.type !== "application/pdf" && !picked.name.toLowerCase().endsWith(".pdf")) {
      setErrorMsg("Please select a valid PDF file.");
      return;
    }

    if (picked.size > MAX_DIRECT_BYTES) {
      setErrorMsg("PDF exceeds 4.0 MB direct upload limit. Compress or split the PDF first.");
      return;
    }

    setFile(picked);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setStatusMsg("");

    if (!adminKey.trim()) {
      setErrorMsg("Admin secret key is required.");
      return;
    }
    if (!file) {
      setErrorMsg("Please choose a PDF file to upload.");
      return;
    }
    if (activeTab === "pyq" && !subjectCode.trim()) {
      setErrorMsg("Please select a subject code for the PYQ paper.");
      return;
    }

    setSubmitting(true);
    setStatusMsg("Uploading PDF and running Gemini extraction...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      if (activeTab === "pyq") {
        formData.append("subjectCode", subjectCode.trim().toUpperCase());
      }

      const endpoint =
        activeTab === "syllabus" ? "/api/upload/syllabus" : "/api/upload/pyq";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "x-admin-key": adminKey.trim(),
        },
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Upload failed (${res.status})`);
      }

      setStatusMsg(data.message || "Uploaded and processed successfully!");
      const uploadedCode =
        data.subjectCode || (activeTab === "pyq" ? subjectCode.trim().toUpperCase() : undefined);

      setFile(null);
      onUploadComplete(activeTab, uploadedCode);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to upload PDF.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="cursor-pointer text-slate-500" variant="outline" size="sm" />}>
        Upload PDFs
      </DialogTrigger>

      <DialogContent className="bg-slate-900 border-slate-800 text-slate-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-white">Upload VTU PDFs</DialogTitle>
        </DialogHeader>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveTab("syllabus");
              setErrorMsg("");
              setStatusMsg("");
            }}
            className={`py-1.5 text-xs font-medium rounded-md transition ${
              activeTab === "syllabus"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            } cursor-pointer`}
          >
            Subject Syllabus PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("pyq");
              setErrorMsg("");
              setStatusMsg("");
              if (!subjectCode && subjects[0]) {
                setSubjectCode(subjects[0].subjectCode);
              }
            }}
            className={`py-1.5 text-xs font-medium rounded-md transition ${
              activeTab === "pyq"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            } cursor-pointer`}
          >
            Question Paper (PYQ) PDF
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Admin Secret Key</label>
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter ADMIN_SECRET_KEY"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>

          {activeTab === "pyq" && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">Subject Code</label>
              <select
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white"
              >
                <option value="">Select subject...</option>
                {subjects.map((s) => (
                  <option key={s._id} value={s.subjectCode}>
                    {s.subjectCode} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              {activeTab === "syllabus" ? "Syllabus PDF (Max 4 MB)" : "PYQ Question Paper PDF (Max 4 MB)"}
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-800 file:text-slate-200 hover:file:bg-slate-700"
            />
            {file && (
              <p className="text-xs text-slate-400 mt-1">
                Selected: <span className="text-slate-200">{file.name}</span> (
                {(file.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {statusMsg && !errorMsg && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
              {statusMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={submitting}
              className="text-slate-200 hover:text-slate-600 cursor-pointer"
            >
              Close
            </Button>
            <Button type="submit" disabled={submitting} className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white">
              {submitting ? "Processing..." : "Upload & Extract"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
