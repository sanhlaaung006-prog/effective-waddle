import { describe, expect, it } from "vitest";
import { SUBJECTS } from "../../data/curriculum";
import { validateQuestion } from "../../data/curriculum-registry";
import { findSkill } from "../../domain/learning/skills";
import { emptyLearningSnapshot } from "../../features/learning/engine";
import { DEFAULT_LEARNING_PREFERENCES } from "../../features/learning/learning-preferences";
import { buildLearnerProfile } from "../../features/learning/profile";
import { validateIndependentAnswer } from "./independent-validation";
import {
  applyInfiniteOperators,
  INFINITE_GENERATOR_VERSION,
  supportedOperatorsFor,
  type InfiniteOperator,
  traceSummary,
  validateInfiniteQuestion,
} from "./infinite-generator";
import { generateLearningSession, generateQuestionForTarget } from "./question-generator";
import type { GenerationContext } from "./question-utils";

const profile = buildLearnerProfile(
  emptyLearningSnapshot(),
  DEFAULT_LEARNING_PREFERENCES,
  1_700_000_000_000
);

function direct(seed: string, variation?: Parameters<typeof generateQuestionForTarget>[0]["variation"]) {
  return generateQuestionForTarget({
    topicId: "m-numbers",
    skillId: "m-numbers.order-of-operations",
    profile,
    seed,
    index: 0,
    difficulty: 3,
    type: "numeric",
    variation,
  });
}

function contextFor(seed: string, index = 0): GenerationContext {
  const skill = findSkill("m-numbers.order-of-operations")!;
  const subject = SUBJECTS.flatMap((item) => item.topics.map((topic) => ({ subject: item, topic })))
    .find(({ topic }) => topic.id === skill.topicId)!;
  return {
    subject: subject.subject,
    topic: subject.topic,
    skill,
    objective: {
      id: skill.id,
      skillId: skill.id,
      topicId: skill.topicId,
      statement: skill.performance,
      order: 0,
    },
    blueprintId: skill.blueprints[0].id,
    policyVersion: "test",
    difficulty: 3,
    type: "numeric",
    seed,
    index,
    rng: () => 0.5,
    profile,
  };
}

describe("procedural infinite content generation", () => {
  it("is deterministic for a seed while allowing an open-ended scenario space", () => {
    const variation = { operators: ["scenario"] as InfiniteOperator[], theme: "cybernetics" };
    const first = direct("open-ended", variation);
    const repeat = direct("open-ended", variation);
    expect(first.prompt).toBe(repeat.prompt);
    expect(first.id).toBe(repeat.id);
    expect(first.generationTrace?.engine).toBe(INFINITE_GENERATOR_VERSION);
    expect(first.prompt).toContain("cybernetics");

    const prompts = new Set<string>();
    for (let index = 0; index < 120; index += 1) {
      prompts.add(direct(`open-ended-${index}`, variation).prompt);
    }
    expect(prompts.size).toBeGreaterThan(100);
  });

  it("builds expression-tree tasks with valid answers rather than fixed arithmetic templates", () => {
    const prompts = new Set<string>();
    for (let index = 0; index < 25; index += 1) {
      const question = direct(`expression-${index}`, {
        operators: ["expression", "scenario"],
        theme: "orbital mechanics",
      });
      expect(question.prompt).toMatch(/Evaluate .*[+\-×]/);
      expect(question.generationTrace?.operators).toContain("expression");
      expect(validateQuestion(question)).toEqual([]);
      expect(validateIndependentAnswer(question)).toEqual([]);
      prompts.add(question.prompt);
    }
    expect(prompts.size).toBeGreaterThan(15);
  });

  it("preserves the answer contract while changing representation", () => {
    for (let index = 0; index < 20; index += 1) {
      const base = direct(`morph-base-${index}`, { mode: "standard" });
      const morphed = direct(`morph-base-${index}`, {
        operators: ["representation"],
        format: index % 2 ? "multiple-choice" : "true-false",
      });
      expect(morphed.type).not.toBe("numeric");
      expect(validateInfiniteQuestion(morphed)).toEqual([]);
      expect(morphed.answerVerification).toBeDefined();
      expect(morphed.generationTrace?.baseQuestionId).toBeTruthy();
      expect(base.answerVerification).toBeDefined();
    }
  });

  it("fails closed to a validated base when a requested transformation is incompatible", () => {
    const base = direct("safe-fallback", { mode: "standard" });
    const context = contextFor("safe-fallback");
    const result = applyInfiniteOperators(base, context, {
      operators: ["representation"],
      format: "matching",
    });
    expect(result.type).toBe("numeric");
    expect(validateInfiniteQuestion(result)).toEqual([]);
  });

  it("does not apply dimensional transforms to unit-bearing quantities", () => {
    const question = generateQuestionForTarget({
      topicId: "p-motion",
      skillId: "p-motion.speed-distance-time",
      profile,
      seed: "unit-safety",
      index: 0,
      difficulty: 3,
      type: "numeric",
      variation: { operators: ["extension", "fusion"] },
    });
    expect(question.type).toBe("numeric");
    if (question.type === "numeric") expect(question.unit).toBeTruthy();
    expect(question.generationTrace?.operators).not.toContain("extension");
    expect(question.generationTrace?.operators).not.toContain("fusion");
    expect(validateInfiniteQuestion(question)).toEqual([]);
  });

  it("sanitizes external scenario and theme text", () => {
    const question = direct("sanitize", {
      operators: ["scenario"],
      theme: "<script>alert(1)</script>",
      scenarioOverride: "Mission\u0000 <b>Alpha</b>\n",
    });
    expect(question.prompt).not.toContain("<script>");
    expect(question.prompt).not.toContain("<b>");
    expect(question.prompt).not.toContain("\u0000");
    expect(question.prompt).toContain("Mission");
  });

  it("keeps standard mode available while making infinite generation the default", () => {
    const standard = generateLearningSession({
      topicId: "m-numbers",
      profile,
      seed: "standard-mode",
      count: 4,
      variation: { mode: "standard" },
    });
    const infinite = generateLearningSession({
      topicId: "m-numbers",
      profile,
      seed: "infinite-mode",
      count: 4,
    });
    expect(standard.variationMode).toBe("standard");
    expect(standard.questions.every((question) => !question.generationTrace)).toBe(true);
    expect(infinite.variationMode).toBe("infinite");
    expect(infinite.questions.every((question) => question.generationTrace?.engine === INFINITE_GENERATOR_VERSION)).toBe(true);
  });

  it("validates infinite items across the whole curriculum", () => {
    let checked = 0;
    for (const subject of SUBJECTS) {
      for (const topic of subject.topics) {
        for (let index = 0; index < 3; index += 1) {
          const session = generateLearningSession({
            topicId: topic.id,
            profile: {
              ...profile,
              skillStates: profile.skillStates,
            },
            seed: `infinite-${topic.id}-${index}`,
            count: 6,
          });
          for (const question of session.questions) {
            expect(validateQuestion(question)).toEqual([]);
            expect(validateIndependentAnswer(question)).toEqual([]);
            expect(question.generationTrace).toBeDefined();
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(250);
  }, 120_000);

  it("exposes only operators compatible with the task", () => {
    const question = direct("operators", { mode: "standard" });
    const operators = supportedOperatorsFor(question, question.skillId);
    expect(operators).toContain("scenario");
    expect(operators).toContain("expression");
    expect(traceSummary(question)).toBe("Base generator");
  });
});
