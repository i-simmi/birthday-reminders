import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createBurst, stepParticles } from "../src/celebrate/particles.ts";
import { media } from "./media.ts";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const mira = makePerson({
  id: "mira",
  name: "Mira Solanki",
  birthday: { month: 12, day: 4, year: 1996 },
  interests: ["jazz"],
});
const hana = makePerson({ id: "hana", name: "Hana Sato", birthday: { month: 12, day: 4 } });
const tomas = makePerson({ id: "tomas", name: "Tomás Rivera", birthday: { month: 12, day: 6, year: 1985 } });
const far = makePerson({ id: "far", name: "Far Away", birthday: { month: 6, day: 1 } });

describe("Today", () => {
  it("celebrates each birthday today with the age and the milestone", async () => {
    await renderApp("/", { people: [mira, hana, tomas, far] });
    expect(await screen.findByRole("heading", { name: "Mira Solanki turns 30 today" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "It is Hana Sato's birthday today" })).toBeTruthy();
    expect(screen.getByText("Friday, 4 December")).toBeTruthy();
    expect(screen.getAllByText("Milestone")).toHaveLength(1);
    expect(screen.getByText("2 birthdays today: Hana Sato, Mira Solanki.").getAttribute("role")).toBe(
      "status",
    );
  });

  it("links to the greeting, gift and card tools for the person", async () => {
    const { user } = await renderApp("/", { people: [mira] });
    const hero = within(
      (await screen.findByRole("heading", { name: /Mira Solanki turns 30/ })).closest("li")!,
    );
    expect(hero.getByRole("link", { name: "Gift ideas" }).getAttribute("href")).toBe("/people/mira/gifts");
    expect(hero.getByRole("link", { name: "Make a card" }).getAttribute("href")).toBe("/people/mira/card");
    await user.click(hero.getByRole("link", { name: "Write a greeting" }));
    expect(window.location.pathname).toBe("/people/mira");
  });

  it("lists who is coming up, soonest first, and leaves out anyone beyond 30 days", async () => {
    await renderApp("/", { people: [far, tomas, mira] });
    const comingUp = within(await screen.findByRole("region", { name: "Coming up" }));
    expect(comingUp.getAllByRole("listitem")).toHaveLength(1);
    expect(comingUp.getByRole("link", { name: "Tomás Rivera" })).toBeTruthy();
    expect(comingUp.getByText("In 2 days")).toBeTruthy();
    expect(comingUp.getByText("turns 41")).toBeTruthy();
  });

  it("says who is next when nobody has a birthday today", async () => {
    await renderApp("/", { people: [tomas, far] });
    expect(await screen.findByRole("heading", { name: "No birthdays today" })).toBeTruthy();
    expect(screen.getByText("Next up is Tomás Rivera, in 2 days.")).toBeTruthy();
    expect(document.querySelector(".hero")).toBeNull();
  });

  it("celebrates a 29 February birthday on 28 February in a common year", async () => {
    const felix = makePerson({ name: "Felix", birthday: { month: 2, day: 29, year: 1996 } });
    await renderApp("/", { people: [felix], now: new Date(2027, 1, 28, 9, 0) });
    expect(await screen.findByRole("heading", { name: "Felix turns 31 today" })).toBeTruthy();
  });

  it("welcomes a new visitor with a way to start", async () => {
    await renderApp("/");
    expect(await screen.findByRole("button", { name: "Load demo people" })).toBeTruthy();
  });

  it("draws confetti on a birthday, and offers an encore", async () => {
    await renderApp("/", { people: [mira] });
    await screen.findByRole("heading", { name: /turns 30 today/ });
    expect(document.querySelector("canvas.confetti")?.getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("button", { name: "Celebrate again" })).toBeTruthy();
  });

  it("leaves the confetti and the encore out when the system asks for reduced motion", async () => {
    media.reducedMotion = true;
    await renderApp("/", { people: [mira] });
    await screen.findByRole("heading", { name: /turns 30 today/ });
    expect(document.querySelector("canvas.confetti")).toBeNull();
    expect(screen.queryByRole("button", { name: "Celebrate again" })).toBeNull();
    // The still decoration on the card is there either way.
    expect(document.querySelector(".hero__sprinkles")).not.toBeNull();
  });
});

describe("confetti physics", () => {
  // A fixed sequence instead of Math.random, so the burst is the same every run.
  const sequence = () => {
    let seed = 7;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
  };

  it("fires from both bottom corners, upwards and towards the middle", () => {
    const burst = createBurst(40, 1000, 800, ["#fff"], sequence());
    expect(burst).toHaveLength(40);
    for (const [index, piece] of burst.entries()) {
      expect(piece.y).toBe(800);
      expect(piece.vy).toBeLessThan(0);
      expect(piece.x).toBe(index % 2 === 0 ? 0 : 1000);
      expect(Math.sign(piece.vx)).toBe(index % 2 === 0 ? 1 : -1);
    }
  });

  it("rises, falls back under gravity and is gone within a few seconds", () => {
    let pieces = createBurst(60, 1000, 800, ["#fff"], sequence());
    let highest = 800;
    let frames = 0;
    while (pieces.length > 0 && frames < 60 * 10) {
      pieces = stepParticles(pieces, 1 / 60, 800);
      for (const piece of pieces) highest = Math.min(highest, piece.y);
      frames += 1;
    }
    expect(highest).toBeLessThan(400);
    expect(pieces).toHaveLength(0);
    expect(frames).toBeLessThanOrEqual(60 * 4 + 1);
  });
});
