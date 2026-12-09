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
  { to: "/discover", label: "Discover", icon: "globe" },
  { to: "/read", label: "MIT Reader", shortLabel: "Read", icon: "book" },
  { to: "/my-path", label: "My path", shortLabel: "Path", icon: "bookmark" },
  { to: "/learn", label: "Reading", icon: "library" },
  { to: "/tutor", label: "Ask Caveman", shortLabel: "Caveman", icon: "tutor" },
  { to: "/library", label: "Library", icon: "library" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export const SECONDARY_NAV_ITEMS: NavItem[] = [
  { to: "/sources", label: "Live sources", icon: "globe" },
];

const ALL_NAV_ITEMS = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS];

export function activeNavItem(pathname: string): NavItem {
  if (pathname.startsWith("/course/") || pathname.startsWith("/quiz/")) {
    return ALL_NAV_ITEMS.find((item) => item.to === (pathname.startsWith("/course/") ? "/discover" : "/learn"))!;
  }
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
  const item = ALL_NAV_ITEMS.find((candidate) => candidate.to === to);
  if (!item) throw new Error(`Unknown navigation destination: ${to}`);
  return item;
};

/** Desktop information architecture follows find → prepare → learn. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Explore",
    items: ["/", "/discover", "/read", "/my-path"].map(itemAt),
  },
  {
    label: "Read & understand",
    items: ["/learn", "/tutor", "/library"].map(itemAt),
  },
  {
    label: "Open data",
    items: ["/sources"].map(itemAt),
  },
];

export const SETTINGS_NAV_ITEM = itemAt("/settings");

/** Primary mobile destinations; the orbital control exposes the complete map. */
export const MOBILE_NAV_ITEMS = ["/", "/read", "/my-path", "/tutor"].map(itemAt);