import { useState } from "react";
import { useClock, useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { usePersonEditor } from "../app/editor.tsx";
import { Link, type PersonTab, navigate, personPath } from "../app/router.tsx";
import { useToast } from "../app/toasts.tsx";
import { downloadCalendar } from "../calendar/export.ts";
import { CardMaker } from "../card/CardMaker.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { ConfirmDialog } from "../components/Dialog.tsx";
import { Icon } from "../components/Icon.tsx";
import { type TabItem, Tabs } from "../components/Tabs.tsx";
import { formatBirthday, formatDaysUntil, formatLongDate, formatTurning } from "../people/format.ts";
import { describeNext } from "../people/PersonCard.tsx";
import { RELATIONSHIP_LABELS } from "../people/PersonForm.tsx";
import type { Person } from "../people/schema.ts";
import { GiftIdeas } from "../writer/GiftIdeas.tsx";
import { type ChosenGreeting, GreetingWriter, greetingName } from "../writer/GreetingWriter.tsx";

const TABS: readonly TabItem<PersonTab>[] = [
  { id: "greeting", label: "Greeting", icon: "sparkles" },
  { id: "gifts", label: "Gift ideas", icon: "gift" },
  { id: "card", label: "Card", icon: "image" },
];

export function PersonView({ person, tab }: { person: Person; tab: PersonTab }) {
  const { settings, removePerson } = useAppData();
  const today = useToday();
  const now = useClock();
  const editor = usePersonEditor();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [greeting, setGreeting] = useState<ChosenGreeting | null>(null);

  const next = describeNext(person, today, settings.leapDayRule);
  const turning = formatTurning(next.turning);
  const leapDay = person.birthday.month === 2 && person.birthday.day === 29;

  return (
    <>
      <Link href="/people" className="back-link">
        <Icon name="chevron-left" size={18} /> All people
      </Link>

      <header className="person-header">
        <Avatar name={person.name} avatar={person.avatar} size={96} />
        <div className="person-header__text">
          <h1 tabIndex={-1}>{person.name}</h1>
          <p className="muted">
            {RELATIONSHIP_LABELS[person.relationship]} · born{" "}
            {formatBirthday(person.birthday, settings.dateFormat)}
          </p>
          <p className="person-header__next">
            <strong>{formatDaysUntil(next.daysUntil)}</strong>
            <span>
              {" "}
              · {formatLongDate(next.date, settings.dateFormat)}
              {turning && ` · ${turning}`}
            </span>
            {next.milestone && <span className="chip chip--milestone">Milestone</span>}
          </p>
          {leapDay && (
            <p className="muted">
              Born on 29 February. In years without one, this app celebrates on{" "}
              {settings.leapDayRule === "feb28" ? "28 February" : "1 March"}. You can change that in{" "}
              <Link href="/settings">Settings</Link>.
            </p>
          )}
        </div>
        <div className="person-header__actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              downloadCalendar([person], settings, now());
              toast("Calendar file downloaded");
            }}
          >
            <Icon name="calendar" /> Add to my calendar
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              editor.open(person);
            }}
          >
            <Icon name="edit" /> Edit
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              setConfirming(true);
            }}
          >
            <Icon name="trash" /> Remove
          </button>
        </div>
      </header>

      <section className="panel person-details" aria-label="Notes and interests">
        <div>
          <h2>Notes</h2>
          <p className="person-card__notes">{person.notes || "No notes yet."}</p>
        </div>
        <div>
          <h2>Interests</h2>
          {person.interests.length > 0 ? (
            <ul className="chips">
              {person.interests.map((interest) => (
                <li key={interest} className="chip">
                  {interest}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">None yet. Add some for better greetings and gift ideas.</p>
          )}
        </div>
        <div>
          <h2>Reminder</h2>
          <p>
            {person.remindDaysBefore === 0
              ? "On the day."
              : `${person.remindDaysBefore} ${person.remindDaysBefore === 1 ? "day" : "days"} before, and on the day.`}
          </p>
        </div>
      </section>

      <Tabs
        label={`Tools for ${person.name}'s birthday`}
        tabs={TABS}
        active={tab}
        onChange={(next) => {
          navigate(personPath(person.id, next), { replace: true });
        }}
      >
        {tab === "greeting" && (
          <GreetingWriter person={person} turning={next.turning} chosen={greeting} onChoose={setGreeting} />
        )}
        {tab === "gifts" && <GiftIdeas person={person} turning={next.turning} />}
        {tab === "card" && (
          <CardMaker person={person} greeting={greeting?.text} name={greetingName(person.name)} />
        )}
      </Tabs>

      {confirming && (
        <ConfirmDialog
          title={`Remove ${person.name}?`}
          body="Their birthday, notes and photo are deleted from this device. This cannot be undone."
          confirmLabel="Remove"
          onCancel={() => {
            setConfirming(false);
          }}
          onConfirm={() => {
            void removePerson(person.id).then(() => {
              toast(`${person.name} removed`);
              navigate("/people", { replace: true });
            });
          }}
        />
      )}
    </>
  );
}
