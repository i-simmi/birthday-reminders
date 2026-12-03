export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radians, and radians per second. */
  angle: number;
  spin: number;
  size: number;
  color: string;
  shape: "strip" | "dot";
  /** Seconds left; the piece fades over its last half second. */
  life: number;
}

const GRAVITY = 900;
const DRAG = 0.985;

/**
 * A burst of paper from two cannons at the bottom corners, aimed at the middle of the screen.
 * `random` is injected so a test can make the burst repeatable.
 */
export function createBurst(
  count: number,
  width: number,
  height: number,
  colors: readonly string[],
  random: () => number = Math.random,
): Particle[] {
  return Array.from({ length: count }, (_, index) => {
    const fromLeft = index % 2 === 0;
    // 50 to 80 degrees above the horizon, mirrored for the right-hand cannon.
    const elevation = ((50 + random() * 30) * Math.PI) / 180;
    const speed = Math.sqrt(height) * (28 + random() * 22);
    return {
      x: fromLeft ? 0 : width,
      y: height,
      vx: Math.cos(elevation) * speed * (fromLeft ? 1 : -1) * (0.4 + random() * 0.6),
      vy: -Math.sin(elevation) * speed,
      angle: random() * Math.PI * 2,
      spin: (random() - 0.5) * 12,
      size: 6 + random() * 8,
      color: colors[index % colors.length] ?? "#c2255c",
      shape: random() < 0.7 ? "strip" : "dot",
      life: 2.4 + random() * 1.6,
    };
  });
}

/** Moves every piece forward by `dt` seconds and drops the ones that have expired or left the bottom. */
export function stepParticles(particles: readonly Particle[], dt: number, height: number): Particle[] {
  const next: Particle[] = [];
  for (const p of particles) {
    const life = p.life - dt;
    const y = p.y + p.vy * dt;
    if (life <= 0 || (y > height + 40 && p.vy > 0)) continue;
    next.push({
      ...p,
      x: p.x + p.vx * dt,
      y,
      vx: p.vx * DRAG,
      vy: p.vy * DRAG + GRAVITY * dt,
      angle: p.angle + p.spin * dt,
      life,
    });
  }
  return next;
}

export function drawParticles(context: CanvasRenderingContext2D, particles: readonly Particle[]) {
  for (const p of particles) {
    context.save();
    context.globalAlpha = Math.min(1, p.life * 2);
    context.translate(p.x, p.y);
    context.rotate(p.angle);
    context.fillStyle = p.color;
    if (p.shape === "dot") {
      context.beginPath();
      context.arc(0, 0, p.size / 2, 0, Math.PI * 2);
      context.fill();
    } else {
      // The strip narrows with its rotation, which reads as paper tumbling.
      context.fillRect(-p.size / 2, (-p.size / 4) * Math.cos(p.angle * 2), p.size, p.size / 2.2);
    }
    context.restore();
  }
}
