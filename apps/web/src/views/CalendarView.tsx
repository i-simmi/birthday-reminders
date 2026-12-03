import {
  type PlainDate,
  addDays,
  addMonths,
  ageOn,
  dayOfWeek,
  isCelebratedOn,
  isSameDate,
  monthGrid,
  toIsoDate,
} from "@birthday/dates";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { usePersonEditor } from "../app/editor.tsx";
import { Link, personPath } from "../app/router.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { Icon } from "../components/Icon.tsx";
import { WEEKDAYS, formatLongDate, formatTurning, monthName } from "../people/format.ts";
import type { Person } from "../people/schema.ts";

const MAX_FACES = 3;

/**
 * A month grid that works like a desktop date picker. Only the cursor's day is in the tab order
 * (a "roving tabindex"), and the arrow keys, Home, End, Page Up and Page Down move the cursor, as
 * the ARIA grid pattern describes: https://www.w3.org/WAI/ARIA/apg/patterns/grid/examples/data-grids/
 */
export function CalendarView() {
  const { people, settings } = useAppData();
  const today = useToday();
  const editor = usePersonEditor();

  // The cursor is the day with focus and the day whose birthdays are listed below the grid.
  const [cursor, setCursor] = useState<PlainDate>(today);
  const gridRef = useRef<HTMLTableElement>(null);
  const focusAfterRender = useRef(false);

  const weeks = monthGrid(cursor.year, cursor.month, settings.firstDayOfWeek);
  const birthdaysOn = (date: PlainDate): Person[] =>
    people.filter((person) => isCelebratedOn(person.birthday, date, settings.leapDayRule));
  const selected = birthdaysOn(cursor);

  // After a key press the newly current day may be a button that did not exist a moment ago (another
  // month), so focus moves once React has drawn it.
  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    gridRef.current?.querySelector<HTMLElement>(`[data-date="${toIsoDate(cursor)}"]`)?.focus();
  }, [cursor]);

  const moveTo = (date: PlainDate, focus = true) => {
    focusAfterRender.current = focus;
    setCursor(date);
  };

  const handleKey = (event: KeyboardEvent<HTMLTableElement>) => {
    const weekdayIndex = (dayOfWeek(cursor) - settings.firstDayOfWeek + 7) % 7;
    const moves: Record<string, PlainDate> = {
      ArrowLeft: addDays(cursor, -1),
      ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7),
      ArrowDown: addDays(cursor, 7),
      Home: addDays(cursor, -weekdayIndex),
      End: addDays(cursor, 6 - weekdayIndex),
      PageUp: addMonths(cursor, event.shiftKey ? -12 : -1),
      PageDown: addMonths(cursor, event.shiftKey ? 12 : 1),
    };
    const target = moves[event.key];
    if (!target) return;
    event.preventDefault();
    moveTo(target);
  };

  const title = `${monthName(cursor.month)} ${cursor.year}`;

  return (
    <>
      <header className="view-header">
        <div>
          <h1 tabIndex={-1}>Calendar</h1>
          <p className="muted">Arrow keys move by day and week, Page Up and Page Down by month.</p>
        </div>
        <div className="calendar-nav">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous month"
            onClick={() => {
              moveTo(addMonths(cursor, -1), false);
            }}
          >
            <Icon name="chevron-left" />
          </button>
          <h2 id="calendar-title" className="calendar-nav__title" aria-live="polite">
            {title}
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Next month"
            onClick={() => {
              moveTo(addMonths(cursor, 1), false);
            }}
          >
            <Icon name="chevron-right" />
          </button>
          <button
            type="button"
            className="btn btn--small"
            onClick={() => {
              moveTo(today, false);
            }}
          >
            Today
          </button>
        </div>
      </header>

      <table
        ref={gridRef}
        className="calendar"
        role="grid"
        aria-labelledby="calendar-title"
        onKeyDown={handleKey}
      >
        <thead>
          <tr>
            {(weeks[0] ?? []).map((date) => {
              const weekday = WEEKDAYS[dayOfWeek(date)] ?? "";
              return (
                <th key={weekday} scope="col" abbr={weekday}>
                  {weekday.slice(0, 3)}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={toIsoDate(week[0] ?? cursor)}>
              {week.map((date) => {
                const here = birthdaysOn(date);
                const isCursor = isSameDate(date, cursor);
                const label = [
                  formatLongDate(date, settings.dateFormat),
                  isSameDate(date, today) ? "today" : undefined,
                  here.length > 0
                    ? `${here.length === 1 ? "1 birthday" : `${here.length} birthdays`}: ${here.map((p) => p.name).join(", ")}`
                    : undefined,
                ]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <td key={toIsoDate(date)} role="gridcell" aria-selected={isCursor}>
                    <button
                      type="button"
                      className="calendar__day"
                      data-date={toIsoDate(date)}
                      data-outside={date.month !== cursor.month}
                      data-today={isSameDate(date, today)}
                      tabIndex={isCursor ? 0 : -1}
                      onClick={() => {
                        moveTo(date);
                      }}
                    >
                      {/* The name is the full sentence; the number and the faces are for the eye only. */}
                      <span className="visually-hidden">{label}</span>
                      <span className="calendar__number" aria-hidden="true">
                        {date.day}
                      </span>
                      <span className="calendar__faces" aria-hidden="true">
                        {here.slice(0, MAX_FACES).map((person) => (
                          <Avatar key={person.id} name={person.name} avatar={person.avatar} size={26} />
                        ))}
                        {here.length > MAX_FACES && (
                          <span className="calendar__more">+{here.length - MAX_FACES}</span>
                        )}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <section className="panel day-panel" aria-live="polite" aria-labelledby="day-title">
        <h2 id="day-title">{formatLongDate(cursor, settings.dateFormat)}</h2>
        {selected.length === 0 ? (
          <p className="muted">
            No birthdays on this day.{" "}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                editor.open();
              }}
            >
              Add a person
            </button>
          </p>
        ) : (
          <ul className="rows">
            {selected.map((person) => {
              const turning = formatTurning(ageOn(person.birthday, cursor));
              return (
                <li key={person.id} className="row">
                  <Avatar name={person.name} avatar={person.avatar} size={44} />
                  <div className="row__main">
                    <Link href={personPath(person.id)} className="row__name">
                      {person.name}
                    </Link>
                    {turning && <span className="muted">{turning}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
