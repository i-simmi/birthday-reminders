import { BUDGETS, BUDGET_LABELS, type Budget } from "@birthday/shared";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../components/Icon.tsx";
import { Segmented } from "../components/Segmented.tsx";
import type { Person } from "../people/schema.ts";
import { type GiftAnswer, WriterInputError, suggestGifts } from "./api.ts";
import { ProvenanceNote } from "./Provenance.tsx";

export function GiftIdeas({ person, turning }: { person: Person; turning: number | undefined }) {
  const [budget, setBudget] = useState<Budget>("medium");
  const [answer, setAnswer] = useState<GiftAnswer>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      inFlight.current?.abort();
    },
    [],
  );

  const suggest = async () => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setBusy(true);
    setError(undefined);
    try {
      setAnswer(
        await suggestGifts(
          {
            relationship: person.relationship,
            interests: person.interests,
            ...(turning === undefined ? {} : { turning }),
            budget,
          },
          controller.signal,
        ),
      );
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof WriterInputError ? caught.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };

  return (
    <div className="writer">
      <form
        className="writer__controls"
        onSubmit={(event) => {
          event.preventDefault();
          void suggest();
        }}
      >
        <Segmented
          label="Price range"
          value={budget}
          options={BUDGETS.map((value) => ({ value, label: BUDGET_LABELS[value] }))}
          onChange={setBudget}
        />
        <div className="writer__submit">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            <Icon name="gift" /> {answer ? "Suggest again" : "Suggest gifts"}
          </button>
          <p className="field__hint">
            Based on the relationship, the age if known, and the interests (
            {person.interests.join(", ") || "none yet"}
            ). The name is not sent. You get ideas and a price range, never prices or shops, because nobody
            here knows today's prices.
          </p>
        </div>
      </form>

      <div className="writer__results" aria-live="polite" aria-busy={busy}>
        {busy && <p className="writer__busy">Thinking of gifts…</p>}
        {error && (
          <p className="field__error" role="alert">
            {error}
          </p>
        )}
        {answer && !busy && (
          <>
            <ProvenanceNote source={answer.source} notice={answer.notice} />
            <ul className="gifts">
              {answer.ideas.map((idea) => (
                <li key={idea.title} className="gift">
                  <span className="gift__icon" aria-hidden="true">
                    <Icon name="gift" />
                  </span>
                  <div>
                    <h3>{idea.title}</h3>
                    <p className="muted">{idea.reason}</p>
                  </div>
                  <span className="chip chip--plain">
                    Price range: {BUDGET_LABELS[idea.priceRange].toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
