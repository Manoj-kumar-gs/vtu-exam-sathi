"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { QuestionItem } from "@/types/exam";

interface PyqBankProps {
  subjectCode: string;
  ingestedPapers: string[];
}

export default function PyqBank({ subjectCode, ingestedPapers }: PyqBankProps) {
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [selectedModule, setSelectedModule] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [onlyRepeated, setOnlyRepeated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    setSelectedModule("");
    setSelectedYear("");
    setSearchInput("");
    setActiveQuery("");
    setError("");
  }, [subjectCode]);

  useEffect(() => {
    if (!subjectCode) return;

    const controller = new AbortController();

    async function loadQuestions() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ subjectCode });
        if (selectedModule) params.set("module", selectedModule);
        if (selectedYear) params.set("examYear", selectedYear);
        if (activeQuery) params.set("q", activeQuery);

        const res = await fetch(`/api/vector_search?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(
            data.error || `Failed to load questions (HTTP ${res.status})`
          );
        }

        setQuestions(data.questions || []);
      } catch (err: any) {
        if (err?.name === "AbortError") return;

        console.error("Failed to load questions:", err);
        setQuestions([]);
        setError(
          err?.message ||
            "Unable to load questions. Please check your connection and try again."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadQuestions();

    return () => controller.abort();
  }, [subjectCode, selectedModule, selectedYear, activeQuery, retryTick]);

  const displayedQuestions = onlyRepeated
    ? questions.filter((q) => q.repeatCount >= 2)
    : questions;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setActiveQuery(searchInput.trim());
  }

  return (
    <div className="space-y-4">
      {/* Search & Filter Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Semantic AI search (e.g., 'particle in a box' or 'EV battery')..."
            className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition cursor-pointer"
          >
            AI Search
          </button>
          {activeQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setActiveQuery("");
              }}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm rounded-lg cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
          >
            <option value="">All Modules (1-5)</option>
            {[1, 2, 3, 4, 5].map((m) => (
              <option key={m} value={String(m)}>
                Module {m}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-200 cursor-pointer"
          >
            <option value="">All Exam Sessions</option>
            {ingestedPapers.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none ml-auto">
            <input
              type="checkbox"
              checked={onlyRepeated}
              onChange={(e) => setOnlyRepeated(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            High-Yield Repeated Only (2+ times)
          </label>
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span>
          Showing{" "}
          <strong className="text-slate-200">
            {displayedQuestions.length}
          </strong>{" "}
          {activeQuery ? `semantic matches for "${activeQuery}"` : "questions"}
        </span>
        <span>Click any question to generate AI exam answer →</span>
      </div>

      {/* Question Cards */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
          Fetching questions...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/30 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div className="space-y-1">
            <p className="text-sm font-medium text-red-300">
              Could not load questions
            </p>
            <p className="text-xs text-red-200/80">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => setRetryTick((n) => n + 1)}
            className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 transition cursor-pointer shrink-0"
          >
            Try Again
          </button>
        </div>
      ) : displayedQuestions.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
          No questions found matching your current filters.
        </div>
      ) : (
        <div className="space-y-3">
          {displayedQuestions.map((q) => (
            <Link
              key={q._id}
              href={`/question/${q._id}`}
              className="block bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-4 transition group"
            >
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-800 text-slate-300">
                  Module {q.moduleNumber}
                </span>
                <span className="px-2 py-0.5 text-xs rounded bg-indigo-500/10 text-indigo-300">
                  {q.topicTag}
                </span>
                {q.repeatCount >= 2 && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Asked {q.repeatCount}x
                  </span>
                )}
                {typeof q.score === "number" && (
                  <span className="px-2 py-0.5 text-xs rounded bg-emerald-500/15 text-emerald-300">
                    {(q.score * 100).toFixed(0)}% Match
                  </span>
                )}
              </div>

              <p className="text-sm sm:text-base text-slate-100 group-hover:text-white font-medium leading-relaxed">
                {q.canonicalText}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex flex-wrap gap-2">
                  {q.appearances.map((app, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800"
                    >
                      {app.examYear} • Q{app.questionNumber} ({app.marks}M)
                    </span>
                  ))}
                </div>
                <span className="text-indigo-400 group-hover:translate-x-0.5 transition font-medium">
                  Generate AI Answer →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
