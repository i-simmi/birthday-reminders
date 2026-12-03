import {
  type LeapDayRule,
  type PlainDate,
  ageOn,
  daysBetween,
  isMilestone,
  nextOccurrence,
} from "@birthday/dates";
import { useState } from "react";
import { Link, personPath } from "../app/router.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { Icon } from "../components/Icon.tsx";
import { formatBirthday, formatDaysUntil, formatTurning } from "./format.ts";
import { RELATIONSHIP_LABELS } from "./PersonForm.tsx";
import type { Person, Settings } from "./schema.ts";

/** What the views show about a person's next birthday. */
export function describeNext(person: Person, today: PlainDate, rule: LeapDayRule) {
  const date = nextOccurrence(person.birthday, today, rule);
  const turning = ageOn(person.birthday, date);
  return {
    date,
    daysUntil: daysBetween(today, date),
    turning,
    milestone: turning !== undefined && isMilestone(turning),
  };
}

/**
 * A person as a card that turns over: the front has the date and the countdown, the back has the
 * notes and interests. Both faces share one grid cell so the card keeps the height of the taller
 * face, and the hidden face is inert so it cannot be tabbed into.
 */
export function PersonCard({
  person,
  today,
  settings,
  onEdit,
  onRemove,
}: {
  person: Person;
  today: PlainDate;
  settings: Settings;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const next = describeNext(person, today, settings.leapDayRule);
  const turning = formatTurning(next.turning);

  return (
    <li className="flip" data-flipped={flipped}>
      <article className="flip__face person-card" inert={flipped} aria-label={person.name}>
        <div className="person-card__top">
          <Avatar name={person.name} avatar={person.avatar} size={64} />
          <div>
            <h3>
              <Link href={personPath(person.id)} className="person-card__link">
                {person.name}
              </Link>
            </h3>
            <p className="muted">{formatBirthday(person.birthday, settings.dateFormat)}</p>
          </div>
        </div>
        <p className="person-card__next">
          <strong>{formatDaysUntil(next.daysUntil)}</strong>
          {turning && <span> · {turning}</span>}
        </p>
        <div className="chips">
          <span className="chip chip--plain">{RELATIONSHIP_LABELS[person.relationship]}</span>
          {next.milestone && <span className="chip chip--milestone">Milestone</span>}
        </div>
        <div className="person-card__actions">
          <button
            type="button"
            className="btn btn--small"
            onClick={() => {
              setFlipped(true);
            }}
          >
            <Icon name="refresh" size={16} /> Notes
          </button>
          <button type="button" className="icon-button" onClick={onEdit} aria-label={`Edit ${person.name}`}>
            <Icon name="edit" />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onRemove}
            aria-label={`Remove ${person.name}`}
          >
            <Icon name="trash" />
          </button>
        </div>
      </article>

      <div className="flip__face flip__face--back person-card" inert={!flipped}>
        <h3>{person.name}</h3>
        <p className="person-card__notes">{person.notes || "No notes yet."}</p>
        {person.interests.length > 0 && (
          <ul className="chips" aria-label="Interests">
            {person.interests.map((interest) => (
              <li key={interest} className="chip">
                {interest}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">
          {person.remindDaysBefore === 0
            ? "Reminder on the day"
            : `Reminder ${person.remindDaysBefore} ${person.remindDaysBefore === 1 ? "day" : "days"} before, and on the day`}
        </p>
        <div className="person-card__actions">
          <button
            type="button"
            className="btn btn--small"
            onClick={() => {
              setFlipped(false);
            }}
          >
            <Icon name="refresh" size={16} /> Back
          </button>
        </div>
      </div>
    </li>
  );
}
