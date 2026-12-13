import { CalendarDays, Play } from "lucide-react";
import {
  MINISTRY_TIMEZONE,
  type PublicGatheringOccurrence,
  type PublicGatheringSeries,
} from "@/lib/gatherings";

export function formatGatheringDate(
  startsAt: string,
  timezone = MINISTRY_TIMEZONE,
): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(startsAt));
}

export function GatheringCard({
  occurrence,
  series,
}: {
  occurrence: PublicGatheringOccurrence;
  series?: PublicGatheringSeries;
}) {
  return (
    <article className="border-t border-[#d6e3df] py-7">
      <time dateTime={occurrence.startsAt} className="flex items-center gap-2 text-sm text-[#455e60]">
        <CalendarDays className="size-4" />{formatGatheringDate(occurrence.startsAt)}
      </time>
      <h3 className="mt-3 font-display text-3xl font-normal">{occurrence.title || series?.name}</h3>
      {occurrence.scripture && <p className="mt-2 font-semibold">{occurrence.scripture}</p>}
      {occurrence.description && <p className="mt-3 max-w-2xl">{occurrence.description}</p>}
      {occurrence.status === "completed" && occurrence.replayUrl && (
        <a className="tide-button mt-5" data-pause-music href={occurrence.replayUrl} target="_blank" rel="noopener noreferrer">
          <Play size={16} /> Watch replay
        </a>
      )}
    </article>
  );
}
