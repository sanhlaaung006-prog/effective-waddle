import { ALL_TOPICS } from "../../data/curriculum";
import {
  objectivesForTopic,
  type AssessmentQuestion,
  type QuestionResponse,
  type QuestionType,
} from "../../data/curriculum-registry";
import { evaluateResponse, responseLabel, correctAnswerLabel } from "../../lib/assessment/evaluator";

export type LearningSource = "lesson" | "quiz" | "revision" | "exam" | "mistake-notebook";
export type MasteryLevel =
  | "Not understood"
  | "Beginning"
  | "Developing"
  | "Proficient"
  | "Strong"
  | "Highly demonstrated";

export interface ObjectiveMastery {
  objectiveId: string;
  topicId: string;
  attempts: number;
  correctAttempts: number;
  incorrectAttempts: number;
  earnedMarks: number;
  possibleMarks: number;
  independentAttempts: number;
  independentCorrect: number;
  recentResults: boolean[];
  hintsUsed: number;
  totalTimeMs: number;
  lastPracticedAt: number | null;
  uniqueQuestionIds: string[];
  delayedRecallAttempts: number;
  delayedRecallCorrect: number;
  reviewStage: number;
  intervalDays: number;
  nextReviewAt: number | null;
  successfulRecalls: number;
  failedRecalls: number;
  lastDifficulty: number;
}

export interface LearningAttempt {
  id: string;
  questionId: string;
  objectiveId: string;
  topicId: string;
  subjectId: string;
  timestamp: number;
  source: LearningSource;
  correct: boolean;
  partialScore: number;
  maxScore: number;
  hintsUsed: number;
  difficulty: number;
  durationMs: number;
  answer: string;
  correctAnswer: string;
  xp: number;
  questionType?: QuestionType;
  generated?: boolean;
  /** Prompt snapshot used to avoid repeating recently seen generated content. */
  questionPrompt?: string;
}

export interface MistakeRecord {
  questionId: string;
  objectiveId: string;
  topicId: string;
  subjectId: string;
  firstWrongAt: number;
  lastWrongAt: number;
  wrongCount: number;
  lastAnswer: string;
  resolvedAt: number | null;
  resolutionAttempts: number;
  /** Snapshot so generated questions remain reviewable after reload. */
  question?: AssessmentQuestion;
}

export interface LessonCompletion {
  topicId: string;
  completedAt: number;
  reviewCount: number;
}

export interface ExamResult {
  id: string;
  subjectId: string;
  startedAt: number;
  finishedAt: number;
  durationSeconds: number;
  questionIds: string[];
  responses: Record<string, QuestionResponse>;
  score: number;
  maxScore: number;
  percent: number;
  flaggedIds: string[];
  /** Generated exam questions are embedded for durable review/export. */
  questions?: AssessmentQuestion[];
}

export interface LearningSnapshot {
  schemaVersion: 1;
  objectives: Record<string, ObjectiveMastery>;
  attempts: LearningAttempt[];
  mistakes: Record<string, MistakeRecord>;
  lessons: Record<string, LessonCompletion>;
  lessonXpAwards: string[];
  xpByDate: Record<string, number>;
  totalXp: number;
  examResults: ExamResult[];
}

export interface AttemptInput {
  question: AssessmentQuestion;
  response: QuestionResponse | null;
  source: LearningSource;
  hintsUsed?: number;
  durationMs?: number;
  timestamp?: number;
}

export interface LessonCompletionInput {
  topicId: string;
  timestamp?: number;
}

export interface Recommendation {
  id: string;
  type: "lesson" | "guided-practice" | "practice" | "revision" | "challenge" | "exam";
  title: string;
  reason: string;
  subjectId: string;
  topicId: string;
  priority: number;
  to: string;
}

const DAY = 86_400_000;
const REVIEW_INTERVALS = [0, 1, 3, 7, 14, 30, 60];
const MAX_ATTEMPTS = 2_000;
const MAX_EXAMS = 20;

export function emptyLearningSnapshot(): LearningSnapshot {
  return {
    schemaVersion: 1,
    objectives: {},
    attempts: [],
    mistakes: {},
    lessons: {},
    lessonXpAwards: [],
    xpByDate: {},
    totalXp: 0,
    examResults: [],
  };
}

function emptyMastery(objectiveId: string, topicId: string): ObjectiveMastery {
  return {
    objectiveId,
    topicId,
    attempts: 0,
    correctAttempts: 0,
    incorrectAttempts: 0,
    earnedMarks: 0,
    possibleMarks: 0,
    independentAttempts: 0,
    independentCorrect: 0,
    recentResults: [],
    hintsUsed: 0,
    totalTimeMs: 0,
    lastPracticedAt: null,
    uniqueQuestionIds: [],
    delayedRecallAttempts: 0,
    delayedRecallCorrect: 0,
    reviewStage: 0,
    intervalDays: 0,
    nextReviewAt: null,
    successfulRecalls: 0,
    failedRecalls: 0,
    lastDifficulty: 1,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object";
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function normalizeLearningSnapshot(value: unknown): LearningSnapshot {
  if (!isRecord(value)) return emptyLearningSnapshot();
  const raw = value as Partial<LearningSnapshot>;
  const snapshot = emptyLearningSnapshot();

  if (isRecord(raw.objectives)) {
    Object.entries(raw.objectives).forEach(([id, value]) => {
      if (!isRecord(value) || typeof value.objectiveId !== "string" || typeof value.topicId !== "string") return;
      const base = emptyMastery(value.objectiveId, value.topicId);
      snapshot.objectives[id] = {
        ...base,
        ...value,
        attempts: Math.max(0, finite(value.attempts)),
        correctAttempts: Math.max(0, finite(value.correctAttempts)),
        incorrectAttempts: Math.max(0, finite(value.incorrectAttempts)),
        earnedMarks: Math.max(0, finite(value.earnedMarks)),
        possibleMarks: Math.max(0, finite(value.possibleMarks)),
        independentAttempts: Math.max(0, finite(value.independentAttempts)),
        independentCorrect: Math.max(0, finite(value.independentCorrect)),
        recentResults: Array.isArray(value.recentResults) ? value.recentResults.filter((item): item is boolean => typeof item === "boolean").slice(-12) : [],
        hintsUsed: Math.max(0, finite(value.hintsUsed)),
        totalTimeMs: Math.max(0, finite(value.totalTimeMs)),
        lastPracticedAt: typeof value.lastPracticedAt === "number" ? value.lastPracticedAt : null,
        uniqueQuestionIds: stringArray(value.uniqueQuestionIds),
        delayedRecallAttempts: Math.max(0, finite(value.delayedRecallAttempts)),
        delayedRecallCorrect: Math.max(0, finite(value.delayedRecallCorrect)),
        reviewStage: Math.max(0, Math.min(REVIEW_INTERVALS.length - 1, finite(value.reviewStage))),
        intervalDays: Math.max(0, finite(value.intervalDays)),
        nextReviewAt: typeof value.nextReviewAt === "number" ? value.nextReviewAt : null,
        successfulRecalls: Math.max(0, finite(value.successfulRecalls)),
        failedRecalls: Math.max(0, finite(value.failedRecalls)),
        lastDifficulty: Math.max(1, Math.min(5, finite(value.lastDifficulty, 1))),
      };
    });
  }

  if (Array.isArray(raw.attempts)) {
    snapshot.attempts = raw.attempts
      .filter((attempt): attempt is LearningAttempt => isRecord(attempt) && typeof attempt.id === "string" && typeof attempt.questionId === "string")
      .slice(-MAX_ATTEMPTS);
  }

  if (isRecord(raw.mistakes)) {
    Object.entries(raw.mistakes).forEach(([id, mistake]) => {
      if (!isRecord(mistake) || typeof mistake.questionId !== "string") return;
      snapshot.mistakes[id] = {
        questionId: mistake.questionId,
        objectiveId: typeof mistake.objectiveId === "string" ? mistake.objectiveId : "",
        topicId: typeof mistake.topicId === "string" ? mistake.topicId : "",
        subjectId: typeof mistake.subjectId === "string" ? mistake.subjectId : "",
        firstWrongAt: finite(mistake.firstWrongAt),
        lastWrongAt: finite(mistake.lastWrongAt),
        wrongCount: Math.max(1, finite(mistake.wrongCount, 1)),
        lastAnswer: typeof mistake.lastAnswer === "string" ? mistake.lastAnswer : "No answer",
        resolvedAt: typeof mistake.resolvedAt === "number" ? mistake.resolvedAt : null,
        resolutionAttempts: Math.max(0, finite(mistake.resolutionAttempts)),
        ...(isRecord(mistake.question)
          && typeof mistake.question.id === "string"
          && typeof mistake.question.prompt === "string"
          && typeof mistake.question.type === "string"
          ? { question: mistake.question as unknown as AssessmentQuestion }
          : {}),
      };
    });
  }

  if (isRecord(raw.lessons)) {
    Object.entries(raw.lessons).forEach(([id, lesson]) => {
      if (!isRecord(lesson) || typeof lesson.topicId !== "string") return;
      snapshot.lessons[id] = {
        topicId: lesson.topicId,
        completedAt: finite(lesson.completedAt),
        reviewCount: Math.max(0, finite(lesson.reviewCount)),
      };
    });
  }

  if (isRecord(raw.xpByDate)) {
    Object.entries(raw.xpByDate).forEach(([key, xp]) => {
      if (typeof xp === "number" && Number.isFinite(xp) && xp >= 0) snapshot.xpByDate[key] = xp;
    });
  }

  snapshot.lessonXpAwards = stringArray(raw.lessonXpAwards);
  snapshot.totalXp = Math.max(0, finite(raw.totalXp));
  snapshot.examResults = Array.isArray(raw.examResults)
    ? raw.examResults.filter((result): result is ExamResult => isRecord(result) && typeof result.id === "string").slice(-MAX_EXAMS)
    : [];
  return snapshot;
}

export function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function masteryLevel(score: number): MasteryLevel {
  if (score >= 95) return "Highly demonstrated";
  if (score >= 85) return "Strong";
  if (score >= 70) return "Proficient";
  if (score >= 50) return "Developing";
  if (score >= 30) return "Beginning";
  return "Not understood";
}

function weightedAccuracy(results: boolean[]): number {
  if (!results.length) return 0;
  let weighted = 0;
  let total = 0;
  results.forEach((correct, index) => {
    const weight = index + 1;
    weighted += correct ? weight : 0;
    total += weight;
  });
  return weighted / total;
}

/**
 * Interpretable evidence-weighted mastery, not raw percentage correct.
 * Easy answers have a lower ceiling; independent, varied, delayed recall raises it.
 */
export function calculateMastery(mastery: ObjectiveMastery): number {
  if (!mastery.attempts) return 0;
  const recent = weightedAccuracy(mastery.recentResults.slice(-10));
  const historical = mastery.possibleMarks > 0
    ? mastery.earnedMarks / mastery.possibleMarks
    : mastery.correctAttempts / mastery.attempts;
  const independent = mastery.independentAttempts
    ? mastery.independentCorrect / mastery.independentAttempts
    : 0.35;
  const delayed = mastery.delayedRecallAttempts
    ? mastery.delayedRecallCorrect / mastery.delayedRecallAttempts
    : 0.55;
  const diversity = Math.min(1, mastery.uniqueQuestionIds.length / 5);
  const hintPenalty = Math.min(0.16, (mastery.hintsUsed / mastery.attempts) * 0.05);
  const difficultyFactor = 0.72 + (mastery.lastDifficulty - 1) * 0.07;
  const difficultyAccuracy = historical;
  const evidence = 0.5 + 0.5 * Math.min(1, mastery.attempts / 6);

  const raw =
    recent * 0.30 +
    historical * 0.18 +
    difficultyAccuracy * difficultyFactor * 0.18 +
    independent * 0.14 +
    delayed * 0.12 +
    diversity * 0.08 -
    hintPenalty;
  const averageDifficulty = mastery.lastDifficulty;
  const ceiling = 60 + averageDifficulty * 8 + Math.min(15, mastery.attempts * 1.5);
  return Math.max(0, Math.min(100, Math.round(Math.max(0, raw) * 100 * evidence), Math.round(ceiling)));
}

export function masteryFor(snapshot: LearningSnapshot, objectiveId: string): number {
  const mastery = snapshot.objectives[objectiveId];
  return mastery ? calculateMastery(mastery) : 0;
}

export function retentionEstimate(mastery: ObjectiveMastery, now = Date.now()): number {
  if (!mastery.nextReviewAt) return mastery.attempts ? mastery.correctAttempts / mastery.attempts : 0;
  const interval = Math.max(1, mastery.intervalDays) * DAY;
  const elapsed = Math.max(0, now - (mastery.nextReviewAt - interval));
  return Math.max(0, Math.min(1, Math.exp(-elapsed / (interval * 1.7))));
}

function scheduleReview(
  mastery: ObjectiveMastery,
  correct: boolean,
  hintsUsed: number,
  now: number,
  delayedRecall: boolean
): ObjectiveMastery {
  const next = { ...mastery };
  if (correct) {
    next.successfulRecalls += delayedRecall ? 1 : 0;
    next.reviewStage = Math.min(REVIEW_INTERVALS.length - 1, next.reviewStage + 1);
    const base = REVIEW_INTERVALS[next.reviewStage];
    const adjusted = hintsUsed > 0 ? Math.max(1, base / 2) : base;
    next.intervalDays = adjusted;
    next.nextReviewAt = now + adjusted * DAY;
  } else {
    next.failedRecalls += delayedRecall ? 1 : 0;
    next.reviewStage = Math.max(0, next.reviewStage - 1);
    next.intervalDays = 0;
    next.nextReviewAt = now + 10 * 60 * 1000;
  }
  return next;
}

function xpForAttempt(correct: boolean, difficulty: number, source: LearningSource, partial: number, max: number): number {
  if (max > 0 && partial > 0 && partial < max) return Math.max(2, Math.round((partial / max) * 8));
  if (!correct) return 2;
  const base = 8 + difficulty * 2;
  return base + (source === "revision" || source === "mistake-notebook" ? 4 : source === "exam" ? 2 : 0);
}

function newAttemptId(timestamp: number): string {
  return `attempt-${timestamp}-${Math.random().toString(36).slice(2, 9)}`;
}

export function applyAttempt(snapshot: LearningSnapshot, input: AttemptInput): LearningSnapshot {
  const timestamp = input.timestamp ?? Date.now();
  const hintsUsed = Math.max(0, input.hintsUsed ?? 0);
  const durationMs = Math.max(0, input.durationMs ?? 0);
  const evaluation = evaluateResponse(input.question, input.response);
  const delayedRecall = input.source === "revision" || input.source === "mistake-notebook";
  const current = snapshot.objectives[input.question.objectiveId] ?? emptyMastery(input.question.objectiveId, input.question.topicId);
  const uniqueQuestions = current.uniqueQuestionIds.includes(input.question.id)
    ? current.uniqueQuestionIds
    : [...current.uniqueQuestionIds, input.question.id];

  let mastery: ObjectiveMastery = {
    ...current,
    attempts: current.attempts + 1,
    correctAttempts: current.correctAttempts + (evaluation.correct ? 1 : 0),
    incorrectAttempts: current.incorrectAttempts + (evaluation.correct ? 0 : 1),
    earnedMarks: current.earnedMarks + evaluation.score,
    possibleMarks: current.possibleMarks + evaluation.maxScore,
    independentAttempts: current.independentAttempts + (hintsUsed === 0 ? 1 : 0),
    independentCorrect: current.independentCorrect + (hintsUsed === 0 && evaluation.correct ? 1 : 0),
    recentResults: [...current.recentResults, evaluation.correct].slice(-12),
    hintsUsed: current.hintsUsed + hintsUsed,
    totalTimeMs: current.totalTimeMs + durationMs,
    lastPracticedAt: timestamp,
    uniqueQuestionIds: uniqueQuestions,
    delayedRecallAttempts: current.delayedRecallAttempts + (delayedRecall ? 1 : 0),
    delayedRecallCorrect: current.delayedRecallCorrect + (delayedRecall && evaluation.correct ? 1 : 0),
    lastDifficulty: input.question.difficulty,
  };
  mastery = scheduleReview(mastery, evaluation.correct, hintsUsed, timestamp, delayedRecall);

  const xp = xpForAttempt(evaluation.correct, input.question.difficulty, input.source, evaluation.score, evaluation.maxScore);
  const answer = responseLabel(input.question, input.response);
  const correctAnswer = correctAnswerLabel(input.question);
  const attempt: LearningAttempt = {
    id: newAttemptId(timestamp),
    questionId: input.question.id,
    objectiveId: input.question.objectiveId,
    topicId: input.question.topicId,
    subjectId: input.question.subjectId,
    timestamp,
    source: input.source,
    correct: evaluation.correct,
    partialScore: evaluation.score,
    maxScore: evaluation.maxScore,
    hintsUsed,
    difficulty: input.question.difficulty,
    durationMs,
    answer,
    correctAnswer,
    xp,
    questionType: input.question.type,
    generated: input.question.id.startsWith("generated:"),
    questionPrompt: input.question.prompt,
  };

  const existingMistake = snapshot.mistakes[input.question.id];
  const mistakes = { ...snapshot.mistakes };
  if (!evaluation.correct) {
    mistakes[input.question.id] = {
      questionId: input.question.id,
      objectiveId: input.question.objectiveId,
      topicId: input.question.topicId,
      subjectId: input.question.subjectId,
      firstWrongAt: existingMistake?.firstWrongAt ?? timestamp,
      lastWrongAt: timestamp,
      wrongCount: (existingMistake?.wrongCount ?? 0) + 1,
      lastAnswer: answer,
      resolvedAt: null,
      resolutionAttempts: existingMistake?.resolutionAttempts ?? 0,
      question: input.question,
    };
  } else if (existingMistake && !existingMistake.resolvedAt) {
    mistakes[input.question.id] = {
      ...existingMistake,
      resolvedAt: timestamp,
      resolutionAttempts: existingMistake.resolutionAttempts + 1,
      question: existingMistake.question ?? input.question,
    };
  }

  const key = dateKey(timestamp);
  return {
    ...snapshot,
    objectives: { ...snapshot.objectives, [input.question.objectiveId]: mastery },
    attempts: [...snapshot.attempts, attempt].slice(-MAX_ATTEMPTS),
    mistakes,
    xpByDate: { ...snapshot.xpByDate, [key]: (snapshot.xpByDate[key] ?? 0) + xp },
    totalXp: snapshot.totalXp + xp,
  };
}

export function applyLessonCompletion(snapshot: LearningSnapshot, input: LessonCompletionInput): LearningSnapshot {
  const timestamp = input.timestamp ?? Date.now();
  const existing = snapshot.lessons[input.topicId];
  const objectives = objectivesForTopic(input.topicId);
  const objectiveUpdates: Record<string, ObjectiveMastery> = {};

  objectives.forEach((objective) => {
    const current = snapshot.objectives[objective.id] ?? emptyMastery(objective.id, input.topicId);
    if (!current.nextReviewAt) {
      objectiveUpdates[objective.id] = {
        ...current,
        reviewStage: Math.max(1, current.reviewStage),
        intervalDays: 1,
        nextReviewAt: timestamp + DAY,
      };
    }
  });

  if (existing) {
    return {
      ...snapshot,
      lessons: {
        ...snapshot.lessons,
        [input.topicId]: { ...existing, reviewCount: existing.reviewCount + 1 },
      },
      objectives: { ...snapshot.objectives, ...objectiveUpdates },
    };
  }

  const alreadyAwarded = snapshot.lessonXpAwards.includes(input.topicId);
  const xp = alreadyAwarded ? 0 : 20;
  const key = dateKey(timestamp);
  return {
    ...snapshot,
    lessons: {
      ...snapshot.lessons,
      [input.topicId]: { topicId: input.topicId, completedAt: timestamp, reviewCount: 0 },
    },
    lessonXpAwards: alreadyAwarded ? snapshot.lessonXpAwards : [...snapshot.lessonXpAwards, input.topicId],
    objectives: { ...snapshot.objectives, ...objectiveUpdates },
    xpByDate: { ...snapshot.xpByDate, [key]: (snapshot.xpByDate[key] ?? 0) + xp },
    totalXp: snapshot.totalXp + xp,
  };
}

export function removeLessonCompletion(snapshot: LearningSnapshot, topicId: string): LearningSnapshot {
  if (!snapshot.lessons[topicId]) return snapshot;
  const lessons = { ...snapshot.lessons };
  delete lessons[topicId];
  return { ...snapshot, lessons };
}

export function addExamResult(snapshot: LearningSnapshot, result: ExamResult): LearningSnapshot {
  return {
    ...snapshot,
    examResults: [...snapshot.examResults.filter((item) => item.id !== result.id), result].slice(-MAX_EXAMS),
  };
}

export function calculateStreak(xpByDate: Record<string, number>, now = Date.now()): number {
  const active = new Set(Object.entries(xpByDate).filter(([, xp]) => xp > 0).map(([key]) => key));
  const today = new Date(now);
  let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!active.has(dateKey(cursor.getTime()))) cursor = new Date(cursor.getTime() - DAY);
  if (!active.has(dateKey(cursor.getTime()))) return 0;

  let streak = 0;
  while (active.has(dateKey(cursor.getTime()))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - DAY);
  }
  return streak;
}

export function topicMastery(snapshot: LearningSnapshot, topicId: string): number {
  const objectives = objectivesForTopic(topicId);
  if (!objectives.length) return 0;
  const scores = objectives.map((objective) => masteryFor(snapshot, objective.id));
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

export function subjectMastery(snapshot: LearningSnapshot, subjectId: string): number {
  const topics = ALL_TOPICS.filter((entry) => entry.subject.id === subjectId);
  if (!topics.length) return 0;
  const scores = topics.map(({ topic }) => topicMastery(snapshot, topic.id));
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

export function dueObjectives(snapshot: LearningSnapshot, now = Date.now()): ObjectiveMastery[] {
  return Object.values(snapshot.objectives)
    .filter((mastery) => mastery.nextReviewAt !== null && mastery.nextReviewAt <= now)
    .sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0));
}

export function upcomingObjectives(snapshot: LearningSnapshot, now = Date.now()): ObjectiveMastery[] {
  return Object.values(snapshot.objectives)
    .filter((mastery) => mastery.nextReviewAt !== null && mastery.nextReviewAt > now)
    .sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0));
}

export function weakObjectives(snapshot: LearningSnapshot): ObjectiveMastery[] {
  return Object.values(snapshot.objectives)
    .filter((mastery) => mastery.attempts > 0 && calculateMastery(mastery) < 70)
    .sort((a, b) => calculateMastery(a) - calculateMastery(b));
}

export function unresolvedMistakes(snapshot: LearningSnapshot): MistakeRecord[] {
  return Object.values(snapshot.mistakes)
    .filter((mistake) => !mistake.resolvedAt)
    .sort((a, b) => b.lastWrongAt - a.lastWrongAt);
}

export function buildRecommendations(snapshot: LearningSnapshot, now = Date.now()): Recommendation[] {
  const recommendations: Recommendation[] = [];

  dueObjectives(snapshot, now).forEach((mastery) => {
    const entry = ALL_TOPICS.find(({ topic }) => topic.id === mastery.topicId);
    if (!entry) return;
    const overdueDays = Math.max(0, Math.floor((now - (mastery.nextReviewAt ?? now)) / DAY));
    recommendations.push({
      id: `revision-${mastery.objectiveId}`,
      type: "revision",
      title: entry.topic.title,
      reason: `${overdueDays > 0 ? `${overdueDays} day${overdueDays === 1 ? "" : "s"} overdue` : "Due today"} · retention is ready for a retrieval check.`,
      subjectId: entry.subject.id,
      topicId: entry.topic.id,
      priority: 110 + overdueDays,
      to: `/quiz/${entry.topic.id}?mode=revision`,
    });
  });

  ALL_TOPICS.forEach(({ subject, topic }, index) => {
    const mastery = topicMastery(snapshot, topic.id);
    const attempts = objectivesForTopic(topic.id).reduce(
      (sum, objective) => sum + (snapshot.objectives[objective.id]?.attempts ?? 0),
      0
    );
    const lesson = snapshot.lessons[topic.id];
    const previous = index > 0 ? ALL_TOPICS[index - 1] : undefined;
    const previousWeak = previous && previous.subject.id === subject.id && topicMastery(snapshot, previous.topic.id) < 50;

    if (attempts > 0 && mastery < 50) {
      const target = previousWeak && previous ? previous : { subject, topic };
      recommendations.push({
        id: `lesson-${target.topic.id}`,
        type: "lesson",
        title: target.topic.title,
        reason: previousWeak && previous
          ? `${topic.title} depends on this foundation. Your ${previous.topic.title} mastery is ${topicMastery(snapshot, previous.topic.id)}%.`
          : `Mastery is ${mastery}%. Relearn the core idea, then try a guided question.`,
        subjectId: target.subject.id,
        topicId: target.topic.id,
        priority: 90 - mastery / 10,
        to: `/learn/${target.topic.id}`,
      });
    } else if (attempts > 0 && mastery < 70) {
      recommendations.push({
        id: `practice-${topic.id}`,
        type: "guided-practice",
        title: topic.title,
        reason: `Mastery is ${mastery}%. Guided practice will target the questions you missed.`,
        subjectId: subject.id,
        topicId: topic.id,
        priority: 75 - mastery / 20,
        to: `/quiz/${topic.id}`,
      });
    } else if (attempts > 0 && mastery < 85) {
      recommendations.push({
        id: `independent-${topic.id}`,
        type: "practice",
        title: topic.title,
        reason: `You are ${mastery}% of the way to strong mastery. Independent practice will confirm it.`,
        subjectId: subject.id,
        topicId: topic.id,
        priority: 60,
        to: `/quiz/${topic.id}`,
      });
    } else if (attempts > 0 && mastery >= 85) {
      recommendations.push({
        id: `challenge-${topic.id}`,
        type: "challenge",
        title: topic.title,
        reason: `Mastery is strong at ${mastery}%. Try mixed exam-style questions to keep it durable.`,
        subjectId: subject.id,
        topicId: topic.id,
        priority: 35,
        to: `/exam?subject=${subject.id}`,
      });
    } else if (!lesson) {
      recommendations.push({
        id: `start-${topic.id}`,
        type: "lesson",
        title: topic.title,
        reason: `Next available lesson in ${subject.name}.`,
        subjectId: subject.id,
        topicId: topic.id,
        priority: 15,
        to: `/learn/${topic.id}`,
      });
    }
  });

  const seen = new Set<string>();
  return recommendations
    .sort((a, b) => b.priority - a.priority)
    .filter((recommendation) => {
      if (seen.has(recommendation.topicId)) return false;
      seen.add(recommendation.topicId);
      return true;
    })
    .slice(0, 8);
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: number;
  target: number;
}

export function buildAchievements(snapshot: LearningSnapshot, now = Date.now()): Achievement[] {
  const correct = snapshot.attempts.filter((attempt) => attempt.correct).length;
  const strongObjectives = Object.values(snapshot.objectives).filter((mastery) => calculateMastery(mastery) >= 85).length;
  const streak = calculateStreak(snapshot.xpByDate, now);
  const lessonCount = Object.keys(snapshot.lessons).length;
  const definitions = [
    { id: "first-lesson", title: "First steps", description: "Complete your first lesson", value: lessonCount, target: 1 },
    { id: "ten-correct", title: "Getting sharper", description: "Answer 10 questions correctly", value: correct, target: 10 },
    { id: "hundred-xp", title: "Momentum", description: "Earn 100 XP", value: snapshot.totalXp, target: 100 },
    { id: "three-day", title: "Consistent", description: "Learn on 3 consecutive days", value: streak, target: 3 },
    { id: "strong-five", title: "Deep understanding", description: "Reach strong mastery in 5 objectives", value: strongObjectives, target: 5 },
    { id: "first-exam", title: "Exam ready", description: "Complete a mock examination", value: snapshot.examResults.length, target: 1 },
  ];
  return definitions.map((definition) => ({
    id: definition.id,
    title: definition.title,
    description: definition.description,
    earned: definition.value >= definition.target,
    progress: Math.min(definition.value, definition.target),
    target: definition.target,
  }));
}
