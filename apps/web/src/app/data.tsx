import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Store, openStore } from "../db/store.ts";
import { DEFAULT_SETTINGS, type Person, type PersonDraft, type Settings } from "../people/schema.ts";
import { applyAppearance } from "../theme/appearance.ts";

export interface AppData {
  people: Person[];
  settings: Settings;
  /** Adds a person, or updates the one with `id`. */
  savePerson: (draft: PersonDraft, id?: string) => Promise<Person>;
  removePerson: (id: string) => Promise<void>;
  /** "merge" keeps the current list and overwrites people with the same id; "replace" swaps the list. */
  importPeople: (people: Person[], mode: "merge" | "replace") => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  deleteEverything: () => Promise<void>;
  /** The keys of reminders already shown, kept in the database so a reload does not repeat them. */
  reminderLog: { load: () => Promise<Set<string>>; mark: (keys: string[]) => Promise<void> };
}

const DataContext = createContext<AppData | null>(null);

export function useAppData(): AppData {
  const data = useContext(DataContext);
  if (!data) throw new Error("useAppData needs an AppDataProvider above it");
  return data;
}

// The list is kept in name order, so two people with the same birthday always appear in the same order.
const byName = (people: Person[]) =>
  [...people].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

type LoadState = { status: "loading" } | { status: "ready" } | { status: "failed" };

/**
 * Loads people and settings from IndexedDB and keeps React state and the database in step. Changes
 * to people are written first and shown once the write succeeded; settings are shown at once.
 */
export function AppDataProvider({ databaseName, children }: { databaseName?: string; children: ReactNode }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [people, setPeople] = useState<Person[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const storeRef = useRef<Store | null>(null);
  // The latest settings, readable from the actions below without making them depend on the state.
  const settingsRef = useRef(settings);

  useEffect(() => {
    let cancelled = false;
    let opened: Store | undefined;
    openStore(databaseName)
      .then(async (store) => {
        opened = store;
        const [storedPeople, storedSettings] = await Promise.all([store.listPeople(), store.loadSettings()]);
        if (cancelled) return;
        storeRef.current = store;
        setPeople(byName(storedPeople));
        settingsRef.current = storedSettings;
        setSettings(storedSettings);
        setState({ status: "ready" });
      })
      .catch(() => {
        // IndexedDB is missing or blocked (some private windows). The app cannot keep anything, so it says so.
        if (!cancelled) setState({ status: "failed" });
      });
    return () => {
      cancelled = true;
      opened?.close();
      storeRef.current = null;
    };
  }, [databaseName]);

  useEffect(() => {
    applyAppearance(settings);
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      applyAppearance(settings);
    };
    media.addEventListener("change", follow);
    return () => {
      media.removeEventListener("change", follow);
    };
  }, [settings]);

  const store = useCallback(() => {
    if (!storeRef.current) throw new Error("the database is not open");
    return storeRef.current;
  }, []);

  const actions = useMemo<Omit<AppData, "people" | "settings">>(
    () => ({
      async savePerson(draft, id) {
        const existing = id === undefined ? undefined : (await store().listPeople()).find((p) => p.id === id);
        const person: Person = {
          ...draft,
          id: existing?.id ?? crypto.randomUUID(),
          createdAt: existing?.createdAt ?? Date.now(),
        };
        await store().savePerson(person);
        setPeople((current) => byName([...current.filter((p) => p.id !== person.id), person]));
        return person;
      },
      async removePerson(id) {
        await store().removePerson(id);
        setPeople((current) => current.filter((p) => p.id !== id));
      },
      async importPeople(incoming, mode) {
        if (mode === "replace") await store().replacePeople(incoming);
        else await store().addPeople(incoming);
        setPeople(byName(await store().listPeople()));
      },
      async updateSettings(patch) {
        // Settings change on screen at once and are saved behind it: a radio button that waits for
        // the database before it looks selected feels broken.
        const next = { ...settingsRef.current, ...patch };
        settingsRef.current = next;
        setSettings(next);
        await store().saveSettings(next);
      },
      async deleteEverything() {
        await store().deleteEverything();
        setPeople([]);
        settingsRef.current = DEFAULT_SETTINGS;
        setSettings(DEFAULT_SETTINGS);
      },
      reminderLog: {
        load: () => store().loadSentReminders(),
        mark: (keys) => store().markRemindersSent(keys),
      },
    }),
    [store],
  );

  const value = useMemo(() => ({ people, settings, ...actions }), [people, settings, actions]);

  if (state.status === "loading") {
    return (
      <p className="app-status" role="status">
        Opening your birthday list…
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <div className="app-status" role="alert">
        <h1>This browser is not letting the app store anything</h1>
        <p>
          Birthday Reminders keeps your list in the browser's own database (IndexedDB). It is switched off or
          blocked here, which often happens in a private window. Open the app in a normal window to use it.
        </p>
      </div>
    );
  }
  return <DataContext value={value}>{children}</DataContext>;
}
