"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  History,
  Download,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  CalendarClock,
  ArrowUpRight,
  Check,
  CircleStop,
  Send,
} from "lucide-react";
import {
  DEFAULT_GATHERING_MINUTES,
  MINISTRY_JOIN_WINDOW_MINUTES,
  MINISTRY_TIMEZONE,
  MINISTRY_TIMEZONE_LABEL,
  SUNDAY_START,
  WEDNESDAY_START,
  buildOccurrenceTimesFromLocalRange,
  type GatheringOccurrence,
  type GatheringSchedule,
  type GatheringSeries,
  type GatheringStatus,
  type GatheringStoreV1,
} from "@/lib/gatherings";
import { sessionTime, weeklySessions } from "./weekly";
import styles from "./Weekly.module.css";

function localParts(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    read("weekday"),
  );
  return {
    date: `${read("year")}-${read("month")}-${read("day")}`,
    time: `${read("hour")}:${read("minute")}`,
    weekday,
  };
}

function addLocalDays(localDate: string, days: number) {
  const [year, month, day] = localDate.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
}

function addMinutes(localTime: string, minutes: number) {
  const [hour, minute] = localTime.split(":").map(Number);
  const value = new Date(Date.UTC(2000, 0, 1, hour, minute + minutes));
  return `${String(value.getUTCHours()).padStart(2, "0")}:${String(
    value.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function localDateWeekday(localDate: string) {
  const [year, month, day] = localDate.split("-").map(Number);
  if (!year || !month || !day) return -1;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function nextScheduledLocalDate(
  dayOfWeek: number,
  localTime: string,
  timezone: string,
  now = new Date(),
) {
  const local = localParts(now, timezone);
  let daysUntil = (dayOfWeek - local.weekday + 7) % 7;
  if (daysUntil === 0 && local.time >= localTime) daysUntil = 7;
  return addLocalDays(local.date, daysUntil);
}

function expectedDay(series: GatheringSeries): GatheringSchedule["dayOfWeek"] {
  if (series.kind === "sunday") return 0;
  if (series.kind === "wednesday") return 3;
  return series.schedule?.dayOfWeek ?? 0;
}

async function readJson(response: Response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export function GatheringEditor({
  token,
  seriesId,
  onUnauthorized,
}: {
  token: string;
  seriesId: string;
  onUnauthorized: () => void;
}) {
  const [store, setStore] = useState<GatheringStoreV1 | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dirty, setDirty] = useState(false);

  const [startTime, setStartTime] = useState(WEDNESDAY_START);
  const [endTime, setEndTime] = useState(addMinutes(WEDNESDAY_START, DEFAULT_GATHERING_MINUTES));
  const [meetUrl, setMeetUrl] = useState("");

  const [slot, setSlot] = useState<GatheringOccurrence>();
  const [occurrenceId, setOccurrenceId] = useState<string | null>(null);
  const [localDate, setLocalDate] = useState("");
  const [title, setTitle] = useState("");
  const [scripture, setScripture] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<GatheringStatus>("draft");
  const [replayUrl, setReplayUrl] = useState("");

  const [banner, setBanner] = useState<string | null>(null);
  const [bannerMime, setBannerMime] = useState<string | null>(null);
  const [generatingBanner, setGeneratingBanner] = useState(false);
  const [bannerError, setBannerError] = useState("");

  const series = store?.series.find((item) => item.id === seriesId);
  const joinWindowMinutes = series?.enabled ? series.joinWindowMinutes : MINISTRY_JOIN_WINDOW_MINUTES;
  const slots = useMemo(() => store
    ? weeklySessions(store).find((item) => item.series.id === seriesId)?.slots ?? []
    : [], [store, seriesId]);
  const newDate = Boolean(slot && slot.localDate !== localDate);
  const secondary = slots.find((item) => item.status !== "draft")?.id !== slot?.id;

  const populate = useCallback(
    (nextStore: GatheringStoreV1, selectedId?: string) => {
      setDirty(false);
      setError("");
      setSuccess("");
      const nextSeries = nextStore.series.find((item) => item.id === seriesId);
      if (!nextSeries) {
        setStore(nextStore);
        setError("This gathering series does not exist.");
        return;
      }

      const fallbackTime = nextSeries.kind === "sunday" ? SUNDAY_START : WEDNESDAY_START;
      const schedule = nextSeries.schedule ?? {
        dayOfWeek: expectedDay(nextSeries),
        localTime: fallbackTime,
        timezone: MINISTRY_TIMEZONE,
        durationMinutes: DEFAULT_GATHERING_MINUTES,
      };
      const session = weeklySessions(nextStore).find((item) => item.series.id === seriesId);
      const selected = session?.slots.find((item) => item.id === selectedId) ?? session?.slot;
      const occurrence = nextStore.occurrences.find((item) => item.id === selected?.id);
      setSlot(selected);
      const nextStartTime = selected
        ? localParts(new Date(selected.startsAt), MINISTRY_TIMEZONE).time
        : schedule.localTime;
      const nextEndTime = selected
        ? localParts(new Date(selected.endsAt), MINISTRY_TIMEZONE).time
        : addMinutes(nextStartTime, schedule.durationMinutes);

      setStore(nextStore);
      setStartTime(nextStartTime);
      setEndTime(nextEndTime);
      setMeetUrl(occurrence?.meetUrlOverride || nextSeries.defaultMeetUrl);
      setOccurrenceId(occurrence?.id ?? null);
      setLocalDate(
        selected?.localDate ??
          nextScheduledLocalDate(
            expectedDay(nextSeries),
            nextStartTime,
            MINISTRY_TIMEZONE,
          ),
      );
      setTitle(occurrence?.title ?? "");
      setScripture(occurrence?.scripture ?? "");
      setDescription(occurrence?.description ?? "");
      setStatus(occurrence?.status ?? "draft");
      setReplayUrl(occurrence?.replayUrl ?? "");
      setBanner(null);
      setBannerMime(null);
      setBannerError("");
    },
    [seriesId],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/gatherings?admin=1", {
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401 || response.status === 403) {
        onUnauthorized();
        return;
      }
      if (!response.ok) throw new Error("Unable to load gathering");
      populate(await response.json());
    } catch {
      setError("This gathering could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized, populate, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const previewTimes = useMemo(() => {
    if (!localDate || !startTime || !endTime) return null;
    try {
      return buildOccurrenceTimesFromLocalRange(
        localDate,
        startTime,
        endTime,
        MINISTRY_TIMEZONE,
      );
    } catch {
      return null;
    }
  }, [endTime, localDate, startTime]);

  const put = async (body: unknown) => {
    const response = await fetch("/api/gatherings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const payload = await readJson(response);
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        onUnauthorized();
        throw new Error("SESSION_EXPIRED");
      }
      if (response.status === 409) throw new Error("CONFLICT");
      throw new Error(
        Array.isArray(payload.issues)
          ? payload.issues.join(". ")
          : payload.error || "Save failed",
      );
    }
    return payload as GatheringStoreV1;
  };

  const generateBanner = async () => {
    if (!series || series.kind !== "sunday") return;
    if (!title.trim()) {
      setBannerError("Add the message title first.");
      return;
    }
    setGeneratingBanner(true);
    setBannerError("");
    try {
      const response = await fetch("/api/sermon-banner", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title, scripture }),
      });
      if (response.status === 401 || response.status === 403) {
        onUnauthorized();
        return;
      }
      const payload = await readJson(response);
      if (
        !response.ok ||
        typeof payload.image !== "string" ||
        typeof payload.mimeType !== "string"
      ) {
        throw new Error(payload.error || "Header generation failed.");
      }
      setBanner(payload.image);
      setBannerMime(payload.mimeType);
    } catch (generationError) {
      setBannerError(
        generationError instanceof Error
          ? generationError.message
          : "Header generation failed.",
      );
    } finally {
      setGeneratingBanner(false);
    }
  };

  const publish = async () => {
    if (!store || !series) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      if (!title.trim()) throw new Error("Add the message title.");
      if (!localDate || !previewTimes) {
        throw new Error("Choose a valid date, start time, and end time.");
      }
      if (Date.parse(previewTimes.endsAt) <= Date.now()) {
        throw new Error("Choose a gathering time that has not already ended.");
      }
      const requiredDay = expectedDay(series);
      if (localDateWeekday(localDate) !== requiredDay) {
        const dayName = requiredDay === 0 ? "Sunday" : requiredDay === 3 ? "Wednesday" : "correct";
        throw new Error(`Choose a ${dayName} date for ${series.name}.`);
      }
      if (store.occurrences.some((entry) =>
        entry.seriesId === series.id && (newDate || entry.id !== occurrenceId) &&
        (entry.localDate === localDate || entry.id === `${series.id}:${localDate}`),
      )) {
        throw new Error("That date already has a message or was skipped. Choose another date.");
      }
      if (!meetUrl.trim()) throw new Error("Add the Google Meet link.");

      const durationMinutes = Math.round(
        (Date.parse(previewTimes.endsAt) - Date.parse(previewTimes.startsAt)) /
          60_000,
      );
      if (durationMinutes < 15 || durationMinutes > 480) {
        throw new Error("The gathering must be between 15 minutes and 8 hours.");
      }

      const now = new Date().toISOString();
      const existing = !newDate ? store.occurrences.find((item) => item.id === occurrenceId) : undefined;
      const separateDate = (newDate || secondary) && series.enabled;
      const keepSchedule = series.schedule && (separateDate ||
        (previewTimes.startsAt === slot?.startsAt && previewTimes.endsAt === slot.endsAt));
      const overrideRoom = existing?.meetUrlOverride ||
        (separateDate && meetUrl.trim() !== series.defaultMeetUrl);
      const nextSeries: GatheringSeries = {
        ...series,
        enabled: true,
        schedule: keepSchedule ? series.schedule : {
          dayOfWeek: requiredDay,
          localTime: startTime,
          timezone: MINISTRY_TIMEZONE,
          durationMinutes,
        },
        defaultMeetUrl: overrideRoom ? series.defaultMeetUrl : meetUrl.trim(),
        joinWindowMinutes,
        updatedAt: now,
      };
      const occurrence: GatheringOccurrence = {
        id: existing?.id ?? `${series.id}:${localDate}`,
        seriesId: series.id,
        localDate,
        startsAt: previewTimes.startsAt,
        endsAt: previewTimes.endsAt,
        status: "published",
        title: title.trim(),
        scripture: scripture.trim(),
        description: description.trim(),
        updatedAt: now,
        publishedAt: existing?.publishedAt ?? now,
        ...(overrideRoom ? { meetUrlOverride: meetUrl.trim() } : {}),
        ...(existing?.bannerUrl ? { bannerUrl: existing.bannerUrl } : {}),
        ...(replayUrl.trim() ? { replayUrl: replayUrl.trim() } : {}),
      };
      const publishedStore = await put({
        operation: "publish-occurrence",
        expectedRevision: store.revision,
        series: nextSeries,
        occurrence,
      });
      setStore(publishedStore);
      setDirty(false);
      setSlot(occurrence);
      setOccurrenceId(occurrence.id);
      setStatus("published");
      setSuccess("Your topic is on the website.");
    } catch (saveError) {
      setError(
        saveError instanceof Error && saveError.message === "SESSION_EXPIRED"
          ? "Your session expired. Please sign in again."
          : saveError instanceof Error && saveError.message === "CONFLICT"
            ? "Someone else changed this gathering. Reload the latest version before saving again."
            : saveError instanceof Error
              ? saveError.message
              : "The gathering could not be published.",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeSession = async () => {
    if (!store || !series || !slot || newDate) return;
    const now = new Date();
    const started = now.getTime() > Date.parse(slot.startsAt);
    if (now.getTime() >= Date.parse(slot.endsAt)) {
      setError("This gathering has ended. Reload for the next date.");
      return;
    }
    const confirmed = window.confirm(started
      ? `End ${series.name} now? The Join button will close and the next gathering will take its place.`
      : `Skip ${series.name} on ${sessionTime(slot.startsAt)}? This removes the topic and closes the room for that date only.`);
    if (!confirmed) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const nextStore = await put(!started && occurrenceId ? {
        operation: "delete-occurrence",
        expectedRevision: store.revision,
        occurrenceId,
      } : {
        operation: "upsert-occurrence",
        expectedRevision: store.revision,
        occurrence: {
          ...slot,
          status: started ? "completed" : "cancelled",
          ...(started ? { endsAt: now.toISOString(), completedAt: now.toISOString() } : {}),
          updatedAt: now.toISOString(),
        },
      });
      populate(nextStore);
      setSuccess(started ? "Gathering ended. The next date is ready." : "Gathering skipped. The next date is ready.");
    } catch (err) {
      setError(err instanceof Error && err.message === "CONFLICT"
        ? "Someone else changed this gathering. Reload the latest version first."
        : "Unable to update this gathering. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const downloadBanner = () => {
    if (!banner || !bannerMime) return;
    const extension = bannerMime.includes("png") ? "png" : "jpg";
    const link = document.createElement("a");
    link.href = `data:${bannerMime};base64,${banner}`;
    link.download = "LIFE-Ministry-Sermon-Header." + extension;
    link.click();
  };

  if (loading || !series || !store) {
    return (
      <div className={styles.page}>
        <div className={styles.wrap}>
          {loading ? <LoaderCircle className="mx-auto size-8 animate-spin" aria-label="Loading editor" /> : (
            <>
              <p role="alert">{error || "Gathering not found"}</p>
              <Link className={styles.textLink} href="/admin">Back to admin</Link>
              <button className={styles.secondary} onClick={() => void load()}>Try again</button>
            </>
          )}
        </div>
      </div>
    );
  }

  const published = !newDate && series.enabled && (status === "published" || status === "live");
  const previous = store.occurrences
    .filter(item => item.title && item.localDate < localDate &&
      (item.status === "completed" ||
        (["published", "live"].includes(item.status) && Date.parse(item.endsAt) <= Date.now())))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .slice(0, 6);
  const started = slot && Date.parse(slot.startsAt) < Date.now();
  const publicUrl = `/watch?session=${series.kind}${secondary ? `&date=${localDate}` : ""}`;

  const changeDate = (date: string) => {
    const changing = Boolean(slot && date !== slot.localDate);
    if (changing !== newDate && slot) {
      setReplayUrl(changing ? "" : slot.replayUrl ?? "");
      if (slot.meetUrlOverride) setMeetUrl(changing ? series.defaultMeetUrl : slot.meetUrlOverride);
      setBanner(null);
      setBannerMime(null);
    }
    setLocalDate(date);
  };

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <Link className={styles.textLink} href="/admin" onNavigate={event => {
          if (dirty && !window.confirm("Discard your unsaved edits and return to This Week?")) event.preventDefault();
        }}><ArrowLeft size={17} /> This Week</Link>
        <div className={styles.editorTitle} data-kind={series.kind}>
          <h1><span>Prepare</span> {series.name}</h1>
          <p className={styles.note}>
            {previewTimes ? sessionTime(previewTimes.startsAt) : "Check the date and time"}
            {" · "}{newDate ? "New topic" : published ? "Topic published" : series.enabled && slot && !occurrenceId ? "Weekly schedule" : "Not on website yet"}
          </p>
        </div>
        <div className={styles.editor}>
          <fieldset disabled={saving} className={styles.fields} onChange={(event) => {
            if (event.target instanceof HTMLSelectElement) return;
            setDirty(true);
            setSuccess("");
            setError("");
          }}>
            {slots.length > 1 && (
              <label>Choose a gathering
                <select disabled={generatingBanner} value={slot?.id} onChange={(event) => {
                  if (dirty && !window.confirm("Discard your unsaved edits and open another gathering?")) return;
                  populate(store, event.target.value);
                }}>
                  {slots.map((item) => (
                    <option key={item.id} value={item.id}>
                      {sessionTime(item.startsAt)} · {item.title || series.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {previous.length > 0 && (!occurrenceId || newDate) && (
              <details className={styles.reuse}>
                <summary><History size={18} /> Start from a past message</summary>
                <p className={styles.note}>Copy the title, Scripture and description. The date and links stay the same.</p>
                {previous.map(item => (
                  <button key={item.id} type="button" disabled={generatingBanner} onClick={event => {
                    if ((title || scripture || description) && !window.confirm("Replace the current title, Scripture and description with this message?")) return;
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    setTitle(item.title);
                    setScripture(item.scripture);
                    setDescription(item.description);
                    setBanner(null);
                    setBannerMime(null);
                    setBannerError("");
                    setDirty(true);
                    setError("");
                    setSuccess("");
                    document.getElementById("message-title")?.focus();
                  }}>
                    <span>{sessionTime(item.startsAt)}</span>
                    {item.title}
                  </button>
                ))}
              </details>
            )}
            <label>Message title
              <textarea id="message-title" rows={2} maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)}
                placeholder="What will you teach this week?" />
            </label>
            <label>Scripture
              <textarea rows={2} maxLength={100} value={scripture} onChange={(event) => setScripture(event.target.value)}
                placeholder="John 15:1–8, Psalm 1:1–3" />
            </label>
            <label>Description
              <textarea rows={5} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)}
                placeholder="Invite the congregation into this week’s message." />
            </label>
            <details open={!series.defaultMeetUrl && !slot?.meetUrlOverride}>
              <summary><CalendarClock size={19} /> Schedule &amp; links</summary>
              <div className={styles.settings}>
                <p className={styles.note}>Times use {MINISTRY_TIMEZONE_LABEL}. {newDate && series.enabled
                  ? "Saving creates a separate topic for this date. The original gathering and weekly schedule stay unchanged."
                  : secondary && series.enabled ? "Changes apply only to this date."
                  : "Changing the start or end time also updates the weekly schedule."}</p>
                <label>Date
                  <input type="date" value={localDate} onChange={(event) => changeDate(event.target.value)} />
                </label>
                <div className={styles.times}>
                  <label>Start time
                    <input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
                  </label>
                  <label>End time
                    <input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
                  </label>
                </div>
                <label>Google Meet link
                  <input type="url" value={meetUrl} onChange={(event) => setMeetUrl(event.target.value)} placeholder="https://meet.google.com/…" />
                </label>
                <p className={styles.note}>The Join button appears {joinWindowMinutes
                  ? `${joinWindowMinutes} minute${joinWindowMinutes === 1 ? "" : "s"} before the gathering starts.`
                  : "when the gathering starts."}</p>
                <label>Replay URL (optional)
                  <input type="url" value={replayUrl} onChange={(event) => setReplayUrl(event.target.value)} placeholder="https://youtube.com/…" />
                </label>
              </div>
            </details>
          </fieldset>
          <aside className={styles.preview} aria-label="Website preview">
            <div className={styles.card}>
              <div className={styles.scene} data-kind={series.kind}>
                <span>Website preview</span>
                <h2>{series.name}</h2>
                {previewTimes && <time dateTime={previewTimes.startsAt}>{sessionTime(previewTimes.startsAt)}</time>}
              </div>
              <div className={styles.body}>
                <h3>{title.trim() || series.name}</h3>
                {scripture && <p className={styles.scripture}>{scripture}</p>}
                {description && <p className={styles.description}>{description}</p>}
              </div>
            </div>
            {published && !success && (
              <Link className={styles.textLink} href={publicUrl} target="_blank" rel="noopener noreferrer">
                View on website <ArrowUpRight size={17} />
              </Link>
            )}
            {series.kind === "sunday" && (
              <div className={styles.banner}>
                <h3>Sunday sermon header</h3>
                <p className={styles.note}>Create a separate image to share with your congregation.</p>
                <button className={styles.secondary} disabled={generatingBanner || !title.trim()} onClick={() => void generateBanner()}>
                  <Sparkles size={17} /> {generatingBanner ? "Generating header…" : "Generate header"}
                </button>
                {bannerError && <p className={styles.error} role="alert">{bannerError}</p>}
                {banner && bannerMime && (
                  <>
                    <Image alt="Generated sermon header" className="mt-3 h-auto w-full rounded-xl" height={450}
                      src={`data:${bannerMime};base64,${banner}`} unoptimized width={800} />
                    <button className={styles.secondary} onClick={downloadBanner}><Download size={17} /> Download header</button>
                  </>
                )}
              </div>
            )}
          </aside>
          {slot && !newDate && (
            <button className={styles.skip} disabled={saving} onClick={() => void closeSession()}>
              <CircleStop size={18} /> {started ? "End gathering now" : "Skip this gathering"}
            </button>
          )}
        </div>
      </div>
      <div className={styles.dock}>
        <div className={styles.wrap}>
          {error && <div className={styles.error} role="alert">
            {error}
            {error.includes("Reload") && (
              <button className={styles.secondary} onClick={() => void load()}><RefreshCw size={16} /> Reload latest</button>
            )}
          </div>}
          {success && <p role="status" className={styles.success}>
            <Check size={18} /> {success}
            {published && (
              <Link href={publicUrl} target="_blank" rel="noopener noreferrer">
                View on website <ArrowUpRight size={16} />
              </Link>
            )}
          </p>}
          <button className={styles.primary} disabled={saving} onClick={() => void publish()}>
            <Send size={17} /> {saving ? "Saving…" : published ? "Update website" : "Put on website"}
          </button>
        </div>
      </div>
    </div>
  );
}
