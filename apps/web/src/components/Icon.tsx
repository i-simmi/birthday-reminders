const PATHS = {
  cake: "M4 20h16M5 20v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M5 16c1.200 1 2.300 1 3.500 0s2.300-1 3.500 0 2.300 1 3.500 0 2.300-1 3.500 0M12 12V8M12 5.200c.8-.9.8-1.600 0-2.400-.8.8-.8 1.500 0 2.400Z",
  calendar: "M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4 10h16M8 3v4M16 3v4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
  people:
    "M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c.6-3.400 3.200-5.500 6.500-5.500s5.900 2.100 6.500 5.500M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.800c1.900.7 3.200 2.500 3.500 5.200",
  settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  plus: "M12 5v14M5 12h14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-3.800-3.800",
  edit: "M4 20h4L19 9l-4-4L4 16ZM13.500 6.500l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  refresh:
    "M4 12a8 8 0 0 1 13.700-5.600L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.700 5.600L4 15.500M4 20v-4.500h4.500",
  close: "M6 6l12 12M18 6 6 18",
  bell: "M6 16v-5a6 6 0 1 1 12 0v5l1.500 2h-15ZM10 20a2 2 0 0 0 4 0",
  download: "M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14",
  upload: "M12 16V5M7.500 9 12 4.500 16.500 9M5 20h14",
  sparkles:
    "M10 3l1.800 4.700 4.700 1.800-4.700 1.800L10 16l-1.800-4.700-4.700-1.800 4.700-1.800ZM18 14l.9 2.100 2.100.9-2.100.9L18 20l-.9-2.100-2.100-.9 2.100-.9Z",
  gift: "M4 11h16v9H4ZM3 7h18v4H3ZM12 7v13M12 7c-1.500-3.500-5.500-3.500-5-1 .3 1 2 1 5 1ZM12 7c1.500-3.500 5.500-3.500 5-1-.3 1-2 1-5 1Z",
  image: "M4 5h16v14H4ZM4 15l4.500-4.500 4 4 2.500-2.500 5 5M15.500 9.500h.01",
  copy: "M9 9h10v11H9ZM5 15V4h10",
  share: "M12 15V4M8 7.500l4-4 4 4M6 11H5v9h14v-9h-1",
  play: "M7 5v14l12-7Z",
  pause: "M8 5v14M16 5v14",
  stop: "M6 6h12v12H6Z",
  "chevron-left": "M14.500 6l-6 6 6 6",
  "chevron-right": "M9.500 6l6 6-6 6",
  check: "M5 12.500l4.500 4.500L19 7.500",
  mail: "M4 6h16v12H4ZM4 7l8 6 8-6",
  chat: "M5 5h14v11h-9l-5 4Z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01",
  speaker: "M4 10v4h3l5 4V6l-5 4ZM16 9a4 4 0 0 1 0 6M18.500 6.500a7.500 7.500 0 0 1 0 11",
} as const;

export type IconName = keyof typeof PATHS;

/** A line icon. Decorative by default: the control it sits in carries the accessible name. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
