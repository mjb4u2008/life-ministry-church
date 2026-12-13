"use client";

import { useEffect, useState } from "react";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function remaining(target: string, now: number): TimeLeft {
  const milliseconds = Math.max(0, Date.parse(target) - now);
  const totalSeconds = Math.floor(milliseconds / 1_000);
  return {
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
  };
}

export function GatheringCountdown({ startsAt }: { startsAt: string }) {
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() => remaining(startsAt, Date.now()));

  useEffect(() => {
    const update = () => setTimeLeft(remaining(startsAt, Date.now()));
    const interval = window.setInterval(update, 1_000);
    return () => window.clearInterval(interval);
  }, [startsAt]);

  const units = [
    [timeLeft.days, "Days"],
    [timeLeft.hours, "Hours"],
    [timeLeft.minutes, "Mins"],
    [timeLeft.seconds, "Secs"],
  ] as const;

  return (
    <div className="time-left" aria-label="Time until gathering" role="timer">
      {units.map(([value, label]) => (
        <div key={label}><span>{String(value).padStart(2, "0")}</span>{label}</div>
      ))}
    </div>
  );
}
