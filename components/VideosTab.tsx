import { YoutubeResource } from "@/types/exam";

export default function VideosTab({ videos }: { videos: YoutubeResource[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {videos.map((vid, idx) => (
        <a
          key={idx}
          href={vid.url}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-4 flex flex-col justify-between transition"
        >
          <div>
            <span className="text-xs font-semibold text-indigo-400">
              Module {vid.moduleNumber}
            </span>
            <h3 className="text-sm font-medium text-white mt-1 line-clamp-2">
              {vid.title}
            </h3>
          </div>
          <span className="text-xs text-indigo-400 mt-3 inline-block">
            Watch on YouTube ↗
          </span>
        </a>
      ))}
    </div>
  );
}
