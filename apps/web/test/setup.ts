import "fake-indexeddb/auto";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { media } from "./media.ts";

// jsdom has no layout, so it lacks matchMedia, and its <dialog> has no modal behaviour.
window.matchMedia = (query: string) =>
  ({
    get matches() {
      if (query.includes("prefers-reduced-motion")) return media.reducedMotion;
      return query.includes("prefers-color-scheme: dark") && media.dark;
    },
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }) as unknown as MediaQueryList;

HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
  this.removeAttribute("open");
};

afterEach(() => {
  cleanup();
  media.reducedMotion = false;
  media.dark = false;
  window.history.replaceState(null, "", "/");
});

// jsdom has no canvas. Returning null (what a browser does when a context is unavailable) keeps
// the drawing code on its "nothing to draw on" path without jsdom's not-implemented warning.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;

// jsdom has no font loading API; the card maker waits on it before its first drawing.
Object.defineProperty(document, "fonts", { value: { load: () => Promise.resolve([]) }, configurable: true });
