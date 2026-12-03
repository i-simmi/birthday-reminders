import { LANGUAGES, LANGUAGE_NAMES, type Language } from "@birthday/shared";
import { type ChangeEvent, type ReactNode, useId, useState } from "react";
import { useClock, useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { downloadFile } from "../app/download.ts";
import { useToast } from "../app/toasts.tsx";
import { downloadCalendar } from "../calendar/export.ts";
import { ConfirmDialog, Dialog } from "../components/Dialog.tsx";
import { Icon } from "../components/Icon.tsx";
import { Segmented } from "../components/Segmented.tsx";
import { createBackup, readBackup } from "../import/backup.ts";
import { CsvImportDialog } from "../import/CsvImportDialog.tsx";
import { demoPeople } from "../people/demo.ts";
import { formatDate } from "../people/format.ts";
import { RemindersPanel } from "../reminders/RemindersPanel.tsx";
import { ACCENTS, type Accent, type Backup, MAX_REMIND_DAYS, type Settings } from "../people/schema.ts";
import { resolveTheme } from "../theme/appearance.ts";

const ACCENT_LABELS: Record<Accent, string> = {
  raspberry: "Raspberry",
  tangerine: "Tangerine",
  gold: "Gold",
  emerald: "Emerald",
  ocean: "Ocean",
  violet: "Violet",
};

const MAX_IMPORT_BYTES = 5_000_000;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="panel settings-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

export function SettingsView() {
  const { people, settings, updateSettings, importPeople, deleteEverything } = useAppData();
  const today = useToday();
  const now = useClock();
  const toast = useToast();
  const id = useId();

  const [remind, setRemind] = useState(String(settings.remindDaysBefore));
  const [pendingBackup, setPendingBackup] = useState<Backup | null>(null);
  const [csvText, setCsvText] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const set = (patch: Partial<Settings>) => {
    void updateSettings(patch);
  };

  const readFile = async (event: ChangeEvent<HTMLInputElement>, onText: (text: string) => void) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setImportError(null);
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError("That file is larger than 5 MB, which is more than this app will read.");
      return;
    }
    onText(await file.text());
  };

  const restore = async (mode: "merge" | "replace") => {
    if (!pendingBackup) return;
    await importPeople(pendingBackup.people, mode);
    if (mode === "replace" && pendingBackup.settings) await updateSettings(pendingBackup.settings);
    toast(
      `${pendingBackup.people.length} ${pendingBackup.people.length === 1 ? "person" : "people"} restored`,
    );
    setPendingBackup(null);
  };

  const example = { year: 1996, month: 12, day: 4 };
  const resolvedTheme = resolveTheme(settings.theme);

  return (
    <>
      <header className="view-header">
        <div>
          <h1 tabIndex={-1}>Settings</h1>
          <p className="muted">Saved on this device as you change them.</p>
        </div>
      </header>

      <div className="settings">
        <Section title="Appearance">
          <Segmented
            label="Theme"
            value={settings.theme}
            options={[
              { value: "system", label: "Match my device" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={(theme) => {
              set({ theme });
            }}
          />
          <fieldset>
            <legend className="field__label">Accent colour</legend>
            <div className="accents">
              {ACCENTS.map((accent) => (
                // Each swatch carries its own theme and accent attributes, so it shows that accent's
                // real colour from tokens.css whatever the page's accent is.
                <label key={accent} className="accent" data-theme={resolvedTheme} data-accent={accent}>
                  <input
                    type="radio"
                    name={`${id}-accent`}
                    checked={settings.accent === accent}
                    onChange={() => {
                      set({ accent });
                    }}
                  />
                  <span className="accent__dot" aria-hidden="true" />
                  <span className="accent__name">{ACCENT_LABELS[accent]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </Section>

        <Section title="Dates">
          <div>
            <Segmented
              label="A 29 February birthday, in a year without one, is celebrated on"
              value={settings.leapDayRule}
              options={[
                { value: "feb28", label: "28 February" },
                { value: "mar1", label: "1 March" },
              ]}
              onChange={(leapDayRule) => {
                set({ leapDayRule });
              }}
            />
            <p className="field__hint">
              In a leap year it is always the 29th. This choice also decides the day in reminders and in
              calendar files.
            </p>
          </div>
          <Segmented
            label="Weeks start on"
            value={settings.firstDayOfWeek}
            options={[
              { value: 1, label: "Monday" },
              { value: 0, label: "Sunday" },
            ]}
            onChange={(firstDayOfWeek) => {
              set({ firstDayOfWeek });
            }}
          />
          <div className="field">
            <label className="field__label" htmlFor={`${id}-format`}>
              Date format
            </label>
            <select
              id={`${id}-format`}
              className="input--medium"
              value={settings.dateFormat}
              onChange={(event) => {
                set({ dateFormat: event.target.value as Settings["dateFormat"] });
              }}
            >
              {(["dmy", "mdy", "iso"] as const).map((format) => (
                <option key={format} value={format}>
                  {formatDate(example, format)}
                </option>
              ))}
            </select>
          </div>
        </Section>

        <Section title="Greetings">
          <div className="field">
            <label className="field__label" htmlFor={`${id}-language`}>
              Write greetings in
            </label>
            <select
              id={`${id}-language`}
              className="input--medium"
              value={settings.greetingLanguage}
              onChange={(event) => {
                set({ greetingLanguage: event.target.value as Language });
              }}
            >
              {LANGUAGES.map((language) => (
                <option key={language} value={language}>
                  {LANGUAGE_NAMES[language]}
                </option>
              ))}
            </select>
            <p className="field__hint">You can still pick another language for a single greeting.</p>
          </div>
        </Section>

        <Section title="Reminders">
          <RemindersPanel />
        </Section>

        <Section title="Reminder default">
          <div className="field">
            <label className="field__label" htmlFor={`${id}-remind`}>
              For a new person, remind me this many days before
            </label>
            <input
              id={`${id}-remind`}
              className="input--short"
              inputMode="numeric"
              maxLength={2}
              value={remind}
              aria-describedby={`${id}-remind-hint`}
              onChange={(event) => {
                const text = event.target.value.replace(/\D/g, "");
                setRemind(text);
                if (text !== "" && Number(text) <= MAX_REMIND_DAYS) set({ remindDaysBefore: Number(text) });
              }}
            />
            <p id={`${id}-remind-hint`} className="field__hint">
              0 to {MAX_REMIND_DAYS}. People already in the list keep their own setting.
            </p>
          </div>
        </Section>

        <Section title="Your data">
          <p>
            Your list lives in this browser on this device. There is no account and no server copy, so a
            backup file is the only way to move it or get it back.
          </p>
          <div className="settings__actions">
            <button
              type="button"
              className="btn"
              disabled={people.length === 0}
              onClick={() => {
                const backup = createBackup(people, settings, now());
                downloadFile(
                  "birthday-reminders-backup.json",
                  JSON.stringify(backup, null, 2),
                  "application/json",
                );
                toast("Backup downloaded");
              }}
            >
              <Icon name="download" /> Export a backup
            </button>
            <label className="btn file-button">
              <input
                type="file"
                accept="application/json,.json"
                className="visually-hidden"
                onChange={(event) => {
                  void readFile(event, (text) => {
                    const result = readBackup(text);
                    if (result.ok) setPendingBackup(result.backup);
                    else setImportError(result.message);
                  });
                }}
              />
              <Icon name="upload" /> Restore a backup
            </label>
            <label className="btn file-button">
              <input
                type="file"
                accept="text/csv,.csv,text/plain"
                className="visually-hidden"
                onChange={(event) => {
                  void readFile(event, setCsvText);
                }}
              />
              <Icon name="upload" /> Import a CSV file
            </label>
            <button
              type="button"
              className="btn"
              disabled={people.length === 0}
              onClick={() => {
                downloadCalendar(people, settings, now());
                toast("Calendar file downloaded");
              }}
            >
              <Icon name="calendar" /> Add everyone to my calendar
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void importPeople(demoPeople(today), "merge").then(() => {
                  toast("Demo people loaded");
                });
              }}
            >
              Load demo people
            </button>
          </div>
          {importError && (
            <p className="field__error" role="alert">
              {importError}
            </p>
          )}
          <div className="danger-zone">
            <div>
              <h3>Delete everything</h3>
              <p className="muted">Removes every person, photo and setting from this device.</p>
            </div>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setConfirmingDelete(true);
              }}
            >
              <Icon name="trash" /> Delete everything
            </button>
          </div>
        </Section>
      </div>

      {pendingBackup && (
        <Dialog
          title="Restore this backup?"
          onClose={() => {
            setPendingBackup(null);
          }}
        >
          <p>
            The file holds {pendingBackup.people.length}{" "}
            {pendingBackup.people.length === 1 ? "person" : "people"}, exported on{" "}
            {pendingBackup.exportedAt.slice(0, 10)}. You have {people.length} now.
          </p>
          <p className="field__hint">
            Adding keeps your list and updates anyone who is in both. Replacing swaps your list and settings
            for the file's.
          </p>
          <div className="dialog__actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPendingBackup(null);
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                void restore("replace");
              }}
            >
              Replace my list
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                void restore("merge");
              }}
            >
              Add to my list
            </button>
          </div>
        </Dialog>
      )}

      {csvText !== null && (
        <CsvImportDialog
          text={csvText}
          onClose={() => {
            setCsvText(null);
          }}
        />
      )}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete everything?"
          body={`This removes ${people.length} ${people.length === 1 ? "person" : "people"}, their photos and all settings from this device. Export a backup first if you might want them back.`}
          confirmLabel="Delete everything"
          onCancel={() => {
            setConfirmingDelete(false);
          }}
          onConfirm={() => {
            void deleteEverything().then(() => {
              setRemind("3");
              setConfirmingDelete(false);
              toast("Everything was deleted");
            });
          }}
        />
      )}
    </>
  );
}
