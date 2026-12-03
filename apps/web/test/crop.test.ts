import { describe, expect, it } from "vitest";
import { cropSquare, dragCrop } from "../src/people/crop.ts";

describe("photo crop", () => {
  it.each([
    {
      name: "a landscape photo, centred",
      w: 800,
      h: 600,
      crop: { zoom: 1, panX: 0, panY: 0 },
      square: { x: 100, y: 0, size: 600 },
    },
    {
      name: "a portrait photo, centred",
      w: 600,
      h: 900,
      crop: { zoom: 1, panX: 0, panY: 0 },
      square: { x: 0, y: 150, size: 600 },
    },
    {
      name: "panned fully left",
      w: 800,
      h: 600,
      crop: { zoom: 1, panX: -1, panY: 0 },
      square: { x: 0, y: 0, size: 600 },
    },
    {
      name: "panned fully right",
      w: 800,
      h: 600,
      crop: { zoom: 1, panX: 1, panY: 0 },
      square: { x: 200, y: 0, size: 600 },
    },
    {
      name: "zoomed in twice, centred",
      w: 800,
      h: 600,
      crop: { zoom: 2, panX: 0, panY: 0 },
      square: { x: 250, y: 150, size: 300 },
    },
    {
      name: "zoomed and in the bottom right corner",
      w: 800,
      h: 600,
      crop: { zoom: 2, panX: 1, panY: 1 },
      square: { x: 500, y: 300, size: 300 },
    },
    {
      name: "values outside the range",
      w: 800,
      h: 600,
      crop: { zoom: 9, panX: 5, panY: -5 },
      square: { x: 600, y: 0, size: 200 },
    },
  ])("selects the right square for $name", ({ w, h, crop, square }) => {
    expect(cropSquare(w, h, crop)).toEqual(square);
  });

  it("never selects pixels outside the image", () => {
    for (const zoom of [1, 1.7, 3]) {
      for (const panX of [-1, -0.3, 0.6, 1]) {
        for (const panY of [-1, 0, 1]) {
          const { x, y, size } = cropSquare(1000, 640, { zoom, panX, panY });
          expect(x).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + size).toBeLessThanOrEqual(1000 + 1e-9);
          expect(y + size).toBeLessThanOrEqual(640 + 1e-9);
        }
      }
    }
  });

  it("follows the pointer: dragging right moves the selection left by the same distance on screen", () => {
    const before = { zoom: 2, panX: 0, panY: 0 };
    const after = dragCrop(before, 800, 600, 22, 0, 220);
    // The preview is 220 px for 300 image px, so 22 px on screen is 30 px of image.
    expect(cropSquare(800, 600, before).x - cropSquare(800, 600, after).x).toBeCloseTo(30, 6);
    expect(after.panY).toBe(0);
  });

  it("stops at the edge of the image and ignores a direction with no room", () => {
    expect(dragCrop({ zoom: 1, panX: 0.9, panY: 0 }, 800, 600, -500, 80, 220)).toEqual({
      zoom: 1,
      panX: 1,
      panY: 0,
    });
  });
});
