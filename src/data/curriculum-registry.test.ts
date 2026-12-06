import { describe, expect, it } from "vitest";
import {
  CURRICULUM_PACKAGES,
  LEARNING_OBJECTIVES,
  QUESTION_BANK,
  findQuestion,
  validateQuestionBank,
} from "./curriculum-registry";

describe("versioned curriculum and question registry", () => {
  it("validates every question and stable identifier", () => {
    expect(validateQuestionBank()).toEqual([]);
    expect(new Set(QUESTION_BANK.map((question) => question.id)).size).toBe(QUESTION_BANK.length);
    expect(new Set(LEARNING_OBJECTIVES.map((objective) => objective.id)).size).toBe(LEARNING_OBJECTIVES.length);
  });

  it("supports all structured assessment formats", () => {
    const types = new Set(QUESTION_BANK.map((question) => question.type));
    [
      "multiple-choice",
      "multiple-select",
      "true-false",
      "numeric",
      "short-text",
      "matching",
      "ordering",
    ].forEach((type) => expect(types.has(type as typeof QUESTION_BANK[number]["type"])).toBe(true));
  });

  it("versions packages and marks unverified syllabus data honestly", () => {
    expect(CURRICULUM_PACKAGES.length).toBeGreaterThan(0);
    for (const curriculumPackage of CURRICULUM_PACKAGES) {
      expect(curriculumPackage.schemaVersion).toBe(1);
      expect(curriculumPackage.id).toContain("-v1");
      expect(curriculumPackage.authoringDecision.length).toBeGreaterThan(20);
      if (curriculumPackage.contentReviewStatus !== "verified") {
        expect(curriculumPackage.sourceReferences).toHaveLength(0);
      }
    }
    expect(findQuestion("cs-data-q-matching-1")?.type).toBe("matching");
  });
});
