import { withWeeklySchedule } from "@/lib/gatherings/recurrence";
import { MINISTRY_TIMEZONE } from "@/lib/gatherings/time";
import type { GatheringStoreV1 } from "@/lib/gatherings/types";

/** Use the same calendar as the public site, with drafts available for editing. */
export function weeklySessions(store: GatheringStoreV1, now = new Date()) {
  const { occurrences } = withWeeklySchedule(store, now);
  return store.series
    .filter((series) => series.kind !== "special")
    .map((series) => {
      const slots = occurrences
        .filter((item) =>
          item.seriesId === series.id && item.status !== "cancelled" &&
          item.status !== "completed" && Date.parse(item.endsAt) > now.getTime(),
        )
        .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
      const slot = slots[0];
      const saved = store.occurrences.find((item) => item.id === slot?.id);
      const visible = Boolean(series.enabled && slot && slot.status !== "draft");
      const live = visible && Date.parse(slot.startsAt) <= now.getTime();
      return { series, slot, slots, saved, visible, live };
    })
    .sort((a, b) => Number(b.visible) - Number(a.visible) ||
      (a.slot?.startsAt ?? "z").localeCompare(b.slot?.startsAt ?? "z"));
}

export function sessionTime(instant: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: MINISTRY_TIMEZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(instant));
}
