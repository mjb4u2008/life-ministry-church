import type {
  GatheringOccurrence,
  GatheringSchedule,
  GatheringSeries,
  GatheringStoreV1,
} from "./types";
import {
  DEFAULT_GATHERING_MINUTES,
  MINISTRY_JOIN_WINDOW_MINUTES,
  MINISTRY_TIMEZONE,
  SUNDAY_START,
  WEDNESDAY_START,
  buildOccurrenceTimes,
  isValidLocalDate,
  isValidTimeZone,
} from "./time";

const SUNDAY_SERIES_ID = "sunday-worship";
const WEDNESDAY_SERIES_ID = "wednesday-word";

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function string(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function canonicalIso(value: unknown, fallback: string): string {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return fallback;
  return new Date(value).toISOString();
}

function safeMeetUrl(value: unknown): string {
  if (typeof value !== "string" || value === "") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "meet.google.com"
      ? value
      : "";
  } catch {
    return "";
  }
}

function legacySchedule(value: unknown): GatheringSchedule {
  const schedule = record(value);
  const day = Number(schedule.dayOfWeek);
  const hour = Number(schedule.hour);
  const minute = Number(schedule.minute);
  const timezone = string(schedule.timezone);
  const validDay = Number.isInteger(day) && day >= 0 && day <= 6 ? day : 0;
  const hasTime =
    Number.isInteger(hour) && hour >= 0 && hour <= 23 &&
    Number.isInteger(minute) && minute >= 0 && minute <= 59;
  return {
    dayOfWeek: validDay as GatheringSchedule["dayOfWeek"],
    localTime: hasTime
      ? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      : SUNDAY_START,
    timezone: isValidTimeZone(timezone) ? timezone : MINISTRY_TIMEZONE,
    durationMinutes: DEFAULT_GATHERING_MINUTES,
  };
}

export function normalizeLegacyGatherings(
  legacyValue: unknown,
  now = new Date(),
): GatheringStoreV1 {
  const legacy = record(legacyValue);
  const thisSunday = record(legacy.thisSunday);
  const thisWednesday = record(legacy.thisWednesday);
  const weeklyMessage = record(legacy.weeklyMessage);
  const timestamp = canonicalIso(legacy.lastUpdated, now.toISOString());
  const sundaySchedule = legacySchedule(legacy.serviceSchedule);

  const sundaySeries: GatheringSeries = {
    id: SUNDAY_SERIES_ID,
    slug: SUNDAY_SERIES_ID,
    kind: "sunday",
    name: "Sunday Worship",
    enabled: true,
    themeKey: "sunday",
    schedule: sundaySchedule,
    defaultMeetUrl: safeMeetUrl(legacy.googleMeetLink),
    joinWindowMinutes: MINISTRY_JOIN_WINDOW_MINUTES,
    updatedAt: timestamp,
  };
  const wednesdaySeries: GatheringSeries = {
    id: WEDNESDAY_SERIES_ID,
    slug: WEDNESDAY_SERIES_ID,
    kind: "wednesday",
    name: "Wednesday Word",
    enabled: true,
    themeKey: "wednesday",
    schedule: {
      dayOfWeek: 3,
      localTime: WEDNESDAY_START,
      timezone: MINISTRY_TIMEZONE,
      durationMinutes: DEFAULT_GATHERING_MINUTES,
    },
    defaultMeetUrl: safeMeetUrl(legacy.wednesdayMeetLink) || sundaySeries.defaultMeetUrl,
    joinWindowMinutes: MINISTRY_JOIN_WINDOW_MINUTES,
    updatedAt: timestamp,
  };

  const occurrences: GatheringOccurrence[] = [];
  for (const [series, message] of [
    [sundaySeries, thisSunday],
    [wednesdaySeries, thisWednesday],
  ] as const) {
    const localDate = string(message.date);
    if (!isValidLocalDate(localDate) || !series.schedule) continue;
    const { startsAt, endsAt } = buildOccurrenceTimes(
      localDate,
      series.schedule.localTime,
      series.schedule.timezone,
      series.schedule.durationMinutes,
    );
    const hasEnded = Date.parse(endsAt) <= now.getTime();
    const field = (key: string) => string(message[key]) ||
      (series.kind === "sunday" ? string(weeklyMessage[key]) : "");
    occurrences.push({
      id: `${series.id}:${localDate}`,
      seriesId: series.id,
      localDate,
      startsAt,
      endsAt,
      status: hasEnded ? "completed" : "published",
      title: (field("title") || series.name).slice(0, 120),
      scripture: field("scripture").slice(0, 100),
      description: field("description").slice(0, 2_000),
      ...(hasEnded ? { completedAt: endsAt } : { publishedAt: timestamp }),
      updatedAt: timestamp,
    });
  }

  return {
    schemaVersion: 1,
    revision: 0,
    series: [sundaySeries, wednesdaySeries],
    occurrences,
    reminderDeliveries: [],
    updatedAt: timestamp,
  };
}
