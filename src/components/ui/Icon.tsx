import type { ReactNode } from "react";

export type IconName =
  | "home"
  | "book"
  | "quiz"
  | "cards"
  | "tutor"
  | "library"
  | "settings"
  | "arrow-right"
  | "arrow-left"
  | "arrow-up"
  | "check"
  | "file"
  | "search"
  | "shuffle"
  | "send"
  | "trash"
  | "plus"
  | "play"
  | "math"
  | "physics"
  | "chemistry"
  | "science"
  | "language"
  | "clock"
  | "sun"
  | "moon"
  | "globe"
  | "shield"
  | "x"
  | "chevron-right"
  | "trophy"
  | "lock"
  | "chart"
  | "bookmark"
  | "download"
  | "users"
  | "cs";

const paths: Record<IconName, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5M9 21v-7h6v7" /></>,
  book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14Z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>,
  quiz: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h5M8 16h3" /></>,
  cards: <><rect x="7" y="7" width="13" height="14" rx="2" /><path d="M17 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2" /></>,
  tutor: <><path d="M12 3a7 7 0 0 0-4.8 12c.8.8 1.3 1.6 1.3 2.5V19h7v-1.5c0-.9.5-1.7 1.3-2.5A7 7 0 0 0 12 3Z" /><path d="M9 22h6M9 10h.01M15 10h.01M9.5 13.5c.8.7 1.6 1 2.5 1s1.7-.3 2.5-1" /></>,
  library: <><path d="M4 3h4v18H4zM10 3h4v18h-4zM16 4l4-1 3 17-4 1z" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.6-1H3v-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6V3h4v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.15.38.37.72.69 1 .3.26.7.4 1.1.4H21v4h-.09a1.7 1.7 0 0 0-1.51 1Z" /></>,
  "arrow-right": <path d="M5 12h14m-6-6 6 6-6 6" />,
  "arrow-left": <path d="m19 12-14 0m6-6-6 6 6 6" />,
  "arrow-up": <path d="M12 19V5m-6 6 6-6 6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  shuffle: <><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></>,
  send: <path d="m22 2-7 20-4-9-9-4Z M22 2 11 13" />,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v5M14 11v5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  play: <path d="m8 5 11 7-11 7Z" />,
  math: <><path d="M18 4H6l6 8-6 8h12M4 8h6M4 16h6" /></>,
  physics: <><circle cx="12" cy="12" r="1.5" /><ellipse cx="12" cy="12" rx="10" ry="4" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" /></>,
  chemistry: <><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3" /><path d="M7.5 15h9" /></>,
  science: <><path d="M9 3h6M10 3v5l-6 11a2 2 0 0 0 1.8 3h12.4a2 2 0 0 0 1.8-3L14 8V3" /><path d="M8 16h8M12 8v2" /></>,
  language: <><path d="M4 5h7a3 3 0 0 1 3 3v12a3 3 0 0 0-3-3H4Z" /><path d="M20 5h-4a3 3 0 0 0-3 3v12a3 3 0 0 1 3-3h4Z" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.66 6.34l1.41-1.41" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  "chevron-right": <path d="m9 18 6-6-6-6" />,
  trophy: <><path d="M8 4h8v4a4 4 0 0 1-8 0Z" /><path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4M12 12v5M8 21h8M9 17h6v4" /></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  bookmark: <path d="M6 3h12v18l-6-4-6 4Z" />,
  download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 21h14a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 4.5a3 3 0 0 1 0 5.8M18 14a5 5 0 0 1 3 4.6V20" /></>,
  cs: <><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4M7 9l2 2-2 2M12 13h5" /></>,
};

export function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const subjectIcons: Record<string, IconName> = {
  math: "math",
  physics: "physics",
  chemistry: "chemistry",
  science: "science",
  language: "language",
  cs: "cs",
};

export function SubjectIcon({ name, size = 20 }: { name: string; size?: number }) {
  return <Icon name={subjectIcons[name] ?? "book"} size={size} />;
}