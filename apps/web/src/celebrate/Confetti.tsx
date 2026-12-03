import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../app/motion.ts";
import { type Particle, createBurst, drawParticles, stepParticles } from "./particles.ts";

const COLORS = ["#f2c14e", "#5fd4b0", "#8ab4ff", "#ff8fb1", "#c0a6ff", "#ffa26b"];

/**
 * A confetti burst over the whole window. `burst` is a counter: each new value fires once. The
 * canvas ignores the pointer and is hidden from assistive technology, and with "reduce motion" on
 * nothing is rendered at all; the birthday card's own decoration carries the mood instead.
 */
export function Confetti({ burst }: { burst: number }) {
  const reducedMotion = usePrefersReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || burst === 0) return;

    const ratio = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);

    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
    let particles: Particle[] = createBurst(160, width, height, accent ? [accent, ...COLORS] : COLORS);
    let previous = performance.now();
    let frame = 0;

    const tick = (time: number) => {
      // A background tab can hand back a huge gap; capping it stops the pieces from teleporting.
      const dt = Math.min(0.05, (time - previous) / 1000);
      previous = time;
      particles = stepParticles(particles, dt, height);
      context.clearRect(0, 0, width, height);
      drawParticles(context, particles);
      if (particles.length > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      context.clearRect(0, 0, width, height);
    };
  }, [burst]);

  if (reducedMotion) return null;
  return <canvas ref={canvasRef} className="confetti" aria-hidden="true" />;
}
