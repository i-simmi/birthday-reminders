import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App.tsx";
import { ClockProvider } from "../src/app/clock.tsx";
import { openStore } from "../src/db/store.ts";
import type { Person, Settings } from "../src/people/schema.ts";
import { DEFAULT_SETTINGS } from "../src/people/schema.ts";
import { freshDatabaseName } from "./people.ts";

/** Local noon on 4 December 2026: a Friday, with the year end inside a 30-day window. */
export const NOW = new Date(2026, 11, 4, 12, 0, 0);

/**
 * Renders the whole app at a path, on its own database, with the clock fixed. People and settings
 * given here are written to the database first, the way a returning visitor would find them.
 */
export async function renderApp(
  path: string,
  seed: { people?: Person[]; settings?: Partial<Settings>; now?: Date; databaseName?: string } = {},
) {
  // Passing the name of an earlier render's database plays the part of the same visitor coming back.
  const databaseName = seed.databaseName ?? freshDatabaseName();
  const store = await openStore(databaseName);
  if (seed.people) await store.addPeople(seed.people);
  if (seed.settings) await store.saveSettings({ ...DEFAULT_SETTINGS, ...seed.settings });
  store.close();

  window.history.replaceState(null, "", path);
  const now = seed.now ?? NOW;
  const view = render(
    <ClockProvider now={() => now}>
      <App databaseName={databaseName} />
    </ClockProvider>,
  );
  return { ...view, user: userEvent.setup(), databaseName };
}
