import { useEffect, useState } from "react";
import { CirclePlay } from "lucide-react";
import type { SiteContent } from "@/lib/data";
import type { PublicGatheringsResponse } from "@/lib/gatherings";
import { GatheringCard } from "./GatheringCard";

type Recording = SiteContent["youtubeVideos"][number];

function publishedVideo(video: Recording) {
  try {
    const url = new URL(video.url);
    return url.protocol === "https:" && ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"].includes(url.hostname);
  } catch {
    return false;
  }
}

export function MessageArchive({ data }: { data: PublicGatheringsResponse | null }) {
  const [videos, setVideos] = useState<Recording[] | null>(null);
  const [error, setError] = useState(false);
  const recent = data?.recent.filter((item) => item.id !== data.featured?.id) ?? [];
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/content", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const payload = await response.json();
        setVideos(Array.isArray(payload.youtubeVideos) ? payload.youtubeVideos.filter(publishedVideo) : []);
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, []);
  const lessons = (videos ?? []).filter((v) => !data?.recent.some((o) => o.replayUrl === v.url));
  return (
    <section id="messages" className="tide-wrap py-16 sm:py-24">
      <h2 className="tide-heading mb-8">Past messages</h2>
      {recent.map((item) => <GatheringCard key={item.id} occurrence={item} series={data?.series.find((s) => s.id === item.seriesId)} />)}
      {lessons.map((video) => (
        <a key={video.id} data-pause-music href={video.url} target="_blank" rel="noopener noreferrer"
          className="flex items-center justify-between gap-6 border-t border-[#d6e3df] py-7 hover:text-[#13585b]">
          <div>
            <p className="mb-2 text-sm text-[#455e60]">{video.date} {video.scripture && <> · {video.scripture}</>}</p>
            <h3 className="font-display text-3xl font-normal tracking-tight">{video.title || "Watch on YouTube"}</h3>
          </div>
          <CirclePlay size={42} className="shrink-0" strokeWidth={1.25} />
        </a>
      ))}
      {error && <p>Past videos couldn’t load. Please refresh the page to try again.</p>}
      {!error && videos === null && <p role="status">Loading videos…</p>}
      {!error && videos && !recent.length && !lessons.length && <p>
        {data?.featured?.status === "completed" ? "No additional message recordings have been published yet." : "No message recordings have been published yet."}
      </p>}
    </section>
  );
}
