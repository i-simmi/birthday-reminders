import type { PlainDate } from "@birthday/dates";
import { useEffect, useState } from "react";
import { useClock } from "./clock.tsx";

export interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Splits a number of milliseconds into whole days, hours, minutes and seconds. Never negative. */
export function splitDuration(ms: number): Remaining {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

/**
 * Time left until a calendar date begins in the browser's time zone, updated every second. Building
 * the target with the local Date constructor keeps it right across a daylight-saving change, where a
 * day is 23 or 25 hours long.
 */
export function useCountdown(date: PlainDate): Remaining {
  const now = useClock();
  const target = new Date(date.year, date.month - 1, date.day).getTime();
  const [remaining, setRemaining] = useState(() => splitDuration(target - now().getTime()));

  useEffect(() => {
    const update = () => {
      setRemaining(splitDuration(target - now().getTime()));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [target, now]);

  return remaining;
}
