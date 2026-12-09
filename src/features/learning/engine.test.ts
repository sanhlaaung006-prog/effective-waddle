import { describe, expect, it } from "vitest";
import { findQuestion } from "../../data/curriculum-registry";
import { estimateMastery } from "../../domain/learning/model";
import { LEARNING_POLICY_VERSION } from "../../domain/learning/policy";
import {
  LEARNING_EVENT_SCHEMA,
  addExamResult,
  applyAttempt,
  applyLessonCompletion,
  buildAchievements,
  buildRecommendations,
  calculateMastery,
  calculateStreak,
  dueSkillStates,
  emptyLearningSnapshot,
  masteryLevel,
  normalizeLearningSnapshot,
  projectLearningEvents,
  removeLessonCompletion,
  subjectMastery,
  topicMastery,
  unresolvedMistakes,
  verifyAssessmentEvent,
} from "./engine";

const question = findQuestion("g-fractions-q-1")!;

function answer(overrides: Partial<Parameters<typeof applyAttempt>[1]> = {}, timestamp = 1_700_000_000_000) {
  return applyAttempt(emptyLearningSnapshot(), {
    question,
    response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
    source: "quiz",
    hintsUsed: 0,
    durationMs: 45_000,
    timestamp,
    ...overrides,
  });
}

describe("event-sourced learning evidence", () => {
  it("normalizes damaged local records without trusting malformed values", () => {
    const snapshot = normalizeLearningSnapshot({
      objectives: { broken: { attempts: "many" } },
      attempts: [{ id: 1 }, null],
      xpByDate: { today: "lots", valid: 12 },
      totalXp: "unknown",
    });
    expect(snapshot.skills).toEqual({});
    expect(snapshot.attempts).toHaveLength(0);
    expect(snapshot.totalXp).toBe(0);
  });

  it("rebuilds the same skill state and activity projections from canonical events", () => {
    const snapshot = answer();
    const rebuilt = projectLearningEvents(snapshot.events);
    expect(rebuilt.skills[question.skillId]).toEqual(snapshot.skills[question.skillId]);
    expect(rebuilt.attempts).toEqual(snapshot.attempts);
    expect(rebuilt.totalXp).toBe(snapshot.totalXp);
    expect(snapshot.events[0].type).toBe("assessment");
    expect(snapshot.events[0].schemaVersion).toBe(LEARNING_EVENT_SCHEMA);
    if (snapshot.events[0].type === "assessment") {
      expect(verifyAssessmentEvent(snapshot.events[0])).toBe(true);
    }
  });

  it("round-trips versioned events and policy decisions through persistence normalization", () => {
    const decision = {
      id: "policy-decision-1",
      policyVersion: LEARNING_POLICY_VERSION,
      selectedSkillId: question.skillId,
      selectedAction: "practice" as const,
      reason: "Selected by the test policy fixture.",
      constraints: ["prerequisite readiness gates progression"],
      candidateScores: [],
    };
    const snapshot = applyAttempt(emptyLearningSnapshot(), {
      question,
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "quiz",
      timestamp: 1_700_000_000_000,
      policyDecision: decision,
    });
    const restored = normalizeLearningSnapshot(JSON.parse(JSON.stringify(snapshot)));
    expect(restored.events[0].schemaVersion).toBe(LEARNING_EVENT_SCHEMA);
    expect(restored.skills).toEqual(snapshot.skills);
    expect(restored.policyDecisions).toEqual(snapshot.policyDecisions);
    expect(restored.events[0]).toMatchObject({ policyDecision: { id: decision.id } });
  });

  it("migrates legacy objective attempts into evidence events and discards arbitrary mastery", () => {
    const legacy = normalizeLearningSnapshot({
      schemaVersion: 1,
      attempts: [{
        id: "legacy-attempt-1",
        questionId: "legacy-question-1",
        objectiveId: "g-fractions-lo-1",
        topicId: "g-fractions",
        subjectId: "ged-maths",
        timestamp: 1_700_000_000_000,
        partialScore: 1,
        maxScore: 1,
        correct: true,
        hintsUsed: 0,
        difficulty: 1,
        durationMs: 1000,
        source: "quiz",
      }],
      mastery: { "g-fractions-lo-1": 99 },
    });
    expect(legacy.schemaVersion).toBe(2);
    expect(legacy.events).toHaveLength(1);
    expect(legacy.events[0]).toMatchObject({
      schemaVersion: LEARNING_EVENT_SCHEMA,
      type: "assessment",
      skillId: expect.stringMatching(/^g-fractions\./),
      policyVersion: "migrated-v1",
    });
    expect(legacy.attempts[0].skillId).not.toBe("g-fractions-lo-1");
    expect(legacy.totalXp).toBeGreaterThan(0);
  });

  it("does not create learner state for unknown skills during direct replay", () => {
    const malformed = {
      schemaVersion: LEARNING_EVENT_SCHEMA,
      id: "unknown-skill-event",
      type: "assessment",
      timestamp: 1_700_000_000_000,
      skillId: "missing.skill",
      questionId: "q",
    } as never;
    expect(projectLearningEvents([malformed]).skills).toEqual({});
  });

  it("treats event IDs as idempotency keys during replay", () => {
    const snapshot = answer();
    const replayed = projectLearningEvents([...snapshot.events, ...snapshot.events]);
    expect(replayed.events).toHaveLength(1);
    expect(replayed.skills[question.skillId].evidenceCount).toBe(1);
    expect(replayed.totalXp).toBe(snapshot.totalXp);
  });

  it("does not truncate the canonical append-only event history", () => {
    const events = Array.from({ length: 5_001 }, (_, index) => ({
      schemaVersion: LEARNING_EVENT_SCHEMA,
      id: `lesson-${index}`,
      type: "lesson" as const,
      timestamp: 1_700_000_000_000 + index,
      topicId: "g-fractions",
      action: "completed" as const,
    }));
    const projected = projectLearningEvents(events);
    expect(projected.events).toHaveLength(5_001);
    expect(projected.lessons["g-fractions"].reviewCount).toBe(5_000);
  });

  it("fails closed on unknown future event contracts", () => {
    const valid = answer().events[0];
    const restored = normalizeLearningSnapshot({
      schemaVersion: 2,
      events: [valid, { ...valid, id: "future", schemaVersion: 99 }],
    });
    expect(restored.events).toHaveLength(1);
    expect(restored.events[0].id).toBe(valid.id);
  });

  it("creates a Bayesian skill estimate with explicit uncertainty", () => {
    const snapshot = answer();
    const state = snapshot.skills[question.skillId];
    expect(state.evidenceCount).toBe(1);
    expect(state.correctAttempts).toBe(1);
    expect(state.independentEvidence).toBe(1);
    expect(state.distinctQuestionIds).toContain(question.id);
    const estimate = estimateMastery(state);
    expect(estimate.probability).toBeGreaterThan(0);
    expect(estimate.interval[0]).toBeLessThan(estimate.probability);
    expect(estimate.confidenceLabel).toBe("insufficient");
    expect(masteryLevel(estimate.probability)).toBeTruthy();
  });

  it("weights independent evidence more heavily than hint-assisted evidence", () => {
    const independent = answer();
    const assisted = answer({ hintsUsed: 2 });
    const independentProbability = estimateMastery(independent.skills[question.skillId]).probability;
    const assistedProbability = estimateMastery(assisted.skills[question.skillId]).probability;
    expect(independentProbability).toBeGreaterThan(assistedProbability);
    expect(assisted.skills[question.skillId].hintsUsed).toBe(2);
    expect(assisted.skills[question.skillId].independentEvidence).toBe(0);
  });

  it("does not count same-session answers as delayed recall", () => {
    const timestamp = 1_700_000_000_000;
    let snapshot = answer({}, timestamp);
    snapshot = applyAttempt(snapshot, {
      question: { ...question, id: "variant-two" },
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "revision",
      timestamp: timestamp + 60_000,
    });
    const state = snapshot.skills[question.skillId];
    expect(state.delayedRecallAttempts).toBe(0);
    expect(state.successfulRecalls).toBe(0);
  });

  it("uses elapsed-time recall to update a half-life and create a review", () => {
    const timestamp = 1_700_000_000_000;
    let snapshot = answer({}, timestamp);
    snapshot = applyAttempt(snapshot, {
      question: { ...question, id: "variant-three" },
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "revision",
      timestamp: timestamp + 3 * 86_400_000,
    });
    const state = snapshot.skills[question.skillId];
    expect(state.delayedRecallAttempts).toBe(1);
    expect(state.successfulRecalls).toBe(1);
    expect(state.halfLifeDays).toBeGreaterThan(1);
    expect(state.nextReviewAt).toBeGreaterThan(timestamp + 3 * 86_400_000);
    expect(dueSkillStates(snapshot, timestamp + 365 * 86_400_000).length).toBeGreaterThan(0);
  });

  it("records mistakes once and resolves them only after a correct retry", () => {
    if (question.type !== "multiple-choice") throw new Error("Expected multiple-choice fixture.");
    let snapshot = answer({
      response: { type: "multiple-choice", index: (question.correctIndex + 1) % question.options.length },
    });
    expect(unresolvedMistakes(snapshot)).toHaveLength(1);
    const wrongCount = snapshot.mistakes[question.id].wrongCount;
    snapshot = applyAttempt(snapshot, {
      question,
      response: { type: "multiple-choice", index: (question.correctIndex + 1) % question.options.length },
      source: "mistake-notebook",
      timestamp: 1_700_000_100_000,
    });
    expect(snapshot.mistakes[question.id].wrongCount).toBe(wrongCount + 1);
    snapshot = applyAttempt(snapshot, {
      question,
      response: { type: "multiple-choice", index: question.correctIndex },
      source: "mistake-notebook",
      timestamp: 1_700_000_200_000,
    });
    expect(unresolvedMistakes(snapshot)).toHaveLength(0);
    expect(snapshot.mistakes[question.id].resolvedAt).toBe(1_700_000_200_000);
  });

  it("tracks lesson completion, XP and streaks without treating completion as mastery", () => {
    const day = 86_400_000;
    const start = new Date(2026, 0, 10, 12).getTime();
    let snapshot = applyLessonCompletion(emptyLearningSnapshot(), { topicId: "g-fractions", timestamp: start });
    expect(Object.keys(snapshot.lessons)).toContain("g-fractions");
    expect(snapshot.skills).toEqual({});
    expect(topicMastery(snapshot, "g-fractions")).toBe(0);
    snapshot = applyAttempt(snapshot, {
      question,
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "quiz",
      timestamp: start + day,
    });
    expect(snapshot.totalXp).toBeGreaterThan(0);
    expect(calculateStreak(snapshot.xpByDate, start + day)).toBe(2);
    const earnedXp = snapshot.totalXp;
    snapshot = removeLessonCompletion(snapshot, "g-fractions");
    snapshot = applyLessonCompletion(snapshot, { topicId: "g-fractions", timestamp: start + day * 2 });
    expect(snapshot.totalXp).toBe(earnedXp);
    expect(topicMastery(snapshot, "g-fractions")).toBeGreaterThan(0);
    expect(subjectMastery(snapshot, "ged-maths")).toBeGreaterThan(0);
  });

  it("derives achievements and exam history from saved evidence", () => {
    const timestamp = 1_700_000_000_000;
    let snapshot = applyLessonCompletion(emptyLearningSnapshot(), { topicId: "g-fractions", timestamp });
    snapshot = addExamResult(snapshot, {
      id: "exam-1",
      subjectId: "ged-maths",
      startedAt: timestamp,
      finishedAt: timestamp + 60_000,
      durationSeconds: 60,
      questionIds: [question.id],
      responses: {},
      score: 1,
      maxScore: 1,
      percent: 100,
      flaggedIds: [],
    });
    const achievements = buildAchievements(snapshot, timestamp);
    expect(achievements.find((item) => item.id === "first-lesson")?.earned).toBe(true);
    expect(achievements.find((item) => item.id === "first-exam")?.earned).toBe(true);
  });
});

describe("secure evidence requirements", () => {
  it("requires diverse, delayed and independent evidence before robust status", () => {
    const hard = findQuestion("g-algebra-q-numeric-2")!;
    let snapshot = emptyLearningSnapshot();
    for (let index = 0; index < 6; index += 1) {
      snapshot = applyAttempt(snapshot, {
        question: { ...hard, id: `variant-${index}` },
        response: { type: "numeric", value: "2" },
        source: "revision",
        hintsUsed: 0,
        timestamp: 1_700_000_000_000 + index * 2 * 86_400_000,
      });
    }
    const lastTimestamp = 1_700_000_000_000 + 5 * 2 * 86_400_000;
    const estimate = estimateMastery(snapshot.skills[hard.skillId], lastTimestamp);
    expect(estimate.probability).toBeGreaterThan(0.8);
    expect(estimate.independentEvidence).toBeGreaterThanOrEqual(3);
    expect(estimate.level === "secure" || estimate.level === "robust").toBe(true);
  });

  it("does not award secure status for repeated copies of one question", () => {
    let snapshot = emptyLearningSnapshot();
    for (let index = 0; index < 8; index += 1) {
      snapshot = applyAttempt(snapshot, {
        question,
        response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
        source: "quiz",
        hintsUsed: 0,
        timestamp: 1_700_000_000_000 + index * 86_400_000,
      });
    }
    const estimate = estimateMastery(snapshot.skills[question.skillId], 1_700_000_000_000 + 7 * 86_400_000);
    expect(estimate.level === "secure" || estimate.level === "robust").toBe(false);
  });
});

describe("policy recommendations", () => {
  it("returns a versioned, explainable decision rather than a threshold-only label", () => {
    const timestamp = 1_700_000_000_000;
    let snapshot = answer({}, timestamp);
    snapshot = applyAttempt(snapshot, {
      question: { ...question, id: "variant-policy" },
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "quiz",
      timestamp: timestamp + 2 * 86_400_000,
    });
    const recommendation = buildRecommendations(snapshot, timestamp + 365 * 86_400_000)
      .find((item) => item.topicId === question.topicId);
    expect(recommendation).toBeTruthy();
    expect(recommendation?.policyVersion).toContain("prerequisite-expected-gain");
    expect(recommendation?.expectedGain).toBeGreaterThan(0);
    expect(recommendation?.evidence.unmetPrerequisiteIds).toBeDefined();
  });
});