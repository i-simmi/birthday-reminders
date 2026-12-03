import {
  LANGUAGES,
  LANGUAGE_NAMES,
  LENGTHS,
  LIMITS,
  type Language,
  type Length,
  TONES,
  TONE_LABELS,
  type Tone,
} from "@birthday/shared";
import { useEffect, useId, useRef, useState } from "react";
import { useAppData } from "../app/data.tsx";
import { Link, personPath } from "../app/router.tsx";
import { useToast } from "../app/toasts.tsx";
import { Icon } from "../components/Icon.tsx";
import { Segmented } from "../components/Segmented.tsx";
import type { Person } from "../people/schema.ts";
import { ReadAloud } from "../speech/ReadAloud.tsx";
import { type GreetingAnswer, type Provenance, WriterInputError, writeGreetings } from "./api.ts";
import { ProvenanceNote } from "./Provenance.tsx";

/** The greeting the person settled on, shared with the card maker and the read-aloud controls. */
export interface ChosenGreeting {
  text: string;
  language: Language;
}

const TITLES = new Set([
  "grandma",
  "grandpa",
  "granny",
  "aunt",
  "auntie",
  "uncle",
  "dr",
  "dr.",
  "mr",
  "mrs",
  "ms",
  "prof",
]);

/** What to call someone in a greeting: the first name, unless the name starts with a title ("Grandma Ines"). */
export function greetingName(fullName: string): string {
  const [first = fullName, ...rest] = fullName.trim().split(/\s+/);
  return rest.length === 0 || TITLES.has(first.toLowerCase()) ? fullName.trim() : first;
}

const LENGTH_LABELS: Record<Length, string> = { short: "Short", medium: "Medium", long: "Long" };

type Status =
  { kind: "idle" } | { kind: "writing"; slot: number | "all" } | { kind: "error"; message: string };

export function GreetingWriter({
  person,
  turning,
  chosen,
  onChoose,
}: {
  person: Person;
  turning: number | undefined;
  chosen: ChosenGreeting | null;
  onChoose: (greeting: ChosenGreeting | null) => void;
}) {
  const { settings } = useAppData();
  const toast = useToast();
  const id = useId();

  const [name, setName] = useState(() => greetingName(person.name));
  const [tone, setTone] = useState<Tone>("warm");
  const [length, setLength] = useState<Length>("medium");
  const [language, setLanguage] = useState<Language>(settings.greetingLanguage);

  const [variants, setVariants] = useState<string[]>([]);
  const [written, setWritten] = useState<{ language: Language } & Provenance>();
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  // Counts requests for this person, so each "another one" asks the templates for the next variation.
  const round = useRef(0);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      inFlight.current?.abort();
    },
    [],
  );

  const request = async (slot: number | "all") => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setStatus({ kind: "writing", slot });
    round.current += 1;

    let answer: GreetingAnswer;
    try {
      answer = await writeGreetings(
        {
          name: name.trim() || greetingName(person.name),
          relationship: person.relationship,
          interests: person.interests,
          ...(turning === undefined ? {} : { turning }),
          tone,
          length,
          language,
          count: slot === "all" ? 3 : 1,
          avoid: slot === "all" ? [] : variants.map((text) => text.slice(0, LIMITS.greetingChars)),
          variation: round.current,
        },
        controller.signal,
      );
    } catch (error) {
      if (controller.signal.aborted) return;
      setStatus({
        kind: "error",
        message: error instanceof WriterInputError ? error.message : "Something went wrong. Try again.",
      });
      return;
    }

    const next =
      slot === "all"
        ? answer.variants
        : variants.map((text, i) => (i === slot ? (answer.variants[0] ?? text) : text));
    const picked = slot === "all" ? 0 : selected;
    setVariants(next);
    setSelected(picked);
    setWritten({ language, source: answer.source, notice: answer.notice });
    setStatus({ kind: "idle" });
    const text = next[picked];
    if (text !== undefined) onChoose({ text, language });
  };

  const choose = (index: number) => {
    setSelected(index);
    const text = variants[index];
    if (text !== undefined && written) onChoose({ text, language: written.language });
  };

  const edit = (index: number, text: string) => {
    setVariants((current) => current.map((value, i) => (i === index ? text : value)));
    if (index === selected && written) onChoose({ text, language: written.language });
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("Greeting copied");
    } catch {
      toast("Copying is blocked in this browser. Select the text and copy it by hand.");
    }
  };

  const share = async (text: string) => {
    try {
      await navigator.share({ text });
    } catch {
      // The person closed the share sheet; nothing to report.
    }
  };

  const busy = status.kind === "writing";
  const text = chosen?.text ?? "";

  return (
    <div className="writer">
      <form
        className="writer__controls"
        onSubmit={(event) => {
          event.preventDefault();
          void request("all");
        }}
      >
        <div className="field">
          <label className="field__label" htmlFor={`${id}-name`}>
            Name in the greeting
          </label>
          <input
            id={`${id}-name`}
            className="input--medium"
            value={name}
            maxLength={LIMITS.nameChars}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </div>
        <Segmented
          label="Tone"
          value={tone}
          options={TONES.map((value) => ({ value, label: TONE_LABELS[value] }))}
          onChange={setTone}
        />
        <Segmented
          label="Length"
          value={length}
          options={LENGTHS.map((value) => ({ value, label: LENGTH_LABELS[value] }))}
          onChange={setLength}
        />
        <div className="field">
          <label className="field__label" htmlFor={`${id}-language`}>
            Language
          </label>
          <select
            id={`${id}-language`}
            className="input--medium"
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value as Language);
            }}
          >
            {LANGUAGES.map((value) => (
              <option key={value} value={value}>
                {LANGUAGE_NAMES[value]}
              </option>
            ))}
          </select>
        </div>
        <div className="writer__submit">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            <Icon name="sparkles" /> {variants.length > 0 ? "Write three new ones" : "Write greetings"}
          </button>
          <p className="field__hint">
            Sent to the writer: the name above, the relationship, the age if known, and the interests. Notes
            and photos never leave this device.
          </p>
        </div>
      </form>

      <div className="writer__results" aria-live="polite" aria-busy={busy}>
        {status.kind === "writing" && status.slot === "all" && <p className="writer__busy">Writing…</p>}
        {status.kind === "error" && (
          <p className="field__error" role="alert">
            {status.message}
          </p>
        )}

        {written && variants.length > 0 && (
          <>
            <ProvenanceNote source={written.source} notice={written.notice} />
            <fieldset className="variants">
              <legend className="visually-hidden">Pick a greeting</legend>
              {variants.map((variant, index) => {
                const isSelected = index === selected;
                const rewriting = status.kind === "writing" && status.slot === index;
                return (
                  <div key={index} className="variant" data-selected={isSelected} aria-busy={rewriting}>
                    <label className="variant__pick">
                      <input
                        type="radio"
                        name={`${id}-variant`}
                        checked={isSelected}
                        onChange={() => {
                          choose(index);
                        }}
                      />
                      <span>Greeting {index + 1}</span>
                    </label>
                    {isSelected ? (
                      <textarea
                        className="variant__text"
                        lang={written.language}
                        aria-label={`Greeting ${index + 1}, editable`}
                        rows={Math.min(14, Math.max(3, Math.ceil(variant.length / 34)))}
                        maxLength={LIMITS.greetingChars}
                        value={variant}
                        onChange={(event) => {
                          edit(index, event.target.value);
                        }}
                      />
                    ) : (
                      <p className="variant__text" lang={written.language}>
                        {variant}
                      </p>
                    )}
                    <div className="variant__actions">
                      <button
                        type="button"
                        className="btn btn--small"
                        disabled={busy}
                        onClick={() => {
                          void request(index);
                        }}
                      >
                        <Icon name="refresh" size={16} /> {rewriting ? "Writing…" : "Another one"}
                      </button>
                      <button
                        type="button"
                        className="btn btn--small"
                        onClick={() => {
                          void copy(variant);
                        }}
                      >
                        <Icon name="copy" size={16} /> Copy
                      </button>
                    </div>
                  </div>
                );
              })}
            </fieldset>

            <div className="send" role="group" aria-label="Send the selected greeting">
              {"share" in navigator && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    void share(text);
                  }}
                >
                  <Icon name="share" /> Share
                </button>
              )}
              <a
                className="btn"
                href={`https://wa.me/?text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="chat" /> WhatsApp
              </a>
              <a
                className="btn"
                href={`mailto:?subject=${encodeURIComponent("Happy birthday!")}&body=${encodeURIComponent(text)}`}
              >
                <Icon name="mail" /> Email
              </a>
              <Link href={personPath(person.id, "card")} className="btn">
                <Icon name="image" /> Put it on a card
              </Link>
            </div>

            <ReadAloud text={text} language={written.language} />
          </>
        )}
      </div>
    </div>
  );
}
