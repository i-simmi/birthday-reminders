import { type ReactNode, useEffect, useRef } from "react";
import { Icon, type IconName } from "../components/Icon.tsx";
import { usePersonEditor } from "./editor.tsx";
import { Link, type Route, useRoute } from "./router.tsx";

const NAV: readonly { href: string; label: string; icon: IconName; views: readonly Route["view"][] }[] = [
  { href: "/", label: "Today", icon: "cake", views: ["today"] },
  { href: "/upcoming", label: "Upcoming", icon: "clock", views: ["upcoming"] },
  { href: "/calendar", label: "Calendar", icon: "calendar", views: ["calendar"] },
  { href: "/people", label: "People", icon: "people", views: ["people", "person"] },
  { href: "/settings", label: "Settings", icon: "settings", views: ["settings"] },
];

/** The frame around every view: brand, navigation (a side rail on wide screens, a bottom bar on phones) and the add button. */
export function Shell({ title, children }: { title: string; children: ReactNode }) {
  const route = useRoute();
  const editor = usePersonEditor();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    document.title = `${title} · Birthday Reminders`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    // After a navigation, focus moves to the new page's heading so a screen reader announces it
    // and the next Tab starts from the top of the new content.
    mainRef.current?.querySelector<HTMLElement>("h1")?.focus();
  }, [title]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="shell__bar">
        <Link href="/" className="brand">
          <span className="brand__mark">
            <Icon name="cake" size={22} />
          </span>
          <span className="brand__name">Birthday Reminders</span>
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nav__link"
              aria-current={item.views.includes(route.view) ? "page" : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="btn btn--primary shell__add"
          onClick={() => {
            editor.open();
          }}
        >
          <Icon name="plus" /> <span>Add person</span>
        </button>
      </header>
      <main id="main" ref={mainRef} className="shell__main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}
