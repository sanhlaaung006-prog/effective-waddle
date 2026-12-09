import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NAV_GROUPS, NAV_ITEMS, SECONDARY_NAV_ITEMS, SETTINGS_NAV_ITEM } from "../components/layout/navigation";

const root = process.cwd();
const styles = ["src/styles.css", "src/learning.css", "src/futuristic.css"]
  .map((file) => readFileSync(resolve(root, file), "utf8"))
  .join("\n");

describe("Prism design system", () => {
  it("keeps decorative gradients out of the application styles", () => {
    expect(styles).not.toMatch(/(?:linear|radial|conic|repeating-linear|repeating-radial)-gradient\(/);
  });

  it("uses flat semantic surfaces in both colour schemes", () => {
    expect(styles).toContain("--gradient-page: var(--bg)");
    expect(styles).toContain("--gradient-card: var(--surface-solid)");
    expect(styles).toContain("html[data-theme=\"light\"]");
  });

  it("leads with a playful multicolor palette rather than the retired green theme", () => {
    expect(styles).toContain("--accent: #ff70a6");
    for (const token of ["--pop-pink", "--pop-purple", "--pop-blue", "--pop-cyan", "--pop-yellow", "--pop-orange"]) {
      expect(styles).toContain(token);
    }
  });

  it("keeps the pressed orb anchored and lifts destinations above the tab bar", () => {
    const orbital = readFileSync(resolve(root, "src/components/layout/OrbitalNav.tsx"), "utf8");
    expect(orbital).toContain("--orbit-lift");
    expect(orbital).toContain("ORBIT_LIFT");
    expect(orbital).not.toContain("setPull");
    expect(orbital).not.toContain("pull.x");
  });

  it("keeps retired Card and Revision surfaces out of navigation and app imports", () => {
    const destinations = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS].map((item) => item.to);
    expect(destinations).not.toContain("/cards");
    expect(destinations).not.toContain("/revision");
    const app = readFileSync(resolve(root, "src/app/App.tsx"), "utf8");
    expect(app).not.toContain("FlashcardsPage");
    expect(app).not.toContain("RevisionPage");
    expect(app).not.toContain('path="/cards"');
    expect(app).not.toContain('path="/revision"');
    expect(styles).not.toMatch(/\.flashcards?-|\.revision-(?:layout|panel|item|side)/);
    // Unknown legacy URLs still fall through the catch-all to a safe destination.
    expect(app).toContain('<Route path="*" element={<Navigate to="/" replace />} />');
  });

  it("groups every primary destination exactly once in the desktop sidebar", () => {
    const grouped = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.to));
    const expected = [...NAV_ITEMS, ...SECONDARY_NAV_ITEMS]
      .map((item) => item.to)
      .filter((to) => to !== SETTINGS_NAV_ITEM.to);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect(grouped.sort()).toEqual(expected.sort());
  });
});
