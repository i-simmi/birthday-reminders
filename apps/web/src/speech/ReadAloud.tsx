import { LANGUAGE_NAMES, type Language } from "@birthday/shared";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "../components/Icon.tsx";

/*
 * Read aloud with the Web Speech API. Three things about it are easy to miss:
 *  - getVoices() is often empty at first; the list arrives later with a "voiceschanged" event.
 *  - "boundary" events, which say which word is being spoken, are not fired by every voice
 *    (network voices in Chrome skip them), so the highlight is a bonus, never something to rely on.
 *  - Speech keeps going after the component is gone unless it is cancelled.
 * https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis
 */

const supported = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

// getVoices() returns a new array each call; the snapshot must stay the same object until the list changes.
let voiceCache: SpeechSynthesisVoice[] = [];

function subscribeToVoices(listener: () => void) {
  if (!supported()) return () => undefined;
  const synth = window.speechSynthesis;
  const refresh = () => {
    voiceCache = synth.getVoices();
    listener();
  };
  refresh();
  synth.addEventListener("voiceschanged", refresh);
  return () => {
    synth.removeEventListener("voiceschanged", refresh);
  };
}

const useVoices = () => useSyncExternalStore(subscribeToVoices, () => voiceCache);

/** The word that starts at `index`, for voices that report where a word begins but not how long it is. */
export function wordAt(
  text: string,
  index: number,
  length: number | undefined,
): { start: number; end: number } {
  if (length && length > 0) return { start: index, end: index + length };
  const rest = /^\S+/.exec(text.slice(index));
  return { start: index, end: index + (rest ? rest[0].length : 0) };
}

type Playback = "idle" | "speaking" | "paused";

export function ReadAloud({ text, language }: { text: string; language: Language }) {
  const voices = useVoices();
  const id = useId();
  const [voiceName, setVoiceName] = useState("");
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [playback, setPlayback] = useState<Playback>("idle");
  const [word, setWord] = useState<{ start: number; end: number } | null>(null);
  // Only events from the newest utterance may change the state; a cancelled one still fires "end".
  const current = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = () => {
    current.current = null;
    if (supported()) window.speechSynthesis.cancel();
    setPlayback("idle");
    setWord(null);
  };

  // Stop when the text or the language changes under the speaker, and when the panel goes away.
  useEffect(() => stop, [text, language]);

  if (!supported()) {
    return (
      <section className="read-aloud" aria-label="Read aloud">
        <p className="muted">This browser cannot read text aloud.</p>
      </section>
    );
  }

  const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
  // With no voice for the language, every voice is offered and the note below explains the catch.
  const offered = matching.length > 0 ? matching : voices;
  const voice =
    offered.find((candidate) => candidate.name === voiceName) ?? offered.find((v) => v.default) ?? offered[0];

  const play = () => {
    stop();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang ?? language;
    if (voice) utterance.voice = voice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.onboundary = (event) => {
      if (current.current !== utterance || event.name === "sentence") return;
      setWord(wordAt(text, event.charIndex, event.charLength));
    };
    const finish = () => {
      if (current.current !== utterance) return;
      current.current = null;
      setPlayback("idle");
      setWord(null);
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    current.current = utterance;
    window.speechSynthesis.speak(utterance);
    setPlayback("speaking");
  };

  const slider = (label: string, value: number, onChange: (value: number) => void) => (
    <label className="read-aloud__slider">
      <span>
        {label} <span className="muted">{value.toFixed(1)}</span>
      </span>
      <input
        type="range"
        min={0.5}
        max={1.5}
        step={0.1}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
    </label>
  );

  return (
    <section className="read-aloud" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>
        <Icon name="speaker" size={18} /> Read aloud
      </h3>

      {voices.length === 0 ? (
        <p className="muted" role="status">
          No voices are installed on this device, so there is nothing to read with. Voices come from the
          operating system's speech settings.
        </p>
      ) : (
        <>
          {/* The spoken copy is for sighted listeners following along; a screen reader already has the greeting above. */}
          <p className="read-aloud__text" lang={language} aria-hidden="true">
            {word ? (
              <>
                {text.slice(0, word.start)}
                <mark>{text.slice(word.start, word.end)}</mark>
                {text.slice(word.end)}
              </>
            ) : (
              text
            )}
          </p>

          <div className="read-aloud__controls">
            <label className="read-aloud__voice">
              <span>Voice</span>
              <select
                value={voice?.name ?? ""}
                onChange={(event) => {
                  setVoiceName(event.target.value);
                }}
              >
                {offered.map((candidate) => (
                  <option key={candidate.name} value={candidate.name}>
                    {candidate.name} ({candidate.lang})
                  </option>
                ))}
              </select>
            </label>
            {slider("Speed", rate, setRate)}
            {slider("Pitch", pitch, setPitch)}
          </div>
          {matching.length === 0 && (
            <p className="field__hint" role="status">
              This device has no {LANGUAGE_NAMES[language]} voice. Another voice can still read the greeting,
              but it will pronounce it by its own language's rules.
            </p>
          )}

          <div className="read-aloud__buttons">
            {playback === "idle" && (
              <button
                type="button"
                className="btn btn--small btn--primary"
                onClick={play}
                disabled={!text.trim()}
              >
                <Icon name="play" size={16} /> Play
              </button>
            )}
            {playback === "speaking" && (
              <button
                type="button"
                className="btn btn--small"
                onClick={() => {
                  window.speechSynthesis.pause();
                  setPlayback("paused");
                }}
              >
                <Icon name="pause" size={16} /> Pause
              </button>
            )}
            {playback === "paused" && (
              <button
                type="button"
                className="btn btn--small btn--primary"
                onClick={() => {
                  window.speechSynthesis.resume();
                  setPlayback("speaking");
                }}
              >
                <Icon name="play" size={16} /> Resume
              </button>
            )}
            {playback !== "idle" && (
              <button type="button" className="btn btn--small" onClick={stop}>
                <Icon name="stop" size={16} /> Stop
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
