"use client";

import { useState } from "react";
import { LabExperiment } from "@/types/exam";

export default function LabVivaTab({ experiments }: { experiments: LabExperiment[] }) {
  const [openViva, setOpenViva] = useState<Record<number, boolean>>({});

  return (
    <div className="space-y-3">
      {experiments.map((exp) => {
        const descriptionPoints = (exp.description || "")
          .split(".")
          .map((item) => item.trim())
          .filter(Boolean);

        return (
          <div
            key={exp.experimentNumber}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-indigo-400">
                  EXPERIMENT {exp.experimentNumber}
                </span>
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  {exp.experimentName}
                </h3>
                <ul className="list-disc list-inside text-xs text-slate-400 space-y-1 pt-1.5 leading-relaxed">
                  {descriptionPoints.map((point, i) => (
                    <li key={i}>{point}</li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() =>
                  setOpenViva((prev) => ({
                    ...prev,
                    [exp.experimentNumber]: !prev[exp.experimentNumber],
                  }))
                }
                className="shrink-0 px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg cursor-pointer transition"
              >
                {openViva[exp.experimentNumber] ? "Hide Viva" : "Show Viva Q&A"}
              </button>
            </div>

            {openViva[exp.experimentNumber] && (
              <div className="pt-3 mt-3 border-t border-slate-800 space-y-2">
                {exp.vivaQuestions.map((v, idx) => (
                  <div key={idx} className="bg-slate-950 p-3 rounded-lg text-xs">
                    <p className="font-semibold text-indigo-300">Q: {v.question}</p>
                    <p className="text-slate-300 mt-1">A: {v.answer}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
