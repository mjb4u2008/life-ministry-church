import { BookOpen, ChevronDown, Video } from "lucide-react";
import type { ReactNode } from "react";
import type { PublicGatheringOccurrence, PublicGatheringSeries } from "@/lib/gatherings";
import { MINISTRY_TIMEZONE } from "@/lib/gatherings/time";
import { GatheringActions } from "./GatheringActions";
import { ShoreScene } from "./ShoreScene";
import { MessageTitle } from "./MessageTitle";
import { GatheringCountdown } from "./GatheringCountdown";

export type GatheringPhase = "upcoming" | "joining" | "live" | "replay" | "ended";

export function getGatheringPhase(
  occurrence: PublicGatheringOccurrence,
  now = new Date(),
): GatheringPhase {
  if (occurrence.status === "completed") return occurrence.replayUrl ? "replay" : "ended";
  if (now.getTime() >= Date.parse(occurrence.endsAt)) return "ended";
  if (now.getTime() >= Date.parse(occurrence.startsAt)) return "live";
  return occurrence.joinUrl ? "joining" : "upcoming";
}

const phaseLabel = {
  upcoming: "Next gathering",
  joining: "The room is open",
  live: "Live now",
  replay: "Latest message",
  ended: "Gathering complete",
};

const date = new Intl.DateTimeFormat("en-US", {
  timeZone: MINISTRY_TIMEZONE, month: "short", day: "numeric",
});
const time = new Intl.DateTimeFormat("en-US", {
  timeZone: MINISTRY_TIMEZONE, hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function GatheringHero({
  occurrence, series, now, mode = "watch", featured = true, selector, fallback, reminderHref,
}: {
  occurrence?: PublicGatheringOccurrence;
  series?: PublicGatheringSeries;
  now?: Date;
  mode?: "home" | "watch";
  featured?: boolean;
  selector?: ReactNode;
  fallback?: ReactNode;
  reminderHref?: string;
}) {
  const phase = occurrence && getGatheringPhase(occurrence, now);
  const name = series?.name || "L.I.F.E. Gathering";
  const day = series?.kind === "wednesday" ? "Wednesday" : series?.kind === "sunday" ? "Sunday" : name;
  const topic = occurrence?.title && occurrence.title !== name ? occurrence.title : "";
  const start = occurrence && new Date(occurrence.startsAt);
  const clock = phase === "upcoming" || phase === "joining";
  const opens = occurrence?.joinOpensAt && new Date(occurrence.joinOpensAt);
  const label = phase === "upcoming" && !featured ? "Upcoming gathering" : phase && phaseLabel[phase];

  return (
    <section id="next-gathering" className="shore" data-session={series?.kind} data-gathering-phase={phase}>
      <div className="tide-wrap shore-layout">
        <div className="invitation">
          <div className="session-tools">
            {selector}
            <ShoreScene ready={!!occurrence} evening={series?.kind === "wednesday"} />
          </div>
          <div className="welcome-copy" key={occurrence?.id}>
            {topic ? <>
              <MessageTitle topic={topic} />
              {occurrence?.scripture && <p className="passage"><BookOpen size={19} />{occurrence.scripture.replace(/;\s*/g, "  ·  ")}</p>}
            </> : mode === "home" ? <>
              <h1>Worship from <em>anywhere.</em></h1>
              <p>Join Pastor Mike for prayer, Scripture, and fellowship online.</p>
            </> : <>
              <h1>Gather <em>with us.</em></h1>
              <p>Join us on Google Meet or <a href="#messages">watch a past message</a>.</p>
            </>}
          </div>
        </div>
        <div className="gather-panel">
          {occurrence && start && phase ? (
            <div className="session-content" key={occurrence.id}>
              <div className="gather-info" aria-live="polite" aria-atomic="true">
                <p className="session-status" data-testid="gathering-visible-status">
                  <span>{label}</span>
                  <span>{name}</span>
                </p>
                <div className="session-meta">
                  <time dateTime={occurrence.startsAt}>
                    {date.format(start)} <b>·</b> {time.format(start)}
                  </time>
                  {!topic && occurrence.scripture && <span><BookOpen />{occurrence.scripture}</span>}
                </div>
              </div>
              {clock ? <GatheringCountdown key={occurrence.startsAt} startsAt={occurrence.startsAt} /> :
                phase === "live" && <p className="meeting-room"><Video />{occurrence.joinUrl ? "Google Meet" : "Room link unavailable"}</p>}
              {phase !== "ended" && (
                <GatheringActions occurrence={occurrence} day={day} live={phase === "live"} reminderHref={reminderHref} />
              )}
              {phase === "upcoming" && opens && (
                <p className="opens-at">Join here from {time.format(opens)}</p>
              )}
              {occurrence.description && (
                <details className="session-note">
                  <summary>About this message <ChevronDown size={16} /></summary>
                  <p>{occurrence.description}</p>
                </details>
              )}
            </div>
          ) : fallback}
        </div>
      </div>
    </section>
  );
}
