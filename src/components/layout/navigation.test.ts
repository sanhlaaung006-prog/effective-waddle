import { describe, expect, it } from "vitest";
import { activeNavItem } from "./navigation";

describe("navigation", () => {
  it("keeps the parent destination active on nested study routes", () => {
    expect(activeNavItem("/learn/subject/igcse-maths").label).toBe("Learn");
    expect(activeNavItem("/learn/m-algebra").label).toBe("Learn");
    expect(activeNavItem("/quiz/subject/igcse-physics").label).toBe("Quiz");
    expect(activeNavItem("/").label).toBe("Home");
    expect(activeNavItem("/settings").label).toBe("Settings");
  });
});