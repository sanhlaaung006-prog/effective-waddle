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
  { to: "/cards", label: "Flashcards", shortLabel: "Cards", icon: "cards" },
  { to: "/tutor", label: "AI Tutor", shortLabel: "Tutor", icon: "tutor" },
  { to: "/library", label: "Library", icon: "library" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export function activeNavItem(pathname: string): NavItem {
  return (
    NAV_ITEMS.find((item) =>
      item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
    ) ?? NAV_ITEMS[0]
  );
}