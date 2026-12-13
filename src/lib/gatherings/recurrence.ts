import { NonexistentLocalTimeError, buildOccurrenceTimes, partsInTimeZone } from "./time";
import type { GatheringOccurrence, GatheringSeries, GatheringStoreV1 } from "./types";

/** Fill just the next available date. A dated decision always takes precedence. */
function nextWeeklySlot(
  series: GatheringSeries,
  dated: GatheringOccurrence[],
  now: Date,
): GatheringOccurrence | null {
  const schedule = series.schedule;
  if (!series.enabled || !schedule || series.kind === "special") return null;

  const reserved = new Set(dated.map((item) => item.localDate));
  const ids = new Set(dated.map((item) => item.id));

  // Step through calendar dates, not fixed UTC durations. Start yesterday to
  // include a service still in progress after local midnight.
  const { year, month, day } = partsInTimeZone(now, schedule.timezone);
  const cursor = new Date(Date.UTC(year, month - 1, day - 1));
  cursor.setUTCDate(cursor.getUTCDate() + (schedule.dayOfWeek - cursor.getUTCDay() + 7) % 7);
  // A moved occurrence may reserve both its original ID and its new date.
  // Allow for an elapsed date and a skipped clock time at the DST transition.
  for (let i = 0; i < reserved.size + ids.size + 3; i++) {
    const localDate = cursor.toISOString().slice(0, 10);
    cursor.setUTCDate(cursor.getUTCDate() + 7);
    const id = `${series.id}:${localDate}`;
    if (reserved.has(localDate) || ids.has(id)) continue;
    let times;
    try {
      times = buildOccurrenceTimes(
        localDate, schedule.localTime, schedule.timezone, schedule.durationMinutes,
      );
    } catch (error) {
      if (error instanceof NonexistentLocalTimeError) continue;
      throw error;
    }
    if (Date.parse(times.endsAt) <= now.getTime()) continue;
    const nextStart = Date.parse(times.startsAt);
    const alreadyScheduled = dated.some((item) =>
      (item.status === "published" || item.status === "live") &&
      Date.parse(item.startsAt) <= nextStart && Date.parse(item.endsAt) > now.getTime(),
    );
    if (alreadyScheduled) return null;
    return {
      id,
      seriesId: series.id,
      localDate,
      ...times,
      status: "published",
      title: series.name,
      scripture: "",
      description: "",
      updatedAt: series.updatedAt,
    };
  }
  return null;
}

/** Public schedule projection only. Never store generated dates or enqueue reminders for them. */
export function withWeeklySchedule(store: GatheringStoreV1, now: Date): GatheringStoreV1 {
  const occurrences = store.occurrences.map((item) => {
    if (item.status !== "published" && item.status !== "live") return item;
    if (Date.parse(item.endsAt) <= now.getTime()) return { ...item, status: "completed" as const };
    if (item.status === "live" && Date.parse(item.startsAt) > now.getTime()) {
      return { ...item, status: "published" as const };
    }
    return item;
  });
  for (const series of store.series) {
    const slot = nextWeeklySlot(
      series, occurrences.filter((item) => item.seriesId === series.id), now,
    );
    if (slot) occurrences.push(slot);
  }
  return { ...store, occurrences };
}
