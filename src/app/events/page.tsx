"use client";

import { usePublicEvents } from "@/components/PublicEvents";
import Link from "next/link";
import { CalendarPlus, Clock, ExternalLink, LoaderCircle, MapPin, Video } from "lucide-react";
import type { PublicGatheringsResponse } from "@/lib/gatherings";
import type { PublicMinistryEvent } from "@/lib/events";
import { useGatherings } from "@/components/gatherings/useGatherings";

function eventTime(startsAt: string, timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(startsAt));
}

function EventCard({ event }: { event: PublicMinistryEvent }) {
  return (
    <article className="rounded-3xl border border-[#d6e3df] bg-white p-5 [overflow-wrap:anywhere] sm:p-8">
      <h3 className="font-display text-3xl font-normal tracking-tight">{event.title}</h3>
      <div className="mt-4 space-y-2 text-sm text-[#455e60]">
        <p className="flex items-start gap-2">
          <Clock className="mt-0.5 size-4 shrink-0 text-[#13585b]" />
          <time dateTime={event.startsAt}>{eventTime(event.startsAt, event.timezone)}</time>
        </p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-[#13585b]" />
          {event.locationLabel || (event.locationType === "online" ? "Online" : "Location shared by the ministry")}
        </p>
      </div>
      <p className="mt-5 whitespace-pre-wrap leading-relaxed text-[#455e60]">{event.description}</p>
      <div className="mt-6 flex flex-wrap gap-4">
        {event.registrationUrl && (
          <a className="tide-button" href={event.registrationUrl} rel="noopener noreferrer" target="_blank">
            Register <ExternalLink className="size-4" />
          </a>
        )}
        {event.joinUrl && (
          <a className="tide-button" data-pause-music href={event.joinUrl} rel="noopener noreferrer" target="_blank">
            Join online <Video className="size-4" />
          </a>
        )}
        <a className="inline-flex min-h-12 items-center gap-2 font-semibold text-[#13585b] hover:underline" href={`/api/events/${encodeURIComponent(event.id)}/calendar`}>
          <CalendarPlus className="size-4" /> Add to calendar
        </a>
      </div>
    </article>
  );
}

function WeeklySchedule({ data }: { data: PublicGatheringsResponse }) {
  const { featured, upcoming, series } = data;
  const gatherings = featured && featured.status !== "completed"
    ? [featured, ...upcoming.filter((item) => item.id !== featured.id)]
    : upcoming;

  if (!gatherings.length) return <p>No upcoming gathering has been published yet. Check back soon.</p>;

  return (
    <div className="divide-y divide-[#d6e3df] border-y border-[#d6e3df]">
      {gatherings.map((gathering) => {
        const session = series.find((item) => item.id === gathering.seriesId);
        const timezone = session?.schedule?.timezone ?? "America/New_York";
        const href = session?.kind === "sunday" || session?.kind === "wednesday"
          ? `/watch?session=${session.kind}&date=${gathering.localDate}`
          : "/watch";
        return (
          <article className="grid items-center gap-5 py-8 [overflow-wrap:anywhere] md:grid-cols-[1fr_auto] md:gap-12" key={gathering.id}>
            <div>
              <time className="font-medium text-[#13585b]" dateTime={gathering.startsAt}>
                {eventTime(gathering.startsAt, timezone)}
              </time>
              <h3 className="mt-3 font-display text-3xl font-normal tracking-tight sm:text-4xl">{gathering.title || session?.name}</h3>
              {gathering.description && <p className="mt-2 max-w-2xl text-[#455e60]">{gathering.description}</p>}
            </div>
            <Link className="tide-button justify-self-start" href={href}>Gathering details</Link>
          </article>
        );
      })}
    </div>
  );
}

function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert">
      <p>{message}</p>
      <button className="tide-button mt-4" type="button" onClick={retry}>Try again</button>
    </div>
  );
}

export default function EventsPage() {
  const gatherings = useGatherings();
  const { events, loading, error, retry } = usePublicEvents();

  return (
    <div className="tide-page">
      <header className="tide-intro">
        <h1>Events &amp; gatherings</h1>
        <p>Join us online on Sunday mornings and Wednesday evenings, or find a special event on the ministry calendar.</p>
      </header>
      <div className="tide-wrap space-y-16 py-14 lg:py-20">
        <section>
          <h2 className="mb-6 font-display text-4xl font-normal tracking-tight md:text-5xl">Weekly gatherings</h2>
          {gatherings.data ? <WeeklySchedule data={gatherings.data} />
            : gatherings.error ? <LoadError message={gatherings.error} retry={gatherings.retry} />
            : <LoaderCircle className="size-7 animate-spin text-[#13585b]" aria-label="Loading gatherings" />}
        </section>
        <section>
          <h2 className="mb-6 font-display text-4xl font-normal tracking-tight md:text-5xl">Special events</h2>
          {loading ? <LoaderCircle className="size-7 animate-spin text-[#13585b]" aria-label="Loading events" />
            : error ? <LoadError message={error} retry={retry} />
            : events.length ? (
              <div className="grid gap-5 lg:grid-cols-2">
                {events.map((event) => <EventCard event={event} key={event.id} />)}
              </div>
            ) : <p className="text-[#455e60]">No special events are scheduled right now.</p>}
        </section>
      </div>
    </div>
  );
}
