import { useMemo, useState } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { useToast } from "../app/toasts.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { Segmented } from "../components/Segmented.tsx";
import { formatBirthday } from "../people/format.ts";
import { RELATIONSHIP_LABELS } from "../people/PersonForm.tsx";
import {
  type DateOrder,
  IMPORT_FIELDS,
  type ImportField,
  type Mapping,
  buildDrafts,
  detectDateOrder,
  guessMapping,
  parseCsv,
} from "./csv.ts";

const FIELD_LABELS: Record<ImportField, string> = {
  name: "Name",
  birthday: "Birthday",
  relationship: "Relationship",
  interests: "Interests",
  notes: "Notes",
};

const PREVIEW_ROWS = 5;

/**
 * Shows what a CSV file would import before anything is saved: which column feeds which field, how
 * the dates are read, the first few people, and every row that would be skipped with the reason.
 */
export function CsvImportDialog({ text, onClose }: { text: string; onClose: () => void }) {
  const { settings, importPeople } = useAppData();
  const today = useToday();
  const toast = useToast();

  const rows = useMemo(() => parseCsv(text), [text]);
  const headers = useMemo(() => rows[0] ?? [], [rows]);
  const [hasHeader, setHasHeader] = useState(() =>
    Object.values(guessMapping(headers)).some((c) => c !== null),
  );
  const [mapping, setMapping] = useState<Mapping>(() => {
    const guessed = guessMapping(headers);
    // With no recognisable header, assume the usual "name, birthday" order.
    return guessed.name === null && guessed.birthday === null
      ? { ...guessed, name: 0, birthday: headers.length > 1 ? 1 : null }
      : guessed;
  });
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const [order, setOrder] = useState<DateOrder>(() =>
    detectDateOrder(dataRows.map((row) => (mapping.birthday === null ? "" : (row[mapping.birthday] ?? "")))),
  );

  const result = buildDrafts(dataRows, mapping, {
    order,
    today,
    remindDaysBefore: settings.remindDaysBefore,
    firstLine: hasHeader ? 2 : 1,
  });
  const ready = mapping.name !== null && mapping.birthday !== null && result.people.length > 0;

  const columnLabel = (index: number) =>
    hasHeader && headers[index] ? headers[index] : `Column ${index + 1}`;

  const runImport = async () => {
    await importPeople(
      result.people.map((draft, index) => ({
        ...draft,
        id: crypto.randomUUID(),
        createdAt: Date.now() + index,
      })),
      "merge",
    );
    toast(`${result.people.length} ${result.people.length === 1 ? "person" : "people"} imported`);
    onClose();
  };

  if (rows.length === 0) {
    return (
      <Dialog title="Import from CSV" onClose={onClose}>
        <p role="alert">That file has no rows.</p>
      </Dialog>
    );
  }

  return (
    <Dialog title="Import from CSV" onClose={onClose} wide>
      <div className="form">
        <fieldset className="mapping">
          <legend className="field__label">Which column is which?</legend>
          {IMPORT_FIELDS.map((field) => (
            <label key={field} className="mapping__row">
              <span>
                {FIELD_LABELS[field]}
                {(field === "name" || field === "birthday") && <span className="muted"> (needed)</span>}
              </span>
              <select
                value={mapping[field] ?? ""}
                onChange={(event) => {
                  const column = event.target.value === "" ? null : Number(event.target.value);
                  setMapping((current) => ({ ...current, [field]: column }));
                }}
              >
                <option value="">Not in the file</option>
                {headers.map((_, index) => (
                  <option key={index} value={index}>
                    {columnLabel(index)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>

        <div className="mapping__options">
          <label className="check">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(event) => {
                setHasHeader(event.target.checked);
              }}
            />
            The first row is a header
          </label>
          <Segmented
            label="Dates like 03/04 are"
            value={order}
            options={[
              { value: "dmy", label: "Day first (3 April)" },
              { value: "mdy", label: "Month first (4 March)" },
            ]}
            onChange={setOrder}
          />
        </div>

        <div>
          <p className="field__label" role="status">
            {result.people.length} {result.people.length === 1 ? "person" : "people"} ready
            {result.problems.length > 0 &&
              `, ${result.problems.length} ${result.problems.length === 1 ? "row" : "rows"} skipped`}
          </p>
          {result.people.length > 0 && (
            <div className="table-scroll">
              <table className="preview">
                <caption className="visually-hidden">The first rows as they would be imported</caption>
                <thead>
                  <tr>
                    <th scope="col">Name</th>
                    <th scope="col">Birthday</th>
                    <th scope="col">Relationship</th>
                    <th scope="col">Interests</th>
                    <th scope="col">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {result.people.slice(0, PREVIEW_ROWS).map((person, index) => (
                    <tr key={index}>
                      <td>{person.name}</td>
                      <td>{formatBirthday(person.birthday, settings.dateFormat)}</td>
                      <td>{RELATIONSHIP_LABELS[person.relationship]}</td>
                      <td>{person.interests.join(", ")}</td>
                      <td>{person.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {result.people.length > PREVIEW_ROWS && (
            <p className="field__hint">and {result.people.length - PREVIEW_ROWS} more.</p>
          )}
          {result.problems.length > 0 && (
            <ul className="problems" aria-label="Rows that will be skipped">
              {result.problems.slice(0, 8).map((problem) => (
                <li key={problem.line}>
                  Line {problem.line}: {problem.reason}
                </li>
              ))}
              {result.problems.length > 8 && <li>and {result.problems.length - 8} more.</li>}
            </ul>
          )}
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!ready}
            onClick={() => {
              void runImport();
            }}
          >
            Import {result.people.length} {result.people.length === 1 ? "person" : "people"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
