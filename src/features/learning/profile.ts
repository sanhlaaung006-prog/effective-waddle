import { SUBJECTS, type ExamBoard } from "../../data/curriculum";
import { objectivesForTopic, type QuestionType } from "../../data/curriculum-registry";
import {
  calculateMastery,
  dueObjectives,
  unresolvedMistakes,
  weakObjectives,
  type LearningSnapshot,
} from "./engine";
import type { LearningPreferences } from "./learning-preferences";

export type ChallengeLevel = 1 | 2 | 3 | 4 | 5;

export interface LearnerProfile {
  version: 1;
  generatedAt: number;
  qualification: ExamBoard;
  dailyGoalXp: number;
  attempts: number;
  accuracy: number;
  independence: number;
  hintReliance: number;
  medianSeconds: number;
  challengeLevel: ChallengeLevel;
  challengeLabel: string;
  questionCount: number;
  preferredTypes: QuestionType[];
  topicMastery: Record<string, number>;
  objectiveMastery: Record<string, number>;
  dueObjectiveIds: string[];
  weakObjectiveIds: string[];
  mistakeObjectiveIds: string[];
  recentObjectiveIds: string[];
  recentQuestionIds: string[];
  recentPrompts: string[];
  strengths: string[];
  focusAreas: string[];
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

export function challengeLabel(level: ChallengeLevel): string {
  return [
    "",
    "Foundation",
    "Building",
    "Secure",
    "Advanced",
    "Stretch",
  ][level];
}

/**
 * A compact, explainable learner model used to compose new content.
 * It deliberately derives from saved evidence rather than a manual "level" picker.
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
  const timed = recent.filter((attempt) => attempt.durationMs > 0).map((attempt) => attempt.durationMs / 1000);
  const medianSeconds = Math.round(median(timed));
  const averageDifficulty = recent.length
    ? recent.reduce((sum, attempt) => sum + attempt.difficulty, 0) / recent.length
    : 2;

  let challenge = 2;
  if (recent.length >= 3) {
    challenge = Math.round(averageDifficulty + (accuracy - 0.68) * 2.2 + (independence - 0.65) * 0.8);
    if (accuracy >= 0.88 && independence >= 0.75) challenge += 1;
    if (accuracy < 0.45) challenge -= 1;
  }
  const challengeLevel = clamp(challenge, 1, 5) as ChallengeLevel;

  const objectiveMastery: Record<string, number> = {};
  const topicMastery: Record<string, number> = {};
  SUBJECTS.forEach((subject) => {
    subject.topics.forEach((topic) => {
      const objectives = objectivesForTopic(topic.id);
      objectives.forEach((objective) => {
        objectiveMastery[objective.id] = snapshot.objectives[objective.id]
          ? calculateMastery(snapshot.objectives[objective.id])
          : 0;
      });
      topicMastery[topic.id] = objectives.length
        ? Math.round(objectives.reduce((sum, objective) => sum + objectiveMastery[objective.id], 0) / objectives.length)
        : 0;
    });
  });

  const due = dueObjectives(snapshot, now);
  const weak = weakObjectives(snapshot);
  const mistakes = unresolvedMistakes(snapshot);
  const focusAreas = unique([
    ...mistakes.slice(0, 4).map((mistake) => mistake.topicId),
    ...weak.slice(0, 4).map((mastery) => mastery.topicId),
    ...due.slice(0, 4).map((mastery) => mastery.topicId),
  ]).slice(0, 5);
  const strengths = Object.entries(topicMastery)
    .filter(([, score]) => score >= 70)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([topicId]) => topicId);

  const preferredTypes: QuestionType[] = challengeLevel <= 2
    ? ["multiple-choice", "numeric", "true-false", "short-text", "multiple-select", "matching", "ordering"]
    : challengeLevel === 3
      ? ["numeric", "multiple-choice", "multiple-select", "short-text", "true-false", "matching", "ordering"]
      : ["multiple-select", "numeric", "matching", "ordering", "short-text", "multiple-choice", "true-false"];

  return {
    version: 1,
    generatedAt: now,
    qualification: preferences.qualification,
    dailyGoalXp: preferences.dailyGoalXp,
    attempts: snapshot.attempts.length,
    accuracy,
    independence,
    hintReliance,
    medianSeconds,
    challengeLevel,
    challengeLabel: challengeLabel(challengeLevel),
    questionCount: clamp(Math.round(preferences.dailyGoalXp / 6), 4, 8),
    preferredTypes,
    topicMastery,
    objectiveMastery,
    dueObjectiveIds: due.map((mastery) => mastery.objectiveId),
    weakObjectiveIds: weak.map((mastery) => mastery.objectiveId),
    mistakeObjectiveIds: unique(mistakes.map((mistake) => mistake.objectiveId)),
    recentObjectiveIds: unique(recent.slice(-12).map((attempt) => attempt.objectiveId)),
    recentQuestionIds: unique(recent.slice(-20).map((attempt) => attempt.questionId)),
    recentPrompts: unique(
      recent
        .slice(-30)
        .map((attempt) => attempt.questionPrompt)
        .filter((prompt): prompt is string => typeof prompt === "string" && prompt.length > 0)
    ),
    strengths,
    focusAreas,
  };
}

export function profileSummary(profile: LearnerProfile): string {
  if (!profile.attempts) {
    return `Starting at ${profile.challengeLabel.toLowerCase()} level with a balanced mix of question types.`;
  }
  const accuracy = Math.round(profile.accuracy * 100);
  const independence = Math.round(profile.independence * 100);
  return `${profile.challengeLabel} level · ${accuracy}% recent accuracy · ${independence}% answered without hints.`;
}
