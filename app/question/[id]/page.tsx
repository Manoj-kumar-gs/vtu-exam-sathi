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

const MARK_OPTIONS = [6, 8, 10] as const;

function QuestionAnswerContent() {
    const params = useParams();
    const id = params?.id as string;

    const [question, setQuestion] = useState<QuestionDetail | null>(null);
    const [selectedMarks, setSelectedMarks] = useState<number>(8);
    const [customMarks, setCustomMarks] = useState<string>("");
    const [answer, setAnswer] = useState<string>("");
    const [isCached, setIsCached] = useState<boolean>(false);

    const [loadingQuestion, setLoadingQuestion] = useState<boolean>(true);
    const [generating, setGenerating] = useState<boolean>(false);
    const [error, setError] = useState<string>("");

    // 1. Load question details and check if default marks answer is already cached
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

                // Default to highest recorded marks (fallback 8)
                const recordedMarks = q.appearances.map((a) => a.marks).filter((m) => m > 0);
                const defaultMarks = recordedMarks.length > 0 ? Math.max(...recordedMarks) : 8;
                setSelectedMarks(defaultMarks);

                if (!MARK_OPTIONS.includes(defaultMarks as (typeof MARK_OPTIONS)[number])) {
                    setCustomMarks(String(defaultMarks));
                }

                setSelectedMarks(defaultMarks);

                // Immediately show cached answer if it already exists in MongoDB
                const existing = q.cachedAiAnswers?.[String(defaultMarks)];
                if (existing) {
                    setAnswer(existing);
                    setIsCached(true);
                }
            } catch (err: any) {
                setError(err.message || "Something went wrong");
            } finally {
                setLoadingQuestion(false);
            }
        }

        fetchQuestion();
    }, [id]);

    // 2. Switch between 6M, 8M, and 10M tabs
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

    function handleApplyCustomMarks(e: React.FormEvent) {
        e.preventDefault();
        const parsed = Number(customMarks);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 20) {
            setError("Enter a valid mark value between 1 and 20.");
            return;
        }
        handleMarkChange(parsed);
    }


    // 3. Call POST /api/questions/[id]/answer to generate & cache answer
    async function handleGenerateAnswer() {
        if (!id) return;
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

            // Update local state so switching back to this mark tab is instant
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
            <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center gap-4">
                <p className="text-red-400">{error || "Question not found."}</p>
                <Link
                    href="/"
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm"
                >
                    ← Back to Explorer
                </Link>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-slate-950 text-slate-100 pb-16">
            {/* Top Bar */}
            <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
                <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
                    <Link
                        href="/"
                        className="text-sm text-indigo-400 hover:text-indigo-300 font-medium"
                    >
                        ← Back to PYQ Bank
                    </Link>
                    <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-medium">
                        {question.subjectCode} • Module {question.moduleNumber}
                    </span>
                </div>
            </header>

            <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
                {/* Question Card */}
                <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 text-xs rounded bg-indigo-500/15 text-indigo-300">
                            {question.topicTag}
                        </span>
                        {question.repeatCount >= 2 && (
                            <span className="px-2.5 py-0.5 text-xs font-semibold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                Asked {question.repeatCount}x in VTU Exams
                            </span>
                        )}
                    </div>

                    <h1 className="text-lg sm:text-xl font-semibold text-white leading-relaxed">
                        {question.canonicalText}
                    </h1>

                    {/* Past Exam Appearances */}
                    <div className="pt-2 border-t border-slate-800">
                        <p className="text-xs text-slate-400 mb-2">Past VTU Appearances:</p>
                        <div className="flex flex-wrap gap-2">
                            {question.appearances.map((app, idx) => (
                                <span
                                    key={idx}
                                    className="px-2.5 py-1 text-xs rounded bg-slate-950 border border-slate-800 text-slate-300"
                                >
                                    {app.examYear} • Q{app.questionNumber} ({app.marks} Marks)
                                </span>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Mark Selector + Generate Controls */}
                <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400 mr-1">Answer Length:</span>
                        {MARK_OPTIONS.map((m) => {
                            const hasCached = Boolean(question.cachedAiAnswers?.[String(m)]);
                            return (
                                <button
                                    key={m}
                                    onClick={() => handleMarkChange(m)}
                                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition flex items-center gap-1.5 ${selectedMarks === m
                                        ? "bg-indigo-600 text-white"
                                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                        } cursor-pointer`}
                                >
                                    {m} Marks
                                    {hasCached && (
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Cached" />
                                    )}
                                </button>

                            );
                        })}
                    </div>
                    <form onSubmit={handleApplyCustomMarks} className="flex items-center gap-2">
                        <input
                            type="number"
                            min={1}
                            max={20}
                            value={customMarks}
                            onChange={(e) => setCustomMarks(e.target.value)}
                            placeholder="Custom M"
                            aria-label="Custom marks"
                            className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                            type="submit"
                            className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                        >
                            Set
                        </button>
                    </form>



                    {!answer && (
                        <button
                            onClick={handleGenerateAnswer}
                            disabled={generating}
                            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition cursor-pointer"
                        >
                            {generating
                                ? `Generating ${selectedMarks}M Answer...`
                                : `Generate ${selectedMarks}M AI Answer`}
                        </button>
                    )}
                </section>

                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm rounded-xl p-4">
                        {error}
                    </div>
                )}

                {/* AI Answer Display */}
                {answer && (
                    <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <h2 className="text-sm font-semibold text-white">
                                VTU Exam Answer ({selectedMarks} Marks)
                            </h2>
                            <span
                                className={`text-xs px-2.5 py-0.5 rounded ${isCached
                                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                    : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                                    }`}
                            >
                                {isCached ? "⚡ Instant Cache" : "✨ Freshly Generated & Cached"}
                            </span>
                        </div>

                        <article className="prose prose-invert prose-sm sm:prose-base max-w-none prose-headings:text-indigo-300 prose-strong:text-white prose-code:text-emerald-300">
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
                    <p className="text-slate-400 animate-pulse">Loading question...</p>
                </main>
            }
        >
            <QuestionAnswerContent />
        </Suspense>
    );
}

