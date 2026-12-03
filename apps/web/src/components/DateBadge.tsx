import { shortMonth } from "../people/format.ts";

/** A tear-off calendar page: the month on a coloured strip and the day below it. */
export function DateBadge({ month, day, today = false }: { month: number; day: number; today?: boolean }) {
  return (
    <span className={today ? "date-badge date-badge--today" : "date-badge"} aria-hidden="true">
      <span className="date-badge__month">{shortMonth(month)}</span>
      <span className="date-badge__day">{day}</span>
    </span>
  );
}
