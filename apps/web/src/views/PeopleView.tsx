import { RELATIONSHIPS, type Relationship } from "@birthday/shared";
import { useMemo, useState } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { usePersonEditor } from "../app/editor.tsx";
import { useToast } from "../app/toasts.tsx";
import { ConfirmDialog } from "../components/Dialog.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { Icon } from "../components/Icon.tsx";
import { demoPeople } from "../people/demo.ts";
import { PersonCard } from "../people/PersonCard.tsx";
import { RELATIONSHIP_LABELS } from "../people/PersonForm.tsx";
import { SORTS, SORT_LABELS, type Sort, allTags, filterPeople, sortPeople } from "../people/query.ts";
import type { Person } from "../people/schema.ts";

export function PeopleView() {
  const { people, settings, importPeople, removePerson } = useAppData();
  const today = useToday();
  const editor = usePersonEditor();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [relationship, setRelationship] = useState<Relationship | "all">("all");
  const [tag, setTag] = useState("all");
  const [sort, setSort] = useState<Sort>("next");
  const [removing, setRemoving] = useState<Person | null>(null);

  const tags = useMemo(() => allTags(people), [people]);
  // A tag can disappear when the last person carrying it is edited; fall back to "all" then.
  const activeTag = tags.includes(tag) ? tag : "all";
  const visible = useMemo(
    () =>
      sortPeople(
        filterPeople(people, { search, relationship, tag: activeTag }),
        sort,
        today,
        settings.leapDayRule,
      ),
    [people, search, relationship, activeTag, sort, today, settings.leapDayRule],
  );

  const loadDemo = async () => {
    await importPeople(demoPeople(today), "merge");
    toast("Demo people loaded");
  };

  return (
    <>
      <header className="view-header">
        <div>
          <h1 tabIndex={-1}>All people</h1>
          <p className="muted" role="status">
            {people.length === 0
              ? "Nobody yet"
              : visible.length === people.length
                ? `${people.length} ${people.length === 1 ? "person" : "people"}`
                : `${visible.length} of ${people.length} shown`}
          </p>
        </div>
      </header>

      {people.length === 0 ? (
        <EmptyState
          art="balloons"
          title="Your list is empty"
          actions={
            <>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  editor.open();
                }}
              >
                <Icon name="plus" /> Add your first person
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  void loadDemo();
                }}
              >
                Load demo people
              </button>
            </>
          }
        >
          Add the people whose birthdays you want to remember, or load a made-up list to look around first.
        </EmptyState>
      ) : (
        <>
          <div className="toolbar" role="search">
            <label className="search">
              <span className="visually-hidden">Search people</span>
              <Icon name="search" />
              <input
                type="search"
                placeholder="Search names, notes and interests"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                }}
              />
            </label>
            <label className="toolbar__select">
              <span>Relationship</span>
              <select
                value={relationship}
                onChange={(event) => {
                  setRelationship(event.target.value as Relationship | "all");
                }}
              >
                <option value="all">Everyone</option>
                {RELATIONSHIPS.map((value) => (
                  <option key={value} value={value}>
                    {RELATIONSHIP_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
            <label className="toolbar__select">
              <span>Interest</span>
              <select
                value={activeTag}
                onChange={(event) => {
                  setTag(event.target.value);
                }}
              >
                <option value="all">Any</option>
                {tags.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="toolbar__select">
              <span>Sort by</span>
              <select
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value as Sort);
                }}
              >
                {SORTS.map((value) => (
                  <option key={value} value={value}>
                    {SORT_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {visible.length === 0 ? (
            <EmptyState
              art="search"
              title="Nobody matches"
              actions={
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setSearch("");
                    setRelationship("all");
                    setTag("all");
                  }}
                >
                  Clear the filters
                </button>
              }
            >
              No one fits that search and those filters.
            </EmptyState>
          ) : (
            <ul className="card-grid">
              {visible.map((person) => (
                <PersonCard
                  key={person.id}
                  person={person}
                  today={today}
                  settings={settings}
                  onEdit={() => {
                    editor.open(person);
                  }}
                  onRemove={() => {
                    setRemoving(person);
                  }}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          body="Their birthday, notes and photo are deleted from this device. This cannot be undone."
          confirmLabel="Remove"
          onCancel={() => {
            setRemoving(null);
          }}
          onConfirm={() => {
            void removePerson(removing.id).then(() => {
              toast(`${removing.name} removed`);
              setRemoving(null);
            });
          }}
        />
      )}
    </>
  );
}
