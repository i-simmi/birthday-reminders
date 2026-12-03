import { type PlainDate, type Upcoming, dayOfWeek, upcomingBirthdays } from "@birthday/dates";
import { useCountdown } from "../app/countdown.ts";
import { useClock, useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { Link, personPath } from "../app/router.tsx";
import { useToast } from "../app/toasts.tsx";
import { downloadCalendar } from "../calendar/export.ts";
import { Avatar } from "../components/Avatar.tsx";
import { DateBadge } from "../components/DateBadge.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { Icon } from "../components/Icon.tsx";
import { Segmented } from "../components/Segmented.tsx";
import { Welcome } from "../components/Welcome.tsx";
import { WEEKDAYS, formatDaysUntil, formatTurning, monthName } from "../people/format.ts";
import type { Person, Settings } from "../people/schema.ts";

const WINDOWS = [30, 60, 90] as const;

/**
 * The ticking clock for the nearest birthday. The digits change every second, which would be
 * unbearable if a screen reader read each change, so the visible timer is marked aria-live="off"
 * and a hidden status line next to it only changes when the number of days does.
 */
function NextUp({ entry }: { entry: Upcoming<Person> }) {
  const { days, hours, minutes, seconds } = useCountdown(entry.date);
  const person = entry.item;
  const units: [number, string][] = [
    [days, "days"],
    [hours, "hours"],
    [minutes, "min"],
    [seconds, "sec"],
  ];
  return (
    <section className="next-up" aria-label="Next birthday">
      <Avatar name={person.name} avatar={person.avatar} size={72} />
      <div className="next-up__text">
        <p className="hero__eyebrow">Next up</p>
        <h2>
          <Link href={personPath(person.id)} className="person-card__link">
            {person.name}
          </Link>
        </h2>
        <p className="muted">
          {[formatTurning(entry.turning), entry.milestone ? "milestone" : undefined]
            .filter(Boolean)
            .join(" · ") || "Birthday"}
        </p>
      </div>
      <div
        className="countdown"
        role="timer"
        aria-live="off"
        aria-label={`Time until ${person.name}'s birthday`}
      >
        {units.map(([value, unit]) => (
          <span key={unit} className="countdown__unit">
            <span className="countdown__value">{String(value).padStart(2, "0")}</span>
            <span className="countdown__label">{unit}</span>
          </span>
        ))}
      </div>
      <p className="visually-hidden" role="status">
        {days === 0
          ? `${person.name}'s birthday starts in under a day.`
          : `${days} ${days === 1 ? "day" : "days"} until ${person.name}'s birthday.`}
      </p>
    </section>
  );
}

function groupByMonth(
  entries: Upcoming<Person>[],
): { key: string; date: PlainDate; entries: Upcoming<Person>[] }[] {
  const groups: { key: string; date: PlainDate; entries: Upcoming<Person>[] }[] = [];
  for (const entry of entries) {
    const key = `${entry.date.year}-${entry.date.month}`;
    const last = groups.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else groups.push({ key, date: entry.date, entries: [entry] });
  }
  return groups;
}

export function UpcomingView() {
  const { people, settings, updateSettings } = useAppData();
  const today = useToday();
  const now = useClock();
  const toast = useToast();

  const days: Settings["upcomingWindow"] = settings.upcomingWindow;
  const upcoming = upcomingBirthdays(people, today, days, settings.leapDayRule);
  const nextUp = upcoming.find((entry) => entry.daysUntil > 0);

  return (
    <>
      <header className="view-header">
        <div>
          <h1 tabIndex={-1}>Upcoming</h1>
          <p className="muted" role="status">
            {upcoming.length === 1 ? "1 birthday" : `${upcoming.length} birthdays`} in the next {days} days
          </p>
        </div>
        <Segmented
          label="Show the next"
          hideLabel
          value={days}
          options={WINDOWS.map((value) => ({ value, label: `${value} days` }))}
          onChange={(value) => {
            void updateSettings({ upcomingWindow: value });
          }}
        />
      </header>

      {people.length === 0 ? (
        <Welcome />
      ) : upcoming.length === 0 ? (
        <EmptyState
          art="calendar"
          title={`Nothing in the next ${days} days`}
          actions={
            days < 90 ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void updateSettings({ upcomingWindow: 90 });
                }}
              >
                Look 90 days ahead
              </button>
            ) : (
              <Link href="/people" className="btn">
                See everyone
              </Link>
            )
          }
        >
          A quiet stretch. The list fills again as birthdays come closer.
        </EmptyState>
      ) : (
        <>
          {nextUp && <NextUp entry={nextUp} />}
          {groupByMonth(upcoming).map((group) => (
            <section key={group.key} aria-labelledby={`month-${group.key}`}>
              <h2 id={`month-${group.key}`} className="month-heading">
                {monthName(group.date.month)} {group.date.year}
              </h2>
              <ul className="rows">
                {group.entries.map(({ item: person, date, daysUntil, turning, milestone }) => (
                  <li key={person.id} className="row">
                    <DateBadge month={date.month} day={date.day} today={daysUntil === 0} />
                    <Avatar name={person.name} avatar={person.avatar} size={44} />
                    <div className="row__main">
                      <Link href={personPath(person.id)} className="row__name">
                        {person.name}
                      </Link>
                      <span className="muted">
                        {[WEEKDAYS[dayOfWeek(date)], formatTurning(turning)].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    {milestone && <span className="chip chip--milestone">Milestone</span>}
                    <span className="row__when">{formatDaysUntil(daysUntil)}</span>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Add ${person.name}'s birthday to my calendar`}
                      onClick={() => {
                        downloadCalendar([person], settings, now());
                        toast("Calendar file downloaded");
                      }}
                    >
                      <Icon name="download" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
