import { describe, expect, it } from "vitest";
import { activeNavItem } from "./navigation";

describe("navigation", () => {
  it("keeps the parent destination active on nested study routes", () => {
    expect(activeNavItem("/learn/subject/igcse-maths").label).toBe("Foundations");
    expect(activeNavItem("/learn/m-algebra").label).toBe("Foundations");
    expect(activeNavItem("/quiz/subject/igcse-physics").label).toBe("Foundations");
    expect(activeNavItem("/course/mit-ocw-6-006").label).toBe("Discover");
    expect(activeNavItem("/discover").label).toBe("Discover");
    expect(activeNavItem("/").label).toBe("Home");
    expect(activeNavItem("/settings").label).toBe("Settings");
  });
});