import { type KeyboardEvent, useId, useState } from "react";
import { Icon } from "./Icon.tsx";

/** Free-text tags: type one and press Enter or comma. Backspace in an empty box removes the last tag. */
export function TagInput({
  label,
  hint,
  tags,
  onChange,
  maxTags,
  maxLength,
}: {
  label: string;
  hint: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  maxTags: number;
  maxLength: number;
}) {
  const [text, setText] = useState("");
  const inputId = useId();
  const hintId = useId();
  const full = tags.length >= maxTags;

  const commit = () => {
    const tag = text.trim().replace(/,+$/, "").trim();
    setText("");
    if (!tag || full) return;
    if (!tags.some((existing) => existing.toLowerCase() === tag.toLowerCase())) onChange([...tags, tag]);
  };

  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commit();
    } else if (event.key === "Backspace" && text === "" && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <div className="field">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="tag-input">
        <ul className="tag-input__tags" aria-label={`${label} added`}>
          {tags.map((tag) => (
            <li key={tag} className="chip">
              {tag}
              <button
                type="button"
                className="chip__remove"
                aria-label={`Remove ${tag}`}
                onClick={() => {
                  onChange(tags.filter((other) => other !== tag));
                }}
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
        <input
          id={inputId}
          value={text}
          maxLength={maxLength}
          disabled={full}
          aria-describedby={hintId}
          placeholder={full ? "" : "Add one and press Enter"}
          onChange={(event) => {
            setText(event.target.value);
          }}
          onKeyDown={handleKey}
          onBlur={commit}
        />
      </div>
      <p id={hintId} className="field__hint">
        {full ? `That is the most this list holds (${maxTags}).` : hint}
      </p>
    </div>
  );
}
