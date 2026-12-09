import { describe, expect, it } from "vitest";
import type { AssessmentQuestion } from "../../data/curriculum-registry";
import { correctAnswerLabel, evaluateMathExpression, evaluateResponse, responseLabel } from "./evaluator";

const base = {
  id: "test-q",
  qualification: "GED" as const,
  subjectId: "ged-maths",
  topicId: "g-fractions",
  skillId: "g-fractions.fraction-operations",
  difficulty: 2 as const,
  explanation: "Use the worked relationship.",
  hints: ["Start with the definition."],
  estimatedSeconds: 60,
  marks: 2,
  sourceReferences: [],
  verificationStatus: "unverified" as const,
};

describe("safe mathematical evaluation", () => {
  it("evaluates arithmetic, fractions and powers without JavaScript eval", () => {
    expect(evaluateMathExpression("1/2 + 1/4")).toBe(0.75);
    expect(evaluateMathExpression("2^3 + sqrt(16)")).toBe(12);
    expect(evaluateMathExpression("-(3 + 2) * 4")).toBe(-20);
    expect(evaluateMathExpression("15%")).toBe(0.15);
    expect(evaluateMathExpression("1 1/2")).toBe(1.5);
    expect(evaluateMathExpression("8 × 2 − 4")).toBe(12);
  });

  it("rejects executable or unsupported input", () => {
    expect(() => evaluateMathExpression("alert(1)")).toThrow();
    expect(() => evaluateMathExpression("2; process.exit()")).toThrow();
  });
});

describe("deterministic response evaluation", () => {
  it("marks numeric answers with tolerance and units", () => {
    const question: AssessmentQuestion = {
      ...base,
      type: "numeric",
      prompt: "Length",
      correctAnswer: 15,
      tolerance: 0.01,
      unit: "cm",
    };
    expect(evaluateResponse(question, { type: "numeric", value: "9 + 6 cm" }).correct).toBe(true);
    expect(evaluateResponse(question, { type: "numeric", value: "15.02" }).correct).toBe(false);
    expect(correctAnswerLabel(question)).toBe("15 cm");
  });

  it("awards partial credit for multiple selection without rewarding guesses", () => {
    const question: AssessmentQuestion = {
      ...base,
      type: "multiple-select",
      prompt: "Select all",
      options: ["A", "B", "C"],
      correctIndices: [0, 2],
    };
    expect(evaluateResponse(question, { type: "multiple-select", indices: [0] }).score).toBe(1);
    expect(evaluateResponse(question, { type: "multiple-select", indices: [0, 1, 2] }).score).toBe(1);
    expect(evaluateResponse(question, { type: "multiple-select", indices: [0, 2] }).correct).toBe(true);
  });

  it("marks matching and ordering with partial credit", () => {
    const matching: AssessmentQuestion = {
      ...base,
      type: "matching",
      prompt: "Match",
      prompts: ["A", "B"],
      options: ["1", "2"],
      correctMatches: [0, 1],
    };
    expect(evaluateResponse(matching, { type: "matching", matches: [0, 0] }).score).toBe(1);
    expect(responseLabel(matching, { type: "matching", matches: [0, 1] })).toBe("1, 2");

    const ordering: AssessmentQuestion = {
      ...base,
      type: "ordering",
      prompt: "Order",
      items: ["first", "second", "third"],
      correctOrder: [1, 2, 0],
    };
    expect(evaluateResponse(ordering, { type: "ordering", order: [1, 0, 2] }).score).toBeCloseTo(2 / 3);
    expect(correctAnswerLabel(ordering)).toBe("second → third → first");
  });
});
