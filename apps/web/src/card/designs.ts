export const DESIGNS = ["confetti", "balloons", "sunrise", "night", "botanical", "stripes"] as const;
export type Design = (typeof DESIGNS)[number];
export const DESIGN_LABELS: Record<Design, string> = {
  confetti: "Confetti",
  balloons: "Balloons",
  sunrise: "Sunrise",
  night: "Starry night",
  botanical: "Botanical",
  stripes: "Stripes",
};

export const CARD_COLORS = [
  { name: "Raspberry", hex: "#c2255c" },
  { name: "Tangerine", hex: "#d9541e" },
  { name: "Sunflower", hex: "#e0a100" },
  { name: "Emerald", hex: "#0f7b5f" },
  { name: "Ocean", hex: "#1d5fd1" },
  { name: "Violet", hex: "#6d3fd4" },
] as const;

export const CARD_FONTS = ["serif", "hand", "clean", "typewriter"] as const;
export type CardFont = (typeof CARD_FONTS)[number];
export const FONT_LABELS: Record<CardFont, string> = {
  serif: "Serif",
  hand: "Handwritten",
  clean: "Clean",
  typewriter: "Typewriter",
};
/** Canvas font families. Each list ends in a generic family, so scripts the first font lacks (Devanagari) still draw. */
export const FONT_STACKS: Record<CardFont, string> = {
  serif: '"Fraunces Variable", Georgia, serif',
  hand: '"Caveat", "Segoe Print", cursive',
  clean: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  typewriter: 'ui-monospace, "Cascadia Mono", Consolas, monospace',
};
/** Caveat is drawn small for its point size, so it gets a little more. */
export const FONT_SCALE: Record<CardFont, number> = { serif: 1, hand: 1.25, clean: 0.95, typewriter: 0.82 };

export interface CardSpec {
  design: Design;
  color: string;
  font: CardFont;
  headline: string;
  greeting: string;
  /** The round picture at the top: a loaded photo, or initials on a colour. Null leaves it out. */
  portrait: { kind: "photo"; image: CanvasImageSource } | { kind: "initials"; text: string } | null;
}

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;
