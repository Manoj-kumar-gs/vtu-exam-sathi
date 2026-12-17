
"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { Appearance } from "@/types/exam";

interface QuestionDetail {
  _id: string;
  subjectCode: string;
  moduleNumber: number;
  canonicalText: string;
  topicTag: string;
  appearances: Appearance[];
  repeatCount: number;
  cachedAiAnswers?: Record<string, string>;
}

function QuestionAnswerContent() {
  const params = useParams();
  const id = params?.id as string;

  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [selectedMarks, setSelectedMarks] = useState<number | null>(null);
  const [answer, setAnswer] = useState<string>("");
  const [isCached, setIsCached] = useState<boolean>(false);
  const [loadingQuestion, setLoadingQuestion] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const recordedMarks = question
    ? Array.from(new Set(question.appearances.map((a) => a.marks))).sort(
        (a, b) => a - b
      )
    : [];

  useEffect(() => {
    if (!id) return;

    async function fetchQuestion() {
      setLoadingQuestion(true);
      setError("");
      try {
        const res = await fetch(`/api/questions/${id}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load question");
        }

        const q: QuestionDetail = data.question;
        setQuestion(q);

        const uniqueMarks = Array.from(
          new Set((q.appearances || []).map((a) => a.marks))
        ).sort((a, b) => a - b);

        const defaultMarks =
          uniqueMarks.length > 0 ? uniqueMarks[uniqueMarks.length - 1] : null;
        setSelectedMarks(defaultMarks);

        const existing =
          defaultMarks !== null
            ? q.cachedAiAnswers?.[String(defaultMarks)]
            : undefined;
        if (existing) {
          setAnswer(existing);
          setIsCached(true);
        } else {
          setAnswer("");
          setIsCached(false);
        }
      } catch (err: any) {
        setError(err.message || "Something went wrong");
      } finally {
        setLoadingQuestion(false);
      }
    }

    fetchQuestion();
  }, [id]);

  function handleMarkChange(marks: number) {
    setSelectedMarks(marks);
    setError("");
    const existing = question?.cachedAiAnswers?.[String(marks)];
    if (existing) {
      setAnswer(existing);
      setIsCached(true);
    } else {
      setAnswer("");
      setIsCached(false);
    }
  }

  async function handleGenerateAnswer() {
    if (selectedMarks === null) return;

    setGenerating(true);
    setError("");
    try {
      const res = await fetch(`/api/questions/${id}/answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marks: selectedMarks }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate answer");
      }

      setAnswer(data.answer);
      setIsCached(Boolean(data.cached));

      setQuestion((prev) =>
        prev
          ? {
              ...prev,
              cachedAiAnswers: {
                ...(prev.cachedAiAnswers || {}),
                [String(selectedMarks)]: data.answer,
              },
            }
          : prev
      );
    } catch (err: any) {
      setError(err.message || "Error generating answer");
    } finally {
      setGenerating(false);
    }
  }

  if (loadingQuestion) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p className="text-slate-400 animate-pulse">Loading question...</p>
      </main>
    );
  }

  if (!question) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-red-400">{error || "Question not found."}</p>
        <Link
          href="/"
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm transition"
        >
          ← Back to PYQ Bank
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-16">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="text-sm text-indigo-400 hover:text-indigo-300 transition"
          >
            ← Back to PYQ Bank
          </Link>
          <span className="text-xs font-semibold text-slate-400">
            {question.subjectCode} · Module {question.moduleNumber}
          </span>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-8 space-y-6">
        {/* Question Card */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-medium">
              {question.topicTag}
            </span>
            {question.repeatCount >= 2 && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-medium">
                Repeated {question.repeatCount}x
              </span>
            )}
          </div>

          <h1 className="text-lg sm:text-xl font-semibold text-white leading-relaxed">
            {question.canonicalText}
          </h1>

          {/* Past VTU Exam Appearances */}
          <div className="flex flex-wrap gap-2 pt-1">
            {question.appearances.map((app, idx) => (
              <span
                key={idx}
                className="text-xs px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-slate-300"
              >
                {app.examYear} · Q{app.questionNumber} · {app.marks}M
              </span>
            ))}
          </div>
        </section>

        {/* Recorded Marks Selector & Generate Trigger */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-400">
              Exam Weightage:
            </span>

            {recordedMarks.map((m) => {
              const hasCached = Boolean(question.cachedAiAnswers?.[String(m)]);
              const isSelected = selectedMarks === m;

              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleMarkChange(m)}
                  disabled={recordedMarks.length === 1}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 transition ${
                    isSelected
                      ? "bg-indigo-600 border-indigo-500 text-white"
                      : "bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800"
                  } ${recordedMarks.length === 1 ? "cursor-default" : "cursor-pointer"}`}
                >
                  <span>{m} Marks</span>
                  {hasCached && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                      title="Cached"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {!answer && selectedMarks !== null && (
            <button
              type="button"
              onClick={handleGenerateAnswer}
              disabled={generating}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white cursor-pointer transition"
            >
              {generating
                ? `Generating ${selectedMarks}M Answer...`
                : `Generate ${selectedMarks}-Mark Answer`}
            </button>
          )}
        </section>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {error}
          </div>
        )}

        {/* Answer Output */}
        {answer && selectedMarks !== null && (
          <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-white">
                VTU Exam Answer ({selectedMarks} Marks)
              </h2>
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                  isCached
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                }`}
              >
                {isCached ? "Instant" : "Freshly Generated & Cached"}
              </span>
            </div>

            <article className="prose prose-invert max-w-none prose-headings:text-indigo-300 prose-strong:text-white prose-code:text-emerald-300">
              <ReactMarkdown>{answer}</ReactMarkdown>
            </article>
          </section>
        )}
      </div>
    </main>
  );
}

export default function QuestionAnswerPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
          <p className="text-slate-400 animate-pulse">Loading...</p>
        </main>
      }
    >
      <QuestionAnswerContent />
    </Suspense>
  );
}
