import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadAloud, wordAt } from "../src/speech/ReadAloud.tsx";

interface FakeUtterance {
  text: string;
  lang: string;
  voice: SpeechSynthesisVoice | null;
  rate: number;
  pitch: number;
  onboundary: ((event: Partial<SpeechSynthesisEvent>) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

const voice = (name: string, lang: string, isDefault = false) =>
  ({ name, lang, default: isDefault, localService: true, voiceURI: name }) as SpeechSynthesisVoice;

/** A stand-in for the browser's speech engine that records what it was asked to say. */
function fakeSpeech(voices: SpeechSynthesisVoice[]) {
  const spoken: FakeUtterance[] = [];
  const listeners = new Set<() => void>();
  const synth = {
    available: voices,
    getVoices: () => synth.available,
    speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    /** Voices arriving late, the way Chrome delivers them. */
    load(next: SpeechSynthesisVoice[]) {
      synth.available = next;
      for (const listener of listeners) listener();
    },
  };
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      lang = "";
      voice = null;
      rate = 1;
      pitch = 1;
      onboundary = null;
      onend = null;
      onerror = null;
      constructor(readonly text: string) {}
    },
  );
  return { synth, spoken };
}

const VOICES = [
  voice("Aria", "en-US", true),
  voice("Hazel", "en-GB"),
  voice("Swara", "hi-IN"),
  voice("Elvira", "es-ES"),
];
const TEXT = "Happy birthday, dear Mira!";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Read aloud", () => {
  it("offers only the voices for the greeting's language", () => {
    fakeSpeech(VOICES);
    const { rerender } = render(<ReadAloud text={TEXT} language="en" />);
    const options = () => screen.getAllByRole("option").map((option) => option.textContent);
    expect(options()).toEqual(["Aria (en-US)", "Hazel (en-GB)"]);
    rerender(<ReadAloud text="जन्मदिन मुबारक" language="hi" />);
    expect(options()).toEqual(["Swara (hi-IN)"]);
  });

  it("speaks with the chosen voice, speed and pitch", async () => {
    const { spoken } = fakeSpeech(VOICES);
    const user = userEvent.setup();
    render(<ReadAloud text={TEXT} language="en" />);
    await user.selectOptions(screen.getByLabelText("Voice"), "Hazel (en-GB)");
    fireEvent.change(screen.getByLabelText(/Speed/), { target: { value: "0.8" } });
    fireEvent.change(screen.getByLabelText(/Pitch/), { target: { value: "1.3" } });
    await user.click(screen.getByRole("button", { name: "Play" }));

    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: TEXT, lang: "en-GB", rate: 0.8, pitch: 1.3 });
    expect(spoken[0]?.voice?.name).toBe("Hazel");
  });

  it("highlights the word being spoken and clears it at the end", async () => {
    const { spoken } = fakeSpeech(VOICES);
    const user = userEvent.setup();
    render(<ReadAloud text={TEXT} language="en" />);
    await user.click(screen.getByRole("button", { name: "Play" }));
    const utterance = spoken[0]!;
    const marked = () => document.querySelector("mark")?.textContent;

    expect(marked()).toBeUndefined();
    act(() => utterance.onboundary?.({ name: "word", charIndex: 6, charLength: 8 }));
    expect(marked()).toBe("birthday");
    // Some voices give no length; the word is then read from the text.
    act(() => utterance.onboundary?.({ name: "word", charIndex: 21 }));
    expect(marked()).toBe("Mira!");
    act(() => utterance.onboundary?.({ name: "sentence", charIndex: 0 }));
    expect(marked()).toBe("Mira!");

    act(() => utterance.onend?.());
    expect(marked()).toBeUndefined();
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("pauses, resumes and stops", async () => {
    const { synth } = fakeSpeech(VOICES);
    const user = userEvent.setup();
    render(<ReadAloud text={TEXT} language="en" />);
    await user.click(screen.getByRole("button", { name: "Play" }));
    await user.click(screen.getByRole("button", { name: "Pause" }));
    expect(synth.pause).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Resume" }));
    expect(synth.resume).toHaveBeenCalledTimes(1);
    synth.cancel.mockClear();
    await user.click(screen.getByRole("button", { name: "Stop" }));
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });

  it("ignores the end of an utterance that was already replaced", async () => {
    const { spoken } = fakeSpeech(VOICES);
    const user = userEvent.setup();
    render(<ReadAloud text={TEXT} language="en" />);
    await user.click(screen.getByRole("button", { name: "Play" }));
    await user.click(screen.getByRole("button", { name: "Stop" }));
    await user.click(screen.getByRole("button", { name: "Play" }));
    // The first, cancelled utterance reports its end late.
    act(() => spoken[0]?.onend?.());
    expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  });

  it("stops speaking when the greeting changes or the panel is removed", () => {
    const { synth } = fakeSpeech(VOICES);
    const { rerender, unmount } = render(<ReadAloud text={TEXT} language="en" />);
    synth.cancel.mockClear();
    rerender(<ReadAloud text="A different greeting" language="en" />);
    expect(synth.cancel).toHaveBeenCalledTimes(1);
    unmount();
    expect(synth.cancel).toHaveBeenCalledTimes(2);
  });

  it("shows the voices once they arrive late", () => {
    const { synth } = fakeSpeech([]);
    render(<ReadAloud text={TEXT} language="en" />);
    expect(screen.getByText(/No voices are installed on this device/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
    act(() => {
      synth.load(VOICES);
    });
    expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  });

  it("offers the other voices, with a warning, when none speaks the language", () => {
    fakeSpeech(VOICES);
    render(<ReadAloud text="Joyeux anniversaire" language="fr" />);
    expect(screen.getByText(/This device has no French voice/)).toBeTruthy();
    expect(screen.getAllByRole("option")).toHaveLength(4);
  });

  it("says so in a browser with no speech synthesis", () => {
    render(<ReadAloud text={TEXT} language="en" />);
    expect(screen.getByText("This browser cannot read text aloud.")).toBeTruthy();
  });
});

describe("finding the spoken word", () => {
  it.each([
    { index: 0, length: 5, word: "Happy" },
    { index: 6, length: undefined, word: "birthday," },
    { index: 6, length: 0, word: "birthday," },
    { index: 26, length: undefined, word: "" },
  ])("at $index with length $length", ({ index, length, word }) => {
    const { start, end } = wordAt(TEXT, index, length);
    expect(TEXT.slice(start, end)).toBe(word);
  });
});
