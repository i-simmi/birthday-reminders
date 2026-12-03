import type { ReactNode } from "react";

type Art = "balloons" | "calendar" | "search";

// Small drawings in the accent colour, so an empty page still looks like part of the app.
const ART: Record<Art, ReactNode> = {
  balloons: (
    <>
      <ellipse cx="44" cy="40" rx="20" ry="25" className="art-fill" />
      <ellipse cx="80" cy="34" rx="18" ry="23" className="art-soft" />
      <path d="M44 65c-3 12 6 18 2 34M80 57c4 14-8 20-3 42" className="art-line" />
      <path d="M40 65h8l-4 5ZM76 57h8l-4 5Z" className="art-fill" />
      <path d="M100 78l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" className="art-fill" />
    </>
  ),
  calendar: (
    <>
      <rect x="22" y="26" width="76" height="68" rx="10" className="art-soft" />
      <path d="M22 44h76" className="art-line" />
      <path d="M42 18v16M78 18v16" className="art-line" />
      <circle cx="60" cy="68" r="12" className="art-fill" />
      <path d="M54.500 68l4 4 7-8" className="art-on" />
    </>
  ),
  search: (
    <>
      <circle cx="54" cy="54" r="26" className="art-soft" />
      <path d="M73 73l22 22" className="art-line art-line--thick" />
      <path d="M44 54h20M54 44v20" className="art-line" transform="rotate(45 54 54)" />
    </>
  ),
};

/** What a view shows when it has nothing to list: a drawing, a sentence, and the next thing to do. */
export function EmptyState({
  art,
  title,
  children,
  actions,
}: {
  art: Art;
  title: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="empty">
      <svg className="empty__art" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">
        {ART[art]}
      </svg>
      <h2>{title}</h2>
      <p>{children}</p>
      {actions && <div className="empty__actions">{actions}</div>}
    </div>
  );
}
