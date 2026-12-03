import { upcomingBirthdays } from "@birthday/dates";
import { useState } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { usePrefersReducedMotion } from "../app/motion.ts";
import { Link, personPath } from "../app/router.tsx";
import { Confetti } from "../celebrate/Confetti.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { DateBadge } from "../components/DateBadge.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { Icon } from "../components/Icon.tsx";
import { Welcome } from "../components/Welcome.tsx";
import { formatDaysUntil, formatLongDate, formatTurning } from "../people/format.ts";
import { notificationState } from "../reminders/support.ts";

const COMING_UP_DAYS = 30;
const COMING_UP_ROWS = 5;

function todayLine(name: string, turning: number | undefined): string {
  if (turning === undefined) return `It is ${name}'s birthday today`;
  return turning === 0 ? `${name} was born today` : `${name} turns ${turning} today`;
}

export function TodayView() {
  const { people, settings } = useAppData();
  const today = useToday();
  const reducedMotion = usePrefersReducedMotion();
  const [encores, setEncores] = useState(0);

  const upcoming = upcomingBirthdays(people, today, COMING_UP_DAYS, settings.leapDayRule);
  const celebrating = upcoming.filter((entry) => entry.daysUntil === 0);
  const next = upcoming.filter((entry) => entry.daysUntil > 0).slice(0, COMING_UP_ROWS);
  const hasBirthday = celebrating.length > 0;

  // One burst when the page opens on a birthday; each press of "Celebrate again" adds another.
  const burst = hasBirthday ? 1 + encores : 0;

  return (
    <>
      <header className="view-header">
        <div>
          <h1 tabIndex={-1}>Today</h1>
          <p className="muted">{formatLongDate(today, settings.dateFormat)}</p>
        </div>
      </header>

      {people.length === 0 ? (
        <Welcome />
      ) : (
        <>
          <p className="visually-hidden" role="status">
            {hasBirthday
              ? `${celebrating.length === 1 ? "One birthday" : `${celebrating.length} birthdays`} today: ${celebrating
                  .map((entry) => entry.item.name)
                  .join(", ")}.`
              : "No birthdays today."}
          </p>

          {hasBirthday ? (
            <ul className="heroes">
              {celebrating.map(({ item: person, turning, milestone }) => (
                <li key={person.id} className="hero">
                  <div className="hero__sprinkles" aria-hidden="true" />
                  <Avatar name={person.name} avatar={person.avatar} size={112} />
                  <div className="hero__text">
                    <p className="hero__eyebrow">
                      <Icon name="cake" size={18} /> Birthday today
                      {milestone && <span className="chip chip--milestone">Milestone</span>}
                    </p>
                    <h2>{todayLine(person.name, turning)}</h2>
                    {person.interests.length > 0 && (
                      <ul className="chips" aria-label={`${person.name}'s interests`}>
                        {person.interests.map((interest) => (
                          <li key={interest} className="chip chip--plain">
                            {interest}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="hero__actions">
                      <Link href={personPath(person.id)} className="btn btn--primary">
                        <Icon name="sparkles" /> Write a greeting
                      </Link>
                      <Link href={personPath(person.id, "gifts")} className="btn">
                        <Icon name="gift" /> Gift ideas
                      </Link>
                      <Link href={personPath(person.id, "card")} className="btn">
                        <Icon name="image" /> Make a card
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState art="calendar" title="No birthdays today">
              {next[0]
                ? `Next up is ${next[0].item.name}, ${formatDaysUntil(next[0].daysUntil).toLowerCase()}.`
                : `Nobody in your list has a birthday in the next ${COMING_UP_DAYS} days.`}
            </EmptyState>
          )}

          {hasBirthday && !reducedMotion && (
            <p className="celebrate-again">
              <button
                type="button"
                className="btn btn--quiet btn--small"
                onClick={() => {
                  setEncores((count) => count + 1);
                }}
              >
                <Icon name="sparkles" size={16} /> Celebrate again
              </button>
            </p>
          )}

          {!settings.remindersOn && notificationState() !== "unsupported" && (
            <p className="nudge">
              <Icon name="bell" size={18} />
              <span>
                Reminders are off. <Link href="/settings">Turn them on in Settings</Link>, or add birthdays to
                your calendar from a person's page.
              </span>
            </p>
          )}

          {next.length > 0 && (
            <section aria-labelledby="coming-up">
              <div className="section-heading">
                <h2 id="coming-up">Coming up</h2>
                <Link href="/upcoming">See all upcoming</Link>
              </div>
              <ul className="rows">
                {next.map(({ item: person, date, daysUntil, turning, milestone }) => (
                  <li key={person.id} className="row">
                    <DateBadge month={date.month} day={date.day} />
                    <Avatar name={person.name} avatar={person.avatar} size={44} />
                    <div className="row__main">
                      <Link href={personPath(person.id)} className="row__name">
                        {person.name}
                      </Link>
                      <span className="muted">
                        {[formatTurning(turning), milestone ? "milestone" : undefined]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <span className="row__when">{formatDaysUntil(daysUntil)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <Confetti burst={burst} />
    </>
  );
}
