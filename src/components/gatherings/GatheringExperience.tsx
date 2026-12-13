"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Moon, Sun } from "lucide-react";
import type { PublicGatheringsResponse } from "@/lib/gatherings";
import { GatheringCard } from "./GatheringCard";
import { GatheringHero } from "./GatheringHero";
import { useGatherings } from "./useGatherings";
import { MessageArchive } from "./MessageArchive";

interface Props {
  mode: "home" | "watch";
  initialSession?: string;
  initialDate?: string;
}

function Schedule({ data, mode, initialSession, initialDate }: Props & { data: PublicGatheringsResponse }) {
  const featured = data.featured!;
  const items = [featured, ...data.upcoming.filter((item) => item.id !== featured.id)].map((occurrence) => ({
    occurrence, series: data.series.find((s) => s.id === occurrence.seriesId),
  }));
  // Bind a deliberate choice to this particular date, so it expires with the service.
  const [choice, setChoice] = useState(() => initialSession && items.find(({ occurrence, series }) =>
    series?.kind === initialSession && (!initialDate || occurrence.localDate === initialDate),
  )?.occurrence.id);
  const selected = items.find(({ occurrence }) => occurrence.id === choice) ?? items[0];
  const { occurrence, series } = selected;
  const order = ["sunday", "wednesday", "special"];
  const choices = items.filter((item, index) => {
    if (item.occurrence.seriesId === occurrence.seriesId) return item === selected;
    return items.findIndex((other) => other.occurrence.seriesId === item.occurrence.seriesId) === index;
  }).sort((a, b) => order.indexOf(a.series?.kind ?? "special") - order.indexOf(b.series?.kind ?? "special"));
  const additional = items.filter((item) => !choices.includes(item));
  const selector = choices.length > 1 && (
    <div className="day-switch" role="group" aria-label="Choose a gathering" data-pair={choices.length === 2}
      data-second={selected === choices[1]}>
      {choices.map((item) => {
        const kind = item.series?.kind;
        const Icon = kind === "sunday" ? Sun : kind === "wednesday" ? Moon : CalendarDays;
        const label = kind === "sunday" ? "Sunday" : kind === "wednesday" ? "Wednesday" : item.series?.name || "Special";
        return (
          <button type="button" aria-pressed={item === selected} key={item.occurrence.seriesId}
            onClick={() => setChoice(item.occurrence.id)}>
            <Icon aria-hidden="true" size={20} /> {label}
            {item !== selected && item.occurrence.joinUrl && <span className="open-dot" title="Room open" />}
          </button>
        );
      })}
    </div>
  );
  return <>
    <GatheringHero mode={mode} occurrence={occurrence} series={series} selector={selector}
      featured={occurrence.id === featured.id} reminderHref="#reminded" />
    {additional.length > 0 && (
      <section className="tide-wrap py-12">
        <h2 className="tide-heading">Also coming up</h2>
        {additional.map(({ occurrence, series }) => (
          <div key={occurrence.id}>
            <GatheringCard occurrence={occurrence} series={series} />
            <a className="tide-button mb-5" href="#next-gathering" onClick={() => setChoice(occurrence.id)}>View gathering</a>
          </div>
        ))}
      </section>
    )}
  </>;
}

export function GatheringExperience({ mode, initialSession, initialDate }: Props) {
  const { data, error, loading, retry } = useGatherings();
  return (
    <>
      {data?.featured ? (
        <Schedule data={data} initialSession={initialSession} initialDate={initialDate} mode={mode} />
      ) : (
        <GatheringHero mode={mode} fallback={
          <div className="schedule-status" role={error ? "alert" : "status"}>
            <h2>{loading ? "Loading the next gathering…" : error ? "Schedule temporarily unavailable" : "The next gathering is being prepared"}</h2>
            {error && <p>{error}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-5">
              {error && <button className="tide-button" onClick={retry}>Try again</button>}
              <Link className="underline underline-offset-4" href="/welcome">Get help joining</Link>
            </div>
          </div>
        } />
      )}
      {error && data?.featured && (
        <p className="tide-wrap py-4" role="alert">
          Showing the last available schedule. <button className="underline" onClick={retry}>Try again</button>
        </p>
      )}
      {mode === "watch" && <MessageArchive data={data} />}
    </>
  );
}
