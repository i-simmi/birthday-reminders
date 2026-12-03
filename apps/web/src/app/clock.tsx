import { type PlainDate, isSameDate, todayIn } from "@birthday/dates";
import { type ReactNode, createContext, useContext, useEffect, useState } from "react";

/** Where "now" comes from. Tests and the screenshot script swap it for a fixed time. */
const ClockContext = createContext<() => Date>(() => new Date());

export function ClockProvider({ now, children }: { now: () => Date; children: ReactNode }) {
  return <ClockContext value={now}>{children}</ClockContext>;
}

export const useClock = () => useContext(ClockContext);

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Today's calendar date in the browser's time zone. The page can stay open for days, so the date is
 * checked again every minute and whenever the tab becomes visible; the state only changes at midnight.
 */
export function useToday(): PlainDate {
  const now = useClock();
  const [today, setToday] = useState(() => todayIn(browserTimeZone(), now()));

  useEffect(() => {
    const refresh = () => {
      const current = todayIn(browserTimeZone(), now());
      setToday((previous) => (isSameDate(previous, current) ? previous : current));
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [now]);

  return today;
}
