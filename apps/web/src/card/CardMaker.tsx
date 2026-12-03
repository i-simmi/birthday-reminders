import { useEffect, useId, useMemo, useRef, useState } from "react";
import { downloadFile, slug } from "../app/download.ts";
import { usePrefersReducedMotion } from "../app/motion.ts";
import { useToast } from "../app/toasts.tsx";
import { initialsOf } from "../components/Avatar.tsx";
import { Icon } from "../components/Icon.tsx";
import { Segmented } from "../components/Segmented.tsx";
import type { Person } from "../people/schema.ts";
import {
  CARD_COLORS,
  CARD_FONTS,
  CARD_HEIGHT,
  CARD_WIDTH,
  type CardFont,
  type CardSpec,
  DESIGNS,
  DESIGN_LABELS,
  type Design,
  FONT_LABELS,
  FONT_STACKS,
} from "./designs.ts";
import { drawCard } from "./draw.ts";

const MAX_GREETING = 600;

/** The person's photo as an image the canvas can draw; null until it has loaded, or when they use initials. */
function usePhoto(person: Person): HTMLImageElement | null {
  const [loaded, setLoaded] = useState<{ url: string; image: HTMLImageElement } | null>(null);
  const url = person.avatar.kind === "photo" ? person.avatar.dataUrl : null;
  useEffect(() => {
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      setLoaded({ url, image });
    };
    image.src = url;
    return () => {
      image.onload = null;
    };
  }, [url]);
  return loaded && loaded.url === url ? loaded.image : null;
}

export function CardMaker({
  person,
  greeting,
  name,
}: {
  person: Person;
  greeting: string | undefined;
  name: string;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const toast = useToast();
  const id = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photo = usePhoto(person);

  const [design, setDesign] = useState<Design>("confetti");
  const [color, setColor] = useState<string>(CARD_COLORS[0].hex);
  const [font, setFont] = useState<CardFont>("serif");
  const [headline, setHeadline] = useState("Happy Birthday");
  const [text, setText] = useState(greeting ?? `Happy birthday, ${name}! Wishing you a wonderful year.`);
  const [showPortrait, setShowPortrait] = useState(true);
  // Bumped when the web fonts finish loading, so the card is drawn again with the right letters.
  const [fontsReady, setFontsReady] = useState(0);

  const initials = initialsOf(person.name);
  const spec = useMemo<CardSpec>(
    () => ({
      design,
      color,
      font,
      headline,
      greeting: text,
      portrait: !showPortrait
        ? null
        : photo
          ? { kind: "photo", image: photo }
          : { kind: "initials", text: initials },
    }),
    [design, color, font, headline, text, showPortrait, photo, initials],
  );
  // The animation clock starts once, so editing the card does not make the decoration jump back.
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    // A canvas draws with a fallback font until the real one is loaded, and it does not redraw by itself.
    void Promise.all([
      document.fonts.load(`700 48px ${FONT_STACKS.serif}`),
      document.fonts.load(`700 48px ${FONT_STACKS.hand}`),
    ]).then(() => {
      if (!cancelled) setFontsReady((count) => count + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    if (reducedMotion) {
      drawCard(context, spec, 0);
      return;
    }
    let frame = 0;
    const tick = (now: number) => {
      startedAt.current ??= now;
      drawCard(context, spec, (now - startedAt.current) / 1000);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion, fontsReady, spec]);

  const download = () => {
    // The file is drawn on its own canvas at t = 0, so it does not depend on where the animation happens to be.
    const canvas = document.createElement("canvas");
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) return;
    drawCard(context, spec, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      downloadFile(`${slug(person.name)}-birthday-card.png`, blob, "image/png");
      toast("Card saved as a PNG");
    }, "image/png");
  };

  return (
    <div className="card-maker">
      <div className="card-maker__preview">
        <canvas
          ref={canvasRef}
          className="card-maker__canvas"
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          role="img"
          aria-label={`Card preview, ${DESIGN_LABELS[design]} design. It says: ${headline}. ${text}`}
        />
        <button type="button" className="btn btn--primary" onClick={download}>
          <Icon name="download" /> Download PNG
        </button>
      </div>

      <div className="card-maker__controls">
        <fieldset>
          <legend className="field__label">Design</legend>
          <div className="design-grid">
            {DESIGNS.map((value) => (
              <label key={value} className="design" data-design={value}>
                <input
                  type="radio"
                  name={`${id}-design`}
                  checked={design === value}
                  onChange={() => {
                    setDesign(value);
                  }}
                />
                <span>{DESIGN_LABELS[value]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="swatches">
          <legend className="field__label">Colour</legend>
          <div className="swatches__row">
            {CARD_COLORS.map((option) => (
              <label key={option.hex} className="swatch" style={{ background: option.hex }}>
                <input
                  type="radio"
                  name={`${id}-color`}
                  checked={color === option.hex}
                  onChange={() => {
                    setColor(option.hex);
                  }}
                />
                <span className="visually-hidden">{option.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Segmented
          label="Lettering"
          value={font}
          options={CARD_FONTS.map((value) => ({ value, label: FONT_LABELS[value] }))}
          onChange={setFont}
        />

        <div className="field">
          <label className="field__label" htmlFor={`${id}-headline`}>
            Headline
          </label>
          <input
            id={`${id}-headline`}
            value={headline}
            maxLength={40}
            onChange={(event) => {
              setHeadline(event.target.value);
            }}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor={`${id}-text`}>
            Message
          </label>
          <textarea
            id={`${id}-text`}
            rows={6}
            maxLength={MAX_GREETING}
            value={text}
            aria-describedby={`${id}-text-hint`}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
          <p id={`${id}-text-hint`} className="field__hint">
            {greeting
              ? "This started as the greeting you picked. The lettering shrinks to fit a long message."
              : "Write your own, or pick a greeting on the Greeting tab and come back."}
          </p>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={showPortrait}
            onChange={(event) => {
              setShowPortrait(event.target.checked);
            }}
          />
          Show {person.avatar.kind === "photo" ? "the photo" : "the initials"}
        </label>
      </div>
    </div>
  );
}
