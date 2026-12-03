/** Measures a string in the current font. The canvas does this in the app; tests pass a simple stand-in. */
export type Measure = (text: string) => number;

/**
 * Breaks text into lines no wider than `maxWidth`. The canvas has no text wrapping of its own.
 * Line breaks typed by the person are kept, and a single word wider than the line is split so it
 * cannot run off the card.
 */
export function wrapText(measure: Measure, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      while (measure(line) > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > maxWidth) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

export interface FittedText {
  size: number;
  lineHeight: number;
  lines: string[];
}

/**
 * Picks the largest font size, from `maxSize` down to `minSize`, at which the wrapped text fits the
 * box. At the smallest size the text is cut to the lines that fit and ends in an ellipsis, so a very
 * long greeting never overflows the card.
 */
export function fitText(
  measureAt: (size: number) => Measure,
  text: string,
  box: { width: number; height: number },
  sizes: { maxSize: number; minSize: number; lineHeight: number },
): FittedText {
  for (let size = sizes.maxSize; size >= sizes.minSize; size -= 2) {
    const lines = wrapText(measureAt(size), text, box.width);
    const lineHeight = size * sizes.lineHeight;
    if (lines.length * lineHeight <= box.height) return { size, lineHeight, lines };
  }
  const size = sizes.minSize;
  const lineHeight = size * sizes.lineHeight;
  const room = Math.max(1, Math.floor(box.height / lineHeight));
  const lines = wrapText(measureAt(size), text, box.width).slice(0, room);
  lines[lines.length - 1] = `${(lines.at(-1) ?? "").replace(/[\s.,;:!?]+$/, "")}…`;
  return { size, lineHeight, lines };
}
