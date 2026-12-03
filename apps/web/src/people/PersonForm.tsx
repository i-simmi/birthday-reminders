import { checkBirthday } from "@birthday/dates";
import { LIMITS, RELATIONSHIPS, type Relationship } from "@birthday/shared";
import { type SyntheticEvent, useEffect, useId, useRef, useState } from "react";
import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { useToast } from "../app/toasts.tsx";
import { Avatar } from "../components/Avatar.tsx";
import { Dialog } from "../components/Dialog.tsx";
import { TagInput } from "../components/TagInput.tsx";
import { AvatarCropper } from "./AvatarCropper.tsx";
import { MONTHS } from "./format.ts";
import { AVATAR_COLORS, type Avatar as AvatarData, MAX_REMIND_DAYS, type Person } from "./schema.ts";

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  family: "Family",
  friend: "Friend",
  colleague: "Colleague",
  other: "Other",
};

type Errors = Partial<Record<"name" | "birthday" | "remind", string>>;

/** The add and edit form, in a dialog. Pass a person to edit them; leave it out to add someone. */
export function PersonForm({ person, onClose }: { person?: Person | undefined; onClose: () => void }) {
  const { people, settings, savePerson } = useAppData();
  const today = useToday();
  const toast = useToast();
  const id = useId();

  const [name, setName] = useState(person?.name ?? "");
  const [day, setDay] = useState(person ? String(person.birthday.day) : "");
  const [month, setMonth] = useState(person ? String(person.birthday.month) : "");
  const [year, setYear] = useState(person?.birthday.year === undefined ? "" : String(person.birthday.year));
  const [relationship, setRelationship] = useState<Relationship>(person?.relationship ?? "friend");
  const [interests, setInterests] = useState(person?.interests ?? []);
  const [notes, setNotes] = useState(person?.notes ?? "");
  const [avatar, setAvatar] = useState<AvatarData>(
    person?.avatar ?? {
      kind: "initials",
      color: AVATAR_COLORS[people.length % AVATAR_COLORS.length] ?? "teal",
    },
  );
  const [remind, setRemind] = useState(String(person?.remindDaysBefore ?? settings.remindDaysBefore));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  // Going back from a photo to initials restores the colour that was there before.
  const [initialsColor, setInitialsColor] = useState(
    avatar.kind === "initials"
      ? avatar.color
      : (AVATAR_COLORS[people.length % AVATAR_COLORS.length] ?? "teal"),
  );
  const formRef = useRef<HTMLFormElement>(null);

  // After a refused submit, focus lands on the first field with a problem, where its message is read
  // out. It runs as an effect because the aria-invalid attributes only exist after the re-render.
  useEffect(() => {
    if (failedAttempts > 0) formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failedAttempts]);

  const validate = (): Errors => {
    const found: Errors = {};
    if (!name.trim()) found.name = "Enter a name.";
    const birthday = { day: Number(day), month: Number(month), year: year.trim() ? Number(year) : undefined };
    if (!day.trim() || !month) found.birthday = "Enter the day and the month. The year is optional.";
    else {
      const problem = checkBirthday(birthday, today);
      if (problem === "invalid_date")
        found.birthday = "That date does not exist. Check the day, month and year.";
      if (problem === "in_future") found.birthday = "That date is in the future.";
    }
    const lead = Number(remind);
    if (!remind.trim() || !Number.isInteger(lead) || lead < 0 || lead > MAX_REMIND_DAYS) {
      found.remind = `Enter a whole number of days from 0 to ${MAX_REMIND_DAYS}.`;
    }
    return found;
  };

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFailedAttempts((count) => count + 1);
      return;
    }
    setSaving(true);
    const saved = await savePerson(
      {
        name: name.trim(),
        birthday: { day: Number(day), month: Number(month), ...(year.trim() ? { year: Number(year) } : {}) },
        relationship,
        interests,
        notes: notes.trim(),
        avatar,
        remindDaysBefore: Number(remind),
      },
      person?.id,
    );
    toast(person ? `${saved.name} updated` : `${saved.name} added`);
    onClose();
  };

  const birthdayInvalid = errors.birthday !== undefined;

  return (
    <Dialog title={person ? `Edit ${person.name}` : "Add a person"} onClose={onClose}>
      <form
        ref={formRef}
        className="form"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
      >
        {photoFile ? (
          <AvatarCropper
            file={photoFile}
            onCancel={() => {
              setPhotoFile(null);
            }}
            onDone={(dataUrl) => {
              setAvatar({ kind: "photo", dataUrl });
              setPhotoFile(null);
            }}
          />
        ) : (
          <div className="form__avatar">
            <Avatar name={name || "?"} avatar={avatar} size={72} />
            <div className="form__avatar-choices">
              {avatar.kind === "initials" && (
                <fieldset className="swatches">
                  <legend className="field__label">Avatar colour</legend>
                  <div className="swatches__row">
                    {AVATAR_COLORS.map((color) => (
                      <label key={color} className={`swatch avatar--${color}`}>
                        <input
                          type="radio"
                          name={`${id}-color`}
                          checked={avatar.color === color}
                          onChange={() => {
                            setInitialsColor(color);
                            setAvatar({ kind: "initials", color });
                          }}
                        />
                        <span className="visually-hidden">{color}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="form__avatar-buttons">
                <label className="btn btn--small file-button">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="visually-hidden"
                    onChange={(event) => {
                      setPhotoFile(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                  />
                  {avatar.kind === "photo" ? "Change photo" : "Use a photo"}
                </label>
                {avatar.kind === "photo" && (
                  <button
                    type="button"
                    className="btn btn--small"
                    onClick={() => {
                      setAvatar({ kind: "initials", color: initialsColor });
                    }}
                  >
                    Use initials
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="field">
          <label className="field__label" htmlFor={`${id}-name`}>
            Name
          </label>
          <input
            id={`${id}-name`}
            value={name}
            maxLength={LIMITS.nameChars}
            autoComplete="off"
            aria-invalid={errors.name !== undefined}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          {errors.name && (
            <p id={`${id}-name-error`} className="field__error">
              {errors.name}
            </p>
          )}
        </div>

        <fieldset className="field" aria-describedby={`${id}-birthday-hint`}>
          <legend className="field__label">Birthday</legend>
          <div className="date-fields">
            <label>
              <span className="field__sublabel">Day</span>
              <input
                inputMode="numeric"
                value={day}
                maxLength={2}
                aria-invalid={birthdayInvalid}
                onChange={(event) => {
                  setDay(event.target.value.replace(/\D/g, ""));
                }}
              />
            </label>
            <label>
              <span className="field__sublabel">Month</span>
              <select
                value={month}
                aria-invalid={birthdayInvalid}
                onChange={(event) => {
                  setMonth(event.target.value);
                }}
              >
                <option value="">Choose…</option>
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="field__sublabel">Year (optional)</span>
              <input
                inputMode="numeric"
                value={year}
                maxLength={4}
                aria-invalid={birthdayInvalid}
                onChange={(event) => {
                  setYear(event.target.value.replace(/\D/g, ""));
                }}
              />
            </label>
          </div>
          <p id={`${id}-birthday-hint`} className={errors.birthday ? "field__error" : "field__hint"}>
            {errors.birthday ?? "Leave the year empty if you do not know it; the age is then left out."}
          </p>
        </fieldset>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-relationship`}>
            Relationship
          </label>
          <select
            id={`${id}-relationship`}
            value={relationship}
            onChange={(event) => {
              setRelationship(event.target.value as Relationship);
            }}
          >
            {RELATIONSHIPS.map((value) => (
              <option key={value} value={value}>
                {RELATIONSHIP_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <TagInput
          label="Interests"
          hint="Used for greetings and gift ideas, and as filters."
          tags={interests}
          onChange={setInterests}
          maxTags={LIMITS.interests}
          maxLength={LIMITS.interestChars}
        />

        <div className="field">
          <label className="field__label" htmlFor={`${id}-notes`}>
            Notes
          </label>
          <textarea
            id={`${id}-notes`}
            rows={3}
            value={notes}
            maxLength={1000}
            aria-describedby={`${id}-notes-hint`}
            onChange={(event) => {
              setNotes(event.target.value);
            }}
          />
          <p id={`${id}-notes-hint`} className="field__hint">
            Notes stay on this device. They are never sent to the greeting writer.
          </p>
        </div>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-remind`}>
            Remind me this many days before
          </label>
          <input
            id={`${id}-remind`}
            className="input--short"
            inputMode="numeric"
            value={remind}
            maxLength={2}
            aria-invalid={errors.remind !== undefined}
            aria-describedby={`${id}-remind-hint`}
            onChange={(event) => {
              setRemind(event.target.value.replace(/\D/g, ""));
            }}
          />
          <p id={`${id}-remind-hint`} className={errors.remind ? "field__error" : "field__hint"}>
            {errors.remind ?? "0 means on the day only."}
          </p>
        </div>

        <div className="dialog__actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {person ? "Save changes" : "Add person"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
