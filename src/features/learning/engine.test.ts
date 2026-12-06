import { describe, expect, it } from "vitest";
import { findQuestion } from "../../data/curriculum-registry";
import {
  addExamResult,
  applyAttempt,
  applyLessonCompletion,
  buildAchievements,
  buildRecommendations,
  calculateMastery,
  calculateStreak,
  dueObjectives,
  emptyLearningSnapshot,
  masteryLevel,
  normalizeLearningSnapshot,
  removeLessonCompletion,
  subjectMastery,
  topicMastery,
  unresolvedMistakes,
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

describe("learning evidence engine", () => {
  it("normalizes damaged local records without trusting malformed values", () => {
    const snapshot = normalizeLearningSnapshot({
      objectives: { broken: { attempts: "many" } },
      attempts: [{ id: 1 }, null],
      xpByDate: { today: "lots", valid: 12 },
      totalXp: "unknown",
    });
    expect(snapshot.objectives.broken).toBeUndefined();
    expect(snapshot.attempts).toHaveLength(0);
    expect(snapshot.xpByDate).toEqual({ valid: 12 });
    expect(snapshot.totalXp).toBe(0);
  });

  it("creates an explainable mastery record from a real answer", () => {
    const snapshot = answer();
    const mastery = snapshot.objectives[question.objectiveId];
    expect(mastery.attempts).toBe(1);
    expect(mastery.correctAttempts).toBe(1);
    expect(mastery.independentCorrect).toBe(1);
    expect(mastery.uniqueQuestionIds).toContain(question.id);
    expect(calculateMastery(mastery)).toBeGreaterThan(0);
    expect(masteryLevel(calculateMastery(mastery))).toBeTruthy();
  });

  it("separates independent mastery from hint-assisted attempts", () => {
    const independent = answer();
    const assisted = answer({ hintsUsed: 2 });
    expect(calculateMastery(independent.objectives[question.objectiveId]))
      .toBeGreaterThan(calculateMastery(assisted.objectives[question.objectiveId]));
    expect(assisted.objectives[question.objectiveId].hintsUsed).toBe(2);
    expect(assisted.objectives[question.objectiveId].independentAttempts).toBe(0);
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

  it("schedules delayed recall and produces an explainable revision recommendation", () => {
    const timestamp = 1_700_000_000_000;
    const snapshot = applyAttempt(emptyLearningSnapshot(), {
      question,
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "revision",
      timestamp,
    });
    const mastery = snapshot.objectives[question.objectiveId];
    expect(mastery.delayedRecallAttempts).toBe(1);
    expect(mastery.nextReviewAt).toBeGreaterThan(timestamp);
    expect(dueObjectives(snapshot, timestamp + 365 * 86_400_000).length).toBeGreaterThan(0);
    const recommendation = buildRecommendations(snapshot, timestamp + 365 * 86_400_000)
      .find((item) => item.topicId === question.topicId);
    expect(recommendation?.type).toBe("revision");
    expect(recommendation?.reason).toContain("overdue");
  });

  it("tracks lesson completion, XP and real streaks", () => {
    const day = 86_400_000;
    const start = new Date(2026, 0, 10, 12).getTime();
    let snapshot = applyLessonCompletion(emptyLearningSnapshot(), { topicId: "g-fractions", timestamp: start });
    snapshot = applyAttempt(snapshot, {
      question,
      response: { type: "multiple-choice", index: question.type === "multiple-choice" ? question.correctIndex : 0 },
      source: "quiz",
      timestamp: start + day,
    });
    expect(Object.keys(snapshot.lessons)).toContain("g-fractions");
    expect(snapshot.totalXp).toBeGreaterThan(0);
    expect(calculateStreak(snapshot.xpByDate, start + day)).toBe(2);
    const earnedXp = snapshot.totalXp;
    snapshot = removeLessonCompletion(snapshot, "g-fractions");
    snapshot = applyLessonCompletion(snapshot, { topicId: "g-fractions", timestamp: start + day * 2 });
    expect(snapshot.totalXp).toBe(earnedXp);
    expect(topicMastery(snapshot, "g-fractions")).toBeGreaterThan(0);
    expect(subjectMastery(snapshot, "ged-maths")).toBeGreaterThan(0);
    snapshot = removeLessonCompletion(snapshot, "g-fractions");
    expect(snapshot.lessons["g-fractions"]).toBeUndefined();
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

describe("mastery ceiling", () => {
  it("can reach highly demonstrated only with difficult, diverse and delayed evidence", () => {
    const hard = findQuestion("g-algebra-q-numeric-2")!;
    let snapshot = emptyLearningSnapshot();
    const variants = [hard.id, "variant-a", "variant-b", "variant-c", "variant-d", "variant-e"];
    variants.forEach((id, index) => {
      snapshot = applyAttempt(snapshot, {
        question: { ...hard, id },
        response: { type: "numeric", value: "2" },
        source: "revision",
        hintsUsed: 0,
        timestamp: 1_700_000_000_000 + index * 86_400_000,
      });
    });
    expect(calculateMastery(snapshot.objectives[hard.objectiveId])).toBeGreaterThanOrEqual(95);
    expect(masteryLevel(calculateMastery(snapshot.objectives[hard.objectiveId]))).toBe("Highly demonstrated");
  });
});
