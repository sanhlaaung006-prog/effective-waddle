import { describe, expect, it } from "vitest";
import { SUBJECTS } from "../../data/curriculum";
import {
  validateQuestion,
  type AssessmentQuestion,
  type QuestionResponse,
} from "../../data/curriculum-registry";
import { evaluateResponse } from "../assessment/evaluator";
import { emptySkillState, type SkillState } from "../../domain/learning/model";
import { applyAttempt, emptyLearningSnapshot } from "../../features/learning/engine";
import { DEFAULT_LEARNING_PREFERENCES } from "../../features/learning/learning-preferences";
import { buildLearnerProfile } from "../../features/learning/profile";
import {
  generateExamSession,
  generateLearningSession,
} from "./question-generator";

function correctResponse(question: AssessmentQuestion): QuestionResponse {
  switch (question.type) {
    case "multiple-choice":
      return { type: question.type, index: question.correctIndex };
    case "multiple-select":
      return { type: question.type, indices: question.correctIndices };
    case "true-false":
      return { type: question.type, value: question.correctAnswer };
    case "numeric":
      return { type: question.type, value: String(question.correctAnswer) };
    case "short-text":
      return { type: question.type, value: question.acceptedAnswers[0] };
    case "matching":
      return { type: question.type, matches: question.correctMatches };
    case "ordering":
      return { type: question.type, order: question.correctOrder };
  }
}

describe("profile-driven question generation", () => {
  it("is seeded and creates different values, prompts or formats for a fresh session", () => {
    const profile = buildLearnerProfile(emptyLearningSnapshot(), DEFAULT_LEARNING_PREFERENCES, 1_700_000_000_000);
    const first = generateLearningSession({ topicId: "m-numbers", profile, seed: "same-seed", count: 6 });
    const repeat = generateLearningSession({ topicId: "m-numbers", profile, seed: "same-seed", count: 6 });
    const fresh = generateLearningSession({ topicId: "m-numbers", profile, seed: "fresh-seed", count: 6 });
    expect(first.questions.map((question) => question.id)).toEqual(repeat.questions.map((question) => question.id));
    expect(first.questions.map((question) => question.prompt)).toEqual(repeat.questions.map((question) => question.prompt));
    expect(fresh.questions.map((question) => question.prompt)).not.toEqual(first.questions.map((question) => question.prompt));
    expect(first.questions.every((question) => question.id.startsWith("generated:"))).toBe(true);
    expect(first.policyDecisions).toHaveLength(first.questions.length);
    for (const question of first.questions) {
      expect(question.policyDecision).toBeDefined();
      expect(question.policyDecision?.selectedSkillId).toBe(question.skillId);
      expect(question.policyDecision?.candidateScores.length).toBeGreaterThan(0);
      expect(question.policyDecision?.constraints.join(" ")).toContain("prerequisite readiness");
      expect(first.policyDecisions.some((decision) => decision.id === question.policyDecision?.id)).toBe(true);
    }
  });

  it("targets difficulty from learner-model ability and uncertainty, not random variation", () => {
    const base = buildLearnerProfile(emptyLearningSnapshot(), DEFAULT_LEARNING_PREFERENCES, 1_700_000_000_000);
    const strongStates: Record<string, SkillState> = {};
    Object.keys(base.skillStates).forEach(() => {});
    for (const skillId of Object.keys(base.skillMastery)) {
      strongStates[skillId] = {
        ...emptySkillState(skillId),
        theta: 2.6,
        variance: 0.15,
        evidenceCount: 8,
        independentEvidence: 6,
        correctAttempts: 8,
        lastEvidenceAt: 1_700_000_000_000,
        halfLifeDays: 10,
      };
    }
    const foundation = generateLearningSession({
      topicId: "m-numbers",
      profile: base,
      seed: "difficulty-check",
      count: 12,
    });
    const stretch = generateLearningSession({
      topicId: "m-numbers",
      profile: { ...base, skillStates: strongStates },
      seed: "difficulty-check",
      count: 12,
    });
    const average = (questions: AssessmentQuestion[]) =>
      questions.reduce((sum, question) => sum + question.difficulty, 0) / questions.length;
    expect(average(stretch.questions)).toBeGreaterThan(average(foundation.questions) + 2);
    expect(stretch.difficultyRange[0]).toBeGreaterThanOrEqual(4);
  });

  it("targets unresolved mistakes and their exact authored skill in a new set", () => {
    const preferences = { ...DEFAULT_LEARNING_PREFERENCES, qualification: "GED" as const };
    const initialProfile = buildLearnerProfile(emptyLearningSnapshot(), preferences, 1_700_000_000_000);
    const initial = generateLearningSession({ topicId: "g-algebra", profile: initialProfile, seed: "mistake-source", count: 4 });
    const missed = initial.questions[0];
    const wrongResponse: QuestionResponse = missed.type === "multiple-choice"
      ? { type: "multiple-choice", index: (missed.correctIndex + 1) % missed.options.length }
      : { type: "numeric", value: "-99999" };
    const snapshot = applyAttempt(emptyLearningSnapshot(), {
      question: missed,
      response: wrongResponse,
      source: "quiz",
      hintsUsed: 1,
      durationMs: 50_000,
      timestamp: 1_700_000_000_000,
    });
    const profile = buildLearnerProfile(snapshot, preferences, 1_700_000_001_000);
    const next = generateLearningSession({ topicId: "g-algebra", profile, seed: "mistake-follow-up", count: 4 });
    expect(profile.mistakeSkillIds).toContain(missed.skillId);
    expect(next.targetSkillIds).toContain(missed.skillId);
    expect(next.reasons.join(" ")).toContain("unresolved errors");
  });

  it("uses qualification, mastery, due revision and difficulty to shape exam composition", () => {
    const preferences = { ...DEFAULT_LEARNING_PREFERENCES, qualification: "IGCSE" as const, dailyGoalXp: 50 };
    const profile = buildLearnerProfile(emptyLearningSnapshot(), preferences, 1_700_000_000_000);
    const exam = generateExamSession({ subjectId: "igcse-cs", profile, seed: "profile-exam", count: 12 });
    expect(exam.questions).toHaveLength(12);
    expect(new Set(exam.questions.map((question) => question.topicId)).size).toBe(5);
    expect(exam.questions.every((question) => question.qualification === "IGCSE" && question.subjectId === "igcse-cs")).toBe(true);
    expect(exam.reasons[0]).toContain("original questions");
    expect(exam.questions.every((question) => question.policyDecision?.selectedSkillId === question.skillId)).toBe(true);
  });

  it("validates every generated question and marks its correct answer deterministically", () => {
    let checked = 0;
    for (const subject of SUBJECTS) {
      const profile = buildLearnerProfile(
        emptyLearningSnapshot(),
        { ...DEFAULT_LEARNING_PREFERENCES, qualification: subject.board },
        1_700_000_000_000
      );
      for (const topic of subject.topics) {
        const session = generateLearningSession({
          topicId: topic.id,
          profile,
          seed: `validation-${topic.id}`,
          count: 8,
        });
        session.questions.forEach((question) => {
          expect(validateQuestion(question)).toEqual([]);
          expect(question.qualification).toBe(subject.board);
          expect(question.skillId.startsWith(topic.id)).toBe(true);
          const evaluation = evaluateResponse(question, correctResponse(question));
          expect(evaluation.correct).toBe(true);
          expect(evaluation.score).toBe(evaluation.maxScore);
          checked += 1;
        });
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});
