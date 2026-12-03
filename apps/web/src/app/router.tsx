import { type AnchorHTMLAttributes, type MouseEvent, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export const PERSON_TABS = ["greeting", "gifts", "card"] as const;
export type PersonTab = (typeof PERSON_TABS)[number];

export type Route =
  | { view: "today" | "upcoming" | "calendar" | "people" | "settings" | "not-found" }
  | { view: "person"; id: string; tab: PersonTab };

export function parseRoute(pathname: string): Route {
  const parts = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const [first, id, tab] = parts;
  if (first === undefined) return { view: "today" };
  if (
    parts.length === 1 &&
    (first === "upcoming" || first === "calendar" || first === "people" || first === "settings")
  ) {
    return { view: first };
  }
  if (first === "people" && id !== undefined && parts.length <= 3) {
    const chosen = PERSON_TABS.find((name) => name === tab);
    if (tab === undefined || chosen) return { view: "person", id, tab: chosen ?? "greeting" };
  }
  return { view: "not-found" };
}

export const personPath = (id: string, tab: PersonTab = "greeting") =>
  `/people/${encodeURIComponent(id)}${tab === "greeting" ? "" : `/${tab}`}`;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

/**
 * Goes to another page of the app without a document load. Where the browser has the View
 * Transitions API the old and new page cross-fade; flushSync makes React finish rendering inside
 * the transition callback, which is what the API needs to take its "after" snapshot.
 * https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
 */
export function navigate(path: string, options: { replace?: boolean } = {}) {
  if (path === window.location.pathname) return;
  const update = () => {
    if (options.replace) window.history.replaceState(null, "", path);
    else window.history.pushState(null, "", path);
    flushSync(() => {
      for (const listener of listeners) listener();
    });
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("startViewTransition" in document && !reducedMotion) document.startViewTransition(update);
  else update();
}

export function useRoute(): Route {
  const pathname = useSyncExternalStore(subscribe, () => window.location.pathname);
  return parseRoute(pathname);
}

/** An ordinary link that the router handles. Modified clicks (new tab, download) are left to the browser. */
export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    navigate(href);
  };
  return <a href={href} onClick={handleClick} {...rest} />;
}
