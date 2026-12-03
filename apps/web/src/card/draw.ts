import { contrastRatio, readableOn } from "../theme/contrast.ts";
import { CARD_HEIGHT as H, CARD_WIDTH as W, type CardSpec, FONT_SCALE, FONT_STACKS } from "./designs.ts";
import { fitText } from "./text.ts";

type Ctx = CanvasRenderingContext2D;

const INK = "#1f1a2e";
const PAPER = "#fffaf3";
const PARTY = ["#f2c14e", "#5fd4b0", "#8ab4ff", "#ff8fb1", "#c0a6ff", "#ffa26b"];

/** Blends two #rrggbb colours; 0 gives the first, 1 the second. */
export function mix(a: string, b: string, amount: number): string {
  const channel = (hex: string, offset: number) => parseInt(hex.slice(offset, offset + 2), 16);
  const blend = (offset: number) =>
    Math.round(channel(a, offset) + (channel(b, offset) - channel(a, offset)) * amount)
      .toString(16)
      .padStart(2, "0");
  return `#${blend(1)}${blend(3)}${blend(5)}`;
}

/**
 * The headline is drawn in the card's colour. A pale choice such as yellow would vanish on a light
 * card, so the colour is darkened step by step until it reaches the 3:1 that WCAG asks of large text.
 */
export function legibleOn(color: string, background: string): string {
  let result = color;
  for (let step = 0; step < 10 && contrastRatio(result, background) < 3; step++)
    result = mix(result, INK, 0.12);
  return result;
}

// The decorations are scattered by a fixed sequence, so a card looks the same on every draw and in the saved file.
function scatter(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

interface Palette {
  background: string;
  text: string;
  accent: string;
}

function confetti(ctx: Ctx, color: string, t: number): Palette {
  const background = mix(color, PAPER, 0.9);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  const next = scatter(11);
  const colors = [color, ...PARTY];
  for (let i = 0; i < 150; i++) {
    const x = next() * W;
    const y = next() * H;
    // Keep the middle of the card clear for the words.
    const edge = Math.min(x, W - x, y, H - y);
    const size = 14 + next() * 20;
    const phase = next() * Math.PI * 2;
    if (edge > 230) continue;
    ctx.save();
    ctx.translate(x + Math.sin(t * 0.9 + phase) * 8, y + Math.cos(t * 0.7 + phase) * 10);
    ctx.rotate(phase + t * 0.5);
    ctx.fillStyle = colors[i % colors.length] ?? color;
    if (i % 3 === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, size / 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else ctx.fillRect(-size / 2, -size / 5, size, size / 2.5);
    ctx.restore();
  }
  return { background, text: INK, accent: legibleOn(color, background) };
}

function balloons(ctx: Ctx, color: string, t: number): Palette {
  const background = mix(color, PAPER, 0.88);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  const colors = [color, PARTY[0], PARTY[2], mix(color, "#ffffff", 0.45), PARTY[4]];
  const spots = [
    [110, 250, 78],
    [250, 140, 60],
    [70, 520, 56],
    [W - 120, 230, 82],
    [W - 260, 130, 58],
    [W - 70, 510, 54],
    [150, H - 250, 62],
    [W - 160, H - 270, 66],
  ] as const;
  spots.forEach(([x, baseY, radius], i) => {
    const y = baseY + Math.sin(t * 0.8 + i * 1.7) * 12;
    const sway = Math.sin(t * 0.6 + i) * 10;
    ctx.strokeStyle = mix(INK, background, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + radius * 1.2);
    ctx.quadraticCurveTo(x + 18 + sway, y + radius * 2, x - 6, y + radius * 3);
    ctx.stroke();
    ctx.fillStyle = colors[i % colors.length] ?? color;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.beginPath();
    ctx.ellipse(x - radius * 0.35, y - radius * 0.45, radius * 0.16, radius * 0.3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  });
  return { background, text: INK, accent: legibleOn(color, background) };
}

function sunrise(ctx: Ctx, color: string, t: number): Palette {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, mix(color, PAPER, 0.55));
  sky.addColorStop(0.55, mix(color, PAPER, 0.88));
  sky.addColorStop(1, PAPER);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H + 120);
  ctx.rotate(Math.sin(t * 0.25) * 0.05);
  for (let i = 0; i < 18; i++) {
    ctx.rotate(Math.PI / 18);
    ctx.fillStyle = i % 2 === 0 ? "rgba(255, 255, 255, 0.34)" : "rgba(255, 255, 255, 0.12)";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-H * 1.3, -60);
    ctx.lineTo(-H * 1.3, 60);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const sun = ctx.createRadialGradient(W / 2, H + 60, 40, W / 2, H + 60, 330 + Math.sin(t) * 10);
  sun.addColorStop(0, "#ffe9a8");
  sun.addColorStop(1, "rgba(255, 233, 168, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, H - 400, W, 400);
  return {
    background: mix(color, PAPER, 0.8),
    text: INK,
    accent: legibleOn(mix(color, INK, 0.25), mix(color, PAPER, 0.55)),
  };
}

function night(ctx: Ctx, color: string, t: number): Palette {
  const background = "#14111b";
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, background);
  sky.addColorStop(1, mix(color, background, 0.72));
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  const next = scatter(29);
  for (let i = 0; i < 120; i++) {
    const x = next() * W;
    const y = next() * H;
    const radius = 1 + next() * 3;
    const phase = next() * Math.PI * 2;
    // Each star fades in and out on its own beat.
    ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + phase));
    ctx.fillStyle = i % 9 === 0 ? mix(color, "#ffffff", 0.6) : "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.arc(W - 170, 180, 70, 0, Math.PI * 2);
  ctx.fill();
  // The bite out of the moon is painted in the sky's colour at that height.
  ctx.fillStyle = mix(background, mix(color, background, 0.72), 160 / H);
  ctx.beginPath();
  ctx.arc(W - 140, 160, 62, 0, Math.PI * 2);
  ctx.fill();
  return { background, text: "#ffffff", accent: mix(color, "#ffffff", 0.55) };
}

function botanical(ctx: Ctx, color: string, t: number): Palette {
  const background = mix(color, PAPER, 0.93);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, W, H);
  const leaf = mix(color, "#2f6b4f", 0.6);
  const sprig = (x: number, y: number, angle: number, index: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.sin(t * 0.7 + index) * 0.035);
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(120, -40, 330, -10);
    ctx.stroke();
    for (let i = 0; i < 7; i++) {
      const along = 40 + i * 42;
      const side = i % 2 === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(along, -12 - Math.sin(along / 110) * 14);
      ctx.rotate(side * 0.9);
      ctx.fillStyle = i % 3 === 0 ? mix(leaf, PAPER, 0.35) : leaf;
      ctx.beginPath();
      ctx.ellipse(34, 0, 36, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = color;
    for (const [bx, by] of [
      [340, -12],
      [300, -48],
      [255, 16],
    ] as const) {
      ctx.beginPath();
      ctx.arc(bx, by, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  sprig(40, 150, 0.35, 0);
  sprig(W - 40, 150, Math.PI - 0.35, 1);
  sprig(60, H - 110, -0.45, 2);
  sprig(W - 60, H - 110, Math.PI + 0.45, 3);
  ctx.strokeStyle = mix(color, PAPER, 0.5);
  ctx.lineWidth = 3;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  return { background, text: INK, accent: legibleOn(mix(color, INK, 0.2), background) };
}

function stripes(ctx: Ctx, color: string, t: number): Palette {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.translate(((t * 14) % 120) - 120, 0);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = mix(color, "#ffffff", 0.22);
  for (let x = -H * 2; x < W * 2; x += 120) ctx.fillRect(x, -H, 60, H * 4);
  ctx.restore();
  ctx.fillStyle = PAPER;
  ctx.fillRect(70, 70, W - 140, H - 140);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(92, 92, W - 184, H - 184);
  return { background: PAPER, text: INK, accent: legibleOn(color, PAPER) };
}

const BACKDROPS = { confetti, balloons, sunrise, night, botanical, stripes };

function portrait(ctx: Ctx, spec: CardSpec, palette: Palette, centerY: number, radius: number) {
  if (!spec.portrait) return;
  const x = W / 2;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(x, centerY, radius + 10, 0, Math.PI * 2);
  ctx.fill();
  if (spec.portrait.kind === "photo") {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, centerY, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(spec.portrait.image, x - radius, centerY - radius, radius * 2, radius * 2);
    ctx.restore();
    return;
  }
  const fill = mix(spec.color, "#ffffff", 0.78);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, centerY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = readableOn(fill);
  ctx.font = `600 ${radius * 0.8}px ${FONT_STACKS.serif}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(spec.portrait.text, x, centerY + radius * 0.04);
}

/**
 * Draws one frame of the card on a 1080 x 1350 canvas. `t` is the time in seconds and only moves the
 * decoration; the saved PNG and the reduced-motion preview are the frame at t = 0. The same function
 * draws the preview and the export, so the file matches what was on screen.
 */
export function drawCard(ctx: Ctx, spec: CardSpec, t: number) {
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const palette = BACKDROPS[spec.design](ctx, spec.color, t);

  const top = spec.portrait ? 430 : 250;
  portrait(ctx, spec, palette, 245, 125);

  const family = FONT_STACKS[spec.font];
  const scale = FONT_SCALE[spec.font];
  const measureAt = (weight: number) => (size: number) => {
    ctx.font = `${weight} ${size}px ${family}`;
    return (text: string) => ctx.measureText(text).width;
  };
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const GAP = 34;
  const bottom = H - 170;
  const headline = fitText(
    measureAt(700),
    spec.headline,
    { width: 800, height: 210 },
    {
      maxSize: Math.round(96 * scale),
      minSize: 44,
      lineHeight: 1.08,
    },
  );
  const headlineHeight = headline.lines.length * headline.lineHeight;
  const body = fitText(
    measureAt(400),
    spec.greeting,
    { width: 760, height: bottom - top - headlineHeight - GAP },
    {
      maxSize: Math.round(50 * scale),
      minSize: 24,
      lineHeight: 1.42,
    },
  );
  // A short message sits a little above the middle of the free space instead of clinging to the top.
  const spare = bottom - top - headlineHeight - GAP - body.lines.length * body.lineHeight;
  let y = top + Math.max(0, spare) * 0.4 + headline.size * 0.85;

  ctx.font = `700 ${headline.size}px ${family}`;
  ctx.fillStyle = palette.accent;
  for (const line of headline.lines) {
    ctx.fillText(line, W / 2, y);
    y += headline.lineHeight;
  }

  ctx.font = `400 ${body.size}px ${family}`;
  ctx.fillStyle = palette.text;
  y += GAP - headline.lineHeight + headline.size * 0.3 + body.size;
  for (const line of body.lines) {
    ctx.fillText(line, W / 2, y);
    y += body.lineHeight;
  }
  ctx.restore();
}
