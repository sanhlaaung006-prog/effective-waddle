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
  { to: "/revision", label: "Revision", icon: "clock" },
  { to: "/quiz", label: "Quiz", icon: "quiz" },
  { to: "/cards", label: "Flashcards", shortLabel: "Cards", icon: "cards" },
  { to: "/exam", label: "Mock Exam", shortLabel: "Exam", icon: "file" },
  { to: "/tutor", label: "AI Tutor", shortLabel: "Tutor", icon: "tutor" },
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