"use client";

import { useState } from "react";
import { ArrowUpRight, Bell, CalendarPlus, Check, Copy, Play } from "lucide-react";
import { eventCalendar } from "@/lib/events/calendar";
import type { PublicGatheringOccurrence } from "@/lib/gatherings";

function downloadCalendar(occurrence: PublicGatheringOccurrence, day: string) {
  const watch = new URL("/watch", location.origin);
  if (day === "Wednesday" || day === "Sunday") watch.searchParams.set("session", day.toLowerCase());
  watch.searchParams.set("date", occurrence.localDate);
  const calendar = eventCalendar({
    id: occurrence.id,
    title: occurrence.title || "L.I.F.E. Ministry",
    description: [occurrence.scripture, occurrence.description, watch.href].filter(Boolean).join("\n"),
    startsAt: occurrence.startsAt,
    endsAt: occurrence.endsAt,
    registrationUrl: watch.href,
    locationType: "online",
    locationLabel: watch.href,
    reminderMinutes: 30,
  });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
  anchor.download = `life-${occurrence.localDate}.ics`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

export function GatheringActions({
  occurrence, day, reminderHref = "/watch#reminded", live,
}: {
  occurrence: PublicGatheringOccurrence;
  day: string;
  reminderHref?: string;
  live: boolean;
}) {
  const [copy, setCopy] = useState("Copy link");
  const join = occurrence.joinUrl;
  const replay = occurrence.status === "completed" && occurrence.replayUrl;
  async function copyLink() {
    if (!join) return;
    try {
      await navigator.clipboard.writeText(join);
      setCopy("Copied");
    } catch {
      setCopy("Copy failed");
    }
    window.setTimeout(() => setCopy("Copy link"), 2000);
  }
  if (live && !join) return <a className="tide-button" href="/welcome">Get help joining</a>;
  return (
    <div className="gather-actions">
      {join ? <>
        <a className="tide-button" href={join} data-pause-music target="_blank" rel="noopener noreferrer" aria-label={`Join ${day} now on Google Meet`}>
          Join now <ArrowUpRight size={22} />
        </a>
        <button className="circle-control" aria-label={copy} title={copy} onClick={copyLink} type="button">
          {copy === "Copied" ? <Check /> : <Copy size={20} />}
          <span className="sr-only" role="status">{copy}</span>
        </button>
      </> : replay ? (
        <a className="tide-button" href={replay} data-pause-music target="_blank" rel="noopener noreferrer" aria-label={`Watch ${day}’s message`}>
          <Play size={18} /> Watch message
        </a>
      ) : <>
        <button className="tide-button" type="button" onClick={() => downloadCalendar(occurrence, day)}
          aria-label={`Add ${day} to calendar`}>
          <CalendarPlus size={19} /> Add to calendar
        </button>
        <a className="circle-control" href={reminderHref} title="Ministry reminders" aria-label="Ministry reminders">
          <Bell size={20} />
        </a>
      </>}
    </div>
  );
}
