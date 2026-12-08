// "use client";

// import { useEffect, useState } from "react";
// import { SubjectItem } from "@/types/exam";
// import PyqBank from "@/components/PyqBank";
// import SyllabusTab from "@/components/SyllabusTab";
// import LabVivaTab from "@/components/LabVivaTab";
// import VideosTab from "@/components/VideosTab";

// export default function HomePage() {
//   const [subjects, setSubjects] = useState<SubjectItem[]>([]);
//   const [selectedCode, setSelectedCode] = useState("");
//   const [activeTab, setActiveTab] = useState<"pyqs" | "syllabus" | "lab" | "youtube">("pyqs");
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     async function loadSubjects() {
//       try {
//         const res = await fetch("/api/get_subjects");
//         const data = await res.json();
//         const list: SubjectItem[] = data.subjects || [];
//         setSubjects(list);
//         if (list.length > 0) setSelectedCode(list[0].subjectCode);
//       } catch (err) {
//         console.error("Failed to load subjects:", err);
//       } finally {
//         setLoading(false);
//       }
//     }
//     loadSubjects();
//   }, []);

//   const currentSubject = subjects.find((s) => s.subjectCode === selectedCode);

//   if (loading) {
//     return (
//       <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
//         <p className="text-slate-400 animate-pulse">Loading VTU Subjects...</p>
//       </main>
//     );
//   }

//   return (
//     <main className="min-h-screen bg-slate-950 text-slate-100">
//       {/* Top Navbar & Subject Switcher */}
//       <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
//         <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
//           <div>
//             <h1 className="text-xl font-bold tracking-tight text-white">
//               VTU ExamPrep <span className="text-indigo-400">AI</span>
//             </h1>
//             <p className="text-xs text-slate-400">
//               1st-Year PYQ Frequency Analyzer & Syllabus-Grounded RAG
//             </p>
//           </div>

//           <div className="flex items-center gap-3">
//             <label htmlFor="subject-select" className="text-xs text-slate-400">
//               Subject:
//             </label>
//             <select
//               id="subject-select"
//               value={selectedCode}
//               onChange={(e) => setSelectedCode(e.target.value)}
//               className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
//             >
//               {subjects.map((subj) => (
//                 <option key={subj._id} value={subj.subjectCode}>
//                   {subj.subjectCode} — {subj.name}
//                 </option>
//               ))}
//             </select>
//           </div>
//         </div>
//       </header>

//       {/* Main Content */}
//       <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
//         {currentSubject && (
//           <>
//             {/* Subject Banner + 4-Tab Switcher */}
//             <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
//               <div>
//                 <div className="flex items-center gap-2">
//                   <span className="px-2.5 py-0.5 text-xs font-semibold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
//                     {currentSubject.subjectCode}
//                   </span>
//                   <span className="px-2.5 py-0.5 text-xs rounded bg-slate-800 text-slate-300">
//                     {currentSubject.cycle === "P_CYCLE" ? "Physics Cycle" : "Chemistry Cycle"}
//                   </span>
//                 </div>
//                 <h2 className="text-lg font-semibold text-white mt-1.5">
//                   {currentSubject.name}
//                 </h2>
//               </div>

//               <div className="flex flex-wrap gap-2">
//                 {(
//                   [
//                     { id: "pyqs", label: "PYQ Bank" },
//                     { id: "syllabus", label: "Syllabus (5 Modules)" },
//                     { id: "lab", label: `Lab & Viva (${currentSubject.labExperiments?.length || 0})` },
//                     { id: "youtube", label: `Videos (${currentSubject.youtubeResources?.length || 0})` },
//                   ] as const
//                 ).map((tab) => (
//                   <button
//                     key={tab.id}
//                     onClick={() => setActiveTab(tab.id)}
//                     className={`px-3.5 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${
//                       activeTab === tab.id
//                         ? "bg-indigo-600 text-white"
//                         : "bg-slate-800 text-slate-300 hover:bg-slate-700"
//                     }`}
//                   >
//                     {tab.label}
//                   </button>
//                 ))}
//               </div>
//             </div>

//             {/* Active Tab Component */}
//             {activeTab === "pyqs" && (
//               <PyqBank
//                 subjectCode={currentSubject.subjectCode}
//                 ingestedPapers={currentSubject.ingestedPapers || []}
//               />
//             )}
//             {activeTab === "syllabus" && (
//               <SyllabusTab modules={currentSubject.modules || []} />
//             )}
//             {activeTab === "lab" && (
//               <LabVivaTab experiments={currentSubject.labExperiments || []} />
//             )}
//             {activeTab === "youtube" && (
//               <VideosTab videos={currentSubject.youtubeResources || []} />
//             )}
//           </>
//         )}
//       </div>
//     </main>
//   );
// }
"use client";

import { useCallback, useEffect, useState } from "react";
import { SubjectItem } from "@/types/exam";
import PyqBank from "@/components/PyqBank";
import SyllabusTab from "@/components/SyllabusTab";
import LabVivaTab from "@/components/LabVivaTab";
import VideosTab from "@/components/VideosTab";
import UploadModal from "@/components/UploadModal";

export default function HomePage() {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [activeTab, setActiveTab] = useState<"pyqs" | "syllabus" | "lab" | "youtube">("pyqs");
  const [loading, setLoading] = useState(true);

  const loadSubjects = useCallback(async (preferredCode?: string) => {
    try {
      const res = await fetch("/api/get_subjects");
      const data = await res.json();
      const list: SubjectItem[] = data.subjects || [];
      setSubjects(list);

      if (preferredCode && list.some((s) => s.subjectCode === preferredCode)) {
        setSelectedCode(preferredCode);
      } else if (list.length > 0) {
        setSelectedCode((prev) => prev || list[0].subjectCode);
      }
    } catch (err) {
      console.error("Failed to load subjects:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const currentSubject = subjects.find((s) => s.subjectCode === selectedCode);

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p className="text-slate-400 animate-pulse">Loading VTU Subjects...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar & Subject Switcher */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              VTU ExamPrep <span className="text-indigo-400">AI</span>
            </h1>
            <p className="text-xs text-slate-400">
              1st-Year PYQ Frequency Analyzer &amp; Syllabus-Grounded RAG
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 w-full sm:w-auto min-w-0">
            <label htmlFor="subject-select" className="text-xs text-slate-400 shrink-0">
              Subject:
            </label>
            <select
              id="subject-select"
              value={selectedCode}
              onChange={(e) => setSelectedCode(e.target.value)}
              className="w-full sm:w-auto max-w-full min-w-0 truncate bg-slate-800 border border-slate-700 text-xs sm:text-sm text-white rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              {subjects.map((subj) => (
                <option key={subj._id} value={subj.subjectCode}>
                  {subj.subjectCode} — {subj.name}
                </option>
              ))}
            </select>

            <div className="shrink-0">
              <UploadModal
                subjects={subjects}
                onUploadComplete={(_tab, uploadedCode) => {
                  loadSubjects(uploadedCode);
                }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {currentSubject && (
          <>
            {/* Subject Banner + 4-Tab Switcher */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 text-xs font-semibold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {currentSubject.subjectCode}
                  </span>
                  <span className="px-2.5 py-0.5 text-xs rounded bg-slate-800 text-slate-300">
                    {currentSubject.cycle === "P_CYCLE" ? "Physics Cycle" : "Chemistry Cycle"}
                  </span>
                </div>
                <h2 className="text-lg font-semibold text-white mt-1.5">
                  {currentSubject.name}
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "pyqs", label: "PYQ Bank" },
                    { id: "syllabus", label: "Syllabus (5 Modules)" },
                    {
                      id: "lab",
                      label: `Lab & Viva (${currentSubject.labExperiments?.length || 0})`,
                    },
                    {
                      id: "youtube",
                      label: `Videos (${currentSubject.youtubeResources?.length || 0})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition cursor-pointer ${activeTab === tab.id
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Tab Component */}
            {activeTab === "pyqs" && (
              <PyqBank
                subjectCode={currentSubject.subjectCode}
                ingestedPapers={currentSubject.ingestedPapers || []}
              />
            )}
            {activeTab === "syllabus" && (
              <SyllabusTab modules={currentSubject.modules || []} />
            )}
            {activeTab === "lab" && (
              <LabVivaTab experiments={currentSubject.labExperiments || []} />
            )}
            {activeTab === "youtube" && (
              <VideosTab videos={currentSubject.youtubeResources || []} />
            )}
          </>
        )}
      </div>
    </main>
  );
}
