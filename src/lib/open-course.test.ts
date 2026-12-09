import { describe, expect, it } from "vitest";
import {
  READINESS,
  cleanDescription,
  courseMatchesStage,
  normaliseSubject,
  parseCatalogPayload,
  readinessFor,
  stableCourseId,
  uniqueCourses,
  type OpenCourse,
} from "./open-course";

function course(overrides: Partial<OpenCourse> = {}): OpenCourse {
  return {
    id: "mit-test",
    title: "Introduction to Python",
    provider: "MIT OpenCourseWare",
    providerId: "mit",
    providerShort: "MIT",
    subject: "Computer Science",
    topics: ["Python"],
    description: "An introduction for learners with no prior programming experience.",
    url: "https://ocw.mit.edu/courses/6-0001/",
    readiness: "high",
    readinessLabel: READINESS.high.label,
    readinessReason: "Introductory university course.",
    sourceName: "MIT Learn API",
    sourceUrl: "https://api.learn.mit.edu/api/v1/learning_resources/",
    sourceKind: "api",
    free: true,
    lastSeenAt: "2026-12-09T00:00:00.000Z",
    ...overrides,
  };
}

describe("open course metadata", () => {
  it("normalises live university subjects into useful learner subjects", () => {
    expect(normaliseSubject("Department of Electrical Engineering and Computer Science")).toBe("Computer Science");
    expect(normaliseSubject("Introductory Calculus", "Functions and derivatives")).toBe("Mathematics");
    expect(normaliseSubject("Ancient Greek tragedy", "Close reading")).toBe("Humanities");
    expect(normaliseSubject("Economics", "Financial markets and risk")).toBe("Social Science");
  });

  it("cleans markup and keeps descriptions readable", () => {
    expect(cleanDescription("  Learn&nbsp; Python &amp; data.   ")).toBe("Learn Python & data.");
    const long = cleanDescription(`Start here ${"word ".repeat(100)}`, 60);
    expect(long.length).toBeLessThanOrEqual(61);
    expect(long.endsWith("…")).toBe(true);
  });

  it("creates stable source-attributed ids and removes duplicates", () => {
    const url = "https://oyc.yale.edu/economics/econ-252-11";
    expect(stableCourseId("yale", url)).toBe(stableCourseId("yale", url));
    expect(uniqueCourses([course({ id: "one", url }), course({ id: "two", url: `${url}/` })])).toHaveLength(1);
  });

  it("uses conservative readiness guidance for university material", () => {
    expect(readinessFor("A high-school computer science course")).toBe("high");
    expect(readinessFor("Graduate topics in quantum electrodynamics")).toBe("bridge");
    expect(readinessFor("Any topic", { explicitSchool: true })).toBe("high");
    expect(readinessFor("Any topic", { graduate: true })).toBe("bridge");
  });

  it("matches courses to the learner's starting point", () => {
    const middle = course({ readiness: "middle" });
    const high = course({ readiness: "high" });
    const bridge = course({ readiness: "bridge" });
    expect(courseMatchesStage(middle, "middle")).toBe(true);
    expect(courseMatchesStage(high, "middle")).toBe(true);
    expect(courseMatchesStage(bridge, "middle")).toBe(false);
    expect(courseMatchesStage(high, "high")).toBe(true);
    expect(courseMatchesStage(bridge, "high")).toBe(true);
    expect(courseMatchesStage(bridge, "returning")).toBe(true);
  });

  it("drops malformed or non-https entries when validating a sync response", () => {
    const parsed = parseCatalogPayload({
      courses: [
        course(),
        { ...course(), id: "bad-url", url: "http://example.com" },
        { ...course(), id: "bad-provider", providerId: "unknown" },
      ],
      sources: [{ id: "mit", name: "MIT", url: "https://ocw.mit.edu", kind: "api", status: "live", courseCount: 1, fetchedAt: "2026-12-09T00:00:00.000Z" }],
      fetchedAt: "2026-12-09T00:00:00.000Z",
      live: true,
      cached: false,
    });
    expect(parsed?.courses.map((item) => item.id)).toEqual(["mit-test"]);
    expect(parsed?.sources).toHaveLength(1);
    expect(parseCatalogPayload({ courses: [], sources: [], fetchedAt: "bad", live: true, cached: false })?.live).toBe(true);
    expect(parseCatalogPayload(null)).toBeNull();
  });
});