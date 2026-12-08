import { ModuleItem } from "@/types/exam";

export default function SyllabusTab({ modules }: { modules: ModuleItem[] }) {
  return (
    <div className="grid gap-4 ">
      {modules.map((mod) => {
        const bulletPoints = (mod.syllabusText || "")
          .split(".")
          .map((item) => item.trim())
          .filter(Boolean);

        return (
          <div
            key={mod.moduleNumber}
            className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2"
          >
            <span className="text-xs font-semibold text-indigo-400">
              MODULE {mod.moduleNumber}
            </span>
            <h3 className="text-base font-semibold text-white">{mod.title}</h3>
            <ul className="list-disc list-inside text-xs text-slate-300 space-y-1.5 pt-1 leading-relaxed">
              {bulletPoints.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
