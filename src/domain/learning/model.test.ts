import { describe, expect, it } from "vitest";
import {
  emptySkillState,
  estimateMastery,
  nextReviewDue,
  probabilityOfSuccess,
  retrievabilityAt,
  reviewDelayMs,
  updateSkillState,
} from "./model";

const DAY = 86_400_000;
const NOW = 1_700_000_000_000;

function evidence(overrides: Partial<Parameters<typeof updateSkillState>[1]> = {}) {
  return {
    skillId: "m-numbers.order-of-operations",
    questionId: "item-1",
    difficulty: 3,
    score: 1,
    maxScore: 1,
    hintsUsed: 0,
    timestamp: NOW,
    ...overrides,
  };
}

describe("Bayesian acquisition model", () => {
  it("does not invent mastery before evidence exists", () => {
    const estimate = estimateMastery(undefined, NOW);
    expect(estimate.probability).toBe(0);
    expect(estimate.confidence).toBe(0);
    expect(estimate.level).toBe("not-started");
    expect(estimate.interval).toEqual([0, 0]);
  });

  it("moves in the direction of evidence and narrows uncertainty", () => {
    const correct = updateSkillState(undefined, evidence());
    const incorrect = updateSkillState(undefined, evidence({ score: 0 }));
    expect(estimateMastery(correct, NOW).probability).toBeGreaterThan(0.5);
    expect(estimateMastery(incorrect, NOW).probability).toBeLessThan(0.5);

    const first = estimateMastery(correct, NOW);
    let state = correct;
    for (let index = 1; index < 5; index += 1) {
      state = updateSkillState(state, evidence({
        questionId: `item-${index + 1}`,
        timestamp: NOW + index * DAY,
      }));
    }
    const later = estimateMastery(state, NOW + 4 * DAY);
    expect(later.interval[1] - later.interval[0]).toBeLessThan(first.interval[1] - first.interval[0]);
    expect(later.confidence).toBeGreaterThan(first.confidence);
  });

  it("gives harder independent demonstrations more evidential weight", () => {
    const easy = updateSkillState(undefined, evidence({ difficulty: 1 }));
    const hard = updateSkillState(undefined, evidence({ difficulty: 5 }));
    expect(estimateMastery(hard, NOW).probability).toBeGreaterThan(estimateMastery(easy, NOW).probability);
    expect(hard.demonstratedDifficulty).toBe(5);
    expect(probabilityOfSuccess(hard, 5, NOW)).toBeGreaterThan(0);
  });

  it("discounts hints and repeated copies without erasing them", () => {
    const independent = updateSkillState(undefined, evidence({ questionId: "new" }));
    const assisted = updateSkillState(undefined, evidence({ questionId: "new", hintsUsed: 2 }));
    const repeated = updateSkillState(independent, evidence({
      questionId: "new",
      timestamp: NOW + DAY,
    }));
    expect(assisted.independentEvidence).toBe(0);
    expect(assisted.demonstratedDifficulty).toBe(0);
    expect(estimateMastery(assisted, NOW).probability).toBeLessThan(estimateMastery(independent, NOW).probability);
    expect(repeated.evidenceCount).toBe(2);
    expect(repeated.distinctQuestionIds).toHaveLength(1);
  });
});

describe("half-life retention model", () => {
  it("schedules from observed recall rather than a fixed interval ladder", () => {
    let state = updateSkillState(undefined, evidence());
    expect(state.halfLifeDays).toBe(1);
    expect(state.nextReviewAt).toBe(NOW + reviewDelayMs(1, 0.85));

    const firstDelay = state.nextReviewAt! - NOW;
    state = updateSkillState(state, evidence({
      questionId: "item-2",
      timestamp: NOW + 3 * DAY,
    }));
    const secondDelay = state.nextReviewAt! - (NOW + 3 * DAY);
    expect(state.halfLifeDays).toBeGreaterThan(1);
    expect(secondDelay).toBeGreaterThan(firstDelay);
    expect(state.delayedRecallAttempts).toBe(1);
    expect(state.successfulRecalls).toBe(1);
  });

  it("shortens memory after failure and uses a short relearning check", () => {
    let state = updateSkillState(undefined, evidence());
    state = updateSkillState(state, evidence({
      questionId: "item-2",
      timestamp: NOW + 3 * DAY,
    }));
    const before = state.halfLifeDays;
    const failedAt = NOW + 5 * DAY;
    state = updateSkillState(state, evidence({
      questionId: "item-3",
      score: 0,
      timestamp: failedAt,
    }));
    expect(state.halfLifeDays).toBeLessThan(before);
    expect(state.failedRecalls).toBe(1);
    expect(state.nextReviewAt).toBe(failedAt + 10 * 60 * 1000);
  });

  it("does not treat same-session work as delayed recall", () => {
    const state = updateSkillState(undefined, evidence());
    const sameSession = updateSkillState(state, evidence({
      questionId: "item-2",
      timestamp: NOW + 60_000,
    }));
    expect(sameSession.delayedRecallAttempts).toBe(0);
    expect(sameSession.successfulRecalls).toBe(0);
    expect(retrievabilityAt(state, NOW + 2 * DAY)).toBeLessThan(1);
  });

  it("honours a short relearning deadline even when immediate retrievability is still high", () => {
    let state = updateSkillState(undefined, evidence());
    const failedAt = NOW + 60_000;
    state = updateSkillState(state, evidence({
      questionId: "immediate-retry",
      score: 0,
      timestamp: failedAt,
    }));
    expect(state.nextReviewAt).toBe(failedAt + 10 * 60 * 1000);
    expect(retrievabilityAt(state, failedAt + 11 * 60 * 1000)).toBeGreaterThan(0.85);
    expect(nextReviewDue(state, failedAt + 11 * 60 * 1000)).toBe(true);
  });

  it("requires diverse, independent, delayed and sufficiently difficult evidence for secure levels", () => {
    let state = emptySkillState("m-numbers.order-of-operations");
    for (let index = 0; index < 12; index += 1) {
      state = updateSkillState(state, evidence({
        questionId: `distinct-${index}`,
        difficulty: 3,
        timestamp: NOW + index * 2 * DAY,
      }));
    }
    const estimate = estimateMastery(state, NOW + 22 * DAY);
    expect(estimate.independentEvidence).toBeGreaterThanOrEqual(3);
    expect(state.distinctQuestionIds.length).toBeGreaterThanOrEqual(3);
    expect(estimate.level === "secure" || estimate.level === "robust").toBe(true);

    let repeated = emptySkillState("m-numbers.order-of-operations");
    for (let index = 0; index < 8; index += 1) {
      repeated = updateSkillState(repeated, evidence({
        questionId: "same-item",
        timestamp: NOW + index * DAY,
      }));
    }
    expect(["secure", "robust"]).not.toContain(estimateMastery(repeated, NOW + 7 * DAY).level);
  });
});
