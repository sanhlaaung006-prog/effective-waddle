import { SUBJECTS, type ExamBoard } from "../../data/curriculum";
import { aggregateSkillEstimate, emptySkillState, estimateMastery, probabilityOfSuccess, type SkillState } from "../../domain/learning/model";
import { rankLearningCandidates } from "../../domain/learning/policy";
import { SKILLS, skillsForTopic, type SkillDefinition } from "../../domain/learning/skills";
import { dueSkillStates, unresolvedMistakes, weakSkillStates, type LearningSnapshot } from "./engine";
import type { LearningPreferences } from "./learning-preferences";

export interface LearnerProfile {
  version: 2;
  generatedAt: number;
  qualification: ExamBoard;
  dailyGoalXp: number;
  attempts: number;
  accuracy: number;
  independence: number;
  hintReliance: number;
  medianSeconds: number;
  questionCount: number;
  preferredTypes: string[];
  topicMastery: Record<string, number>;
  skillMastery: Record<string, number>;
  /** Canonical per-skill state used by the sequencing policy. */
  skillStates: Record<string, SkillState>;
  skillConfidence: Record<string, number>;
  skillRecall: Record<string, number>;
  dueSkillIds: string[];
  weakSkillIds: string[];
  mistakeSkillIds: string[];
  recentSkillIds: string[];
  recentQuestionIds: string[];
  recentPrompts: string[];
  strengths: string[];
  focusAreas: string[];
  evidenceCoverage: number;
  secureSkillCount: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/**
 * Builds a generation profile from the canonical evidence projection.
 * Probabilities, uncertainty and memory are kept separate and are never
 * replaced with a single opaque "level".
 */
export function buildLearnerProfile(
  snapshot: LearningSnapshot,
  preferences: LearningPreferences,
  now = Date.now()
): LearnerProfile {
  const attempts = snapshot.attempts.slice(-120);
  const recent = attempts.slice(-30);
  const scored = recent.filter((attempt) => attempt.maxScore > 0);
  const accuracy = scored.length
    ? scored.reduce((sum, attempt) => sum + attempt.partialScore / attempt.maxScore, 0) / scored.length
    : 0;
  const independence = recent.length
    ? recent.filter((attempt) => attempt.hintsUsed === 0).length / recent.length
    : 1;
  const hintReliance = recent.length
    ? recent.reduce((sum, attempt) => sum + attempt.hintsUsed, 0) / recent.length
    : 0;
  const medianSeconds = Math.round(median(
    recent.filter((attempt) => attempt.durationMs > 0).map((attempt) => attempt.durationMs / 1000)
  ));
  const aggregate = aggregateSkillEstimate(
    SKILLS.filter((skill) => skill.qualification === preferences.qualification).map((skill) => snapshot.skills[skill.id]),
    now
  );
  const topicMastery: Record<string, number> = {};
  const skillMastery: Record<string, number> = {};
  const skillConfidence: Record<string, number> = {};
  const skillRecall: Record<string, number> = {};
  SUBJECTS.forEach((subject) => {
    subject.topics.forEach((topic) => {
      const skills = skillsForTopic(topic.id);
      topicMastery[topic.id] = Math.round(aggregateSkillEstimate(
        skills.map((skill) => snapshot.skills[skill.id]),
        now
      ).probability * 100);
      skills.forEach((skill) => {
        const estimate = estimateMastery(snapshot.skills[skill.id], now);
        skillMastery[skill.id] = Math.round(estimate.probability * 100);
        skillConfidence[skill.id] = estimate.confidence;
        skillRecall[skill.id] = estimate.recallProbability;
      });
    });
  });

  const due = dueSkillStates(snapshot, now);
  const weak = weakSkillStates(snapshot, now);
  const mistakes = unresolvedMistakes(snapshot);
  const candidates = rankLearningCandidates({
    states: snapshot.skills,
    qualification: preferences.qualification,
    now,
    seed: "profile-focus",
  });
  const focusAreas = unique(candidates.slice(0, 6).map((candidate) => candidate.topicId)).slice(0, 5);
  const strengths = Object.entries(topicMastery)
    .filter(([topicId, score]) => {
      const skills = skillsForTopic(topicId);
      return score >= 75 && skills.some((skill) => {
        const estimate = estimateMastery(snapshot.skills[skill.id], now);
        return estimate.level === "secure" || estimate.level === "robust";
      });
    })
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([topicId]) => topicId);

  return {
    version: 2,
    generatedAt: now,
    qualification: preferences.qualification,
    dailyGoalXp: preferences.dailyGoalXp,
    attempts: snapshot.attempts.length,
    accuracy,
    independence,
    hintReliance,
    medianSeconds,
    questionCount: clamp(Math.round(preferences.dailyGoalXp / 6), 4, 8),
    preferredTypes: ["multiple-choice", "numeric", "short-text", "true-false", "multiple-select", "matching"],
    topicMastery,
    skillMastery,
    skillStates: { ...snapshot.skills },
    skillConfidence,
    skillRecall,
    dueSkillIds: due.map((state) => state.skillId),
    weakSkillIds: weak.map((state) => state.skillId),
    mistakeSkillIds: unique(mistakes.map((mistake) => mistake.skillId)),
    recentSkillIds: unique(recent.slice(-12).map((attempt) => attempt.skillId)),
    recentQuestionIds: unique(recent.slice(-20).map((attempt) => attempt.questionId)),
    recentPrompts: unique(
      recent
        .slice(-30)
        .map((attempt) => attempt.questionPrompt)
        .filter((prompt): prompt is string => typeof prompt === "string" && prompt.length > 0)
    ),
    strengths,
    focusAreas,
    evidenceCoverage: aggregate.coverage,
    secureSkillCount: aggregate.secureCount,
  };
}

export function profileSummary(profile: LearnerProfile): string {
  if (!profile.attempts) {
    return "No learner evidence yet · starts with prerequisite-aware foundational skills.";
  }
  const covered = Math.round(profile.evidenceCoverage * SKILLS.filter((skill) => skill.qualification === profile.qualification).length);
  const total = SKILLS.filter((skill) => skill.qualification === profile.qualification).length;
  return `Evidence model · ${covered}/${total} skills sampled · ${profile.secureSkillCount} secure · ${Math.round(profile.accuracy * 100)}% recent score · ${Math.round(profile.independence * 100)}% independent.`;
}

/** Useful for diagnostics and policy tests. */
export function skillProbability(profile: LearnerProfile, skill: SkillDefinition, now = Date.now()): number {
  const state = emptySkillState(skill.id);
  state.theta = logit((profile.skillMastery[skill.id] ?? 1) / 100);
  state.evidenceCount = 1;
  state.lastEvidenceAt = now;
  return probabilityOfSuccess(state, 3, now);
}

function logit(probability: number): number {
  const bounded = clamp(probability, 0.001, 0.999);
  return Math.log(bounded / (1 - bounded));
}

/** Alias for callers that need the stable skill identifier list. */
export function profileSkillIds(profile: LearnerProfile): string[] {
  return Object.keys(profile.skillMastery);
}