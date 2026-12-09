import type { IconName } from "../ui/Icon";

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: IconName;
  end?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/learn", label: "Learn", icon: "book" },
  { to: "/quiz", label: "Quiz", icon: "quiz" },
  { to: "/exam", label: "Mock Exam", shortLabel: "Exam", icon: "file" },
  { to: "/tutor", label: "AI Tutor", shortLabel: "Tutor", icon: "tutor" },
  { to: "/generator", label: "Content Lab", shortLabel: "Lab", icon: "shuffle" },
  { to: "/library", label: "Library", icon: "library" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { to: "/mistakes", label: "Mistake notebook", icon: "x" },
  { to: "/analytics", label: "Learning analytics", icon: "chart" },
  { to: "/characters", label: "Study companions", icon: "users" },
];

const ALL_NAV_ITEMS = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS];

export function activeNavItem(pathname: string): NavItem {
  return (
    ALL_NAV_ITEMS.find((item) =>
      item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
    ) ?? NAV_ITEMS[0]
  );
}
export interface NavGroup {
  label: string;
  items: NavItem[];
}

const itemAt = (to: string): NavItem => {
  const item = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS].find((candidate) => candidate.to === to);
  if (!item) throw new Error(`Unknown navigation destination: ${to}`);
  return item;
};

/** Desktop information architecture: grouped by the learner's current intent. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Study",
    items: ["/", "/learn"].map(itemAt),
  },
  {
    label: "Practice",
    items: ["/quiz", "/exam", "/mistakes", "/analytics"].map(itemAt),
  },
  {
    label: "Workspace",
    items: ["/tutor", "/generator", "/library", "/characters"].map(itemAt),
  },
];

export const SETTINGS_NAV_ITEM = itemAt("/settings");

/** Primary mobile destinations; the orbital control exposes the complete map. */
export const MOBILE_NAV_ITEMS = ["/", "/learn", "/quiz", "/tutor"].map(itemAt);
