import { ALL_TOPICS } from "../../data/curriculum";
import type { AssessmentQuestion, QuestionResponse } from "../../data/curriculum-registry";
import { evaluateResponse, correctAnswerLabel, responseLabel } from "../../lib/assessment/evaluator";
import {
  aggregateSkillEstimate,
  estimateMastery,
  updateSkillState,
  type SkillState,
} from "../../domain/learning/model";
import {
  dueSkills,
  rankLearningCandidates,
  LEARNING_POLICY_VERSION,
  type PolicyDecisionRecord,
} from "../../domain/learning/policy";
import {
  findSkill,
  migrateLegacyObjectiveId,
  skillsForTopic,
  type SkillDefinition,
} from "../../domain/learning/skills";

export const LEARNING_SNAPSHOT_SCHEMA = 2 as const;
export const LEARNING_EVENT_SCHEMA = 1 as const;
export const EVALUATOR_VERSION = "deterministic-v1" as const;

export type LearningSource = "lesson" | "quiz" | "revision" | "exam" | "mistake-notebook";
export type MasteryLevel = "Not demonstrated" | "Emerging" | "Developing" | "Secure" | "Robust";

export interface LearningAttempt {
  id: string;
  questionId: string;
  skillId: string;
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
  questionType?: AssessmentQuestion["type"];
  generated?: boolean;
  /** Prompt snapshot used to avoid repeating recently seen generated content. */
  questionPrompt?: string;
  policyVersion: string;
  policyDecision?: PolicyDecisionRecord;
}

export interface MistakeRecord {
  questionId: string;
  skillId: string;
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
  questions?: AssessmentQuestion[];
}

export interface AssessmentLearningEvent {
  /** Version of the canonical event contract, independent of projections. */
  schemaVersion: typeof LEARNING_EVENT_SCHEMA;
  id: string;
  type: "assessment";
  timestamp: number;
  policyVersion: string;
  evaluatorVersion: typeof EVALUATOR_VERSION;
  questionId: string;
  skillId: string;
  topicId: string;
  subjectId: string;
  questionType: AssessmentQuestion["type"];
  generated: boolean;
  questionPrompt: string;
  answer: string;
  correctAnswer: string;
  score: number;
  maxScore: number;
  correct: boolean;
  hintsUsed: number;
  difficulty: number;
  durationMs: number;
  source: LearningSource;
  /** Present for new evidence so the deterministic result can be audited. */
  question?: AssessmentQuestion;
  response?: QuestionResponse | null;
  policyDecision?: PolicyDecisionRecord;
}

export interface LessonLearningEvent {
  schemaVersion: typeof LEARNING_EVENT_SCHEMA;
  id: string;
  type: "lesson";
  timestamp: number;
  topicId: string;
  action: "completed" | "reopened";
}

export interface ExamLearningEvent {
  schemaVersion: typeof LEARNING_EVENT_SCHEMA;
  id: string;
  type: "exam";
  timestamp: number;
  result: ExamResult;
}

export type LearningEvent = AssessmentLearningEvent | LessonLearningEvent | ExamLearningEvent;

export interface LearningSnapshot {
  schemaVersion: typeof LEARNING_SNAPSHOT_SCHEMA;
  /** Canonical event history; all learning projections can be rebuilt from it. */
  events: LearningEvent[];
  /** Per-skill Bayesian acquisition and half-life retention state. */
  skills: Record<string, SkillState>;
  /** Derived projections retained for fast UI reads and export. */
  attempts: LearningAttempt[];
  policyDecisions: PolicyDecisionRecord[];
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
  policyVersion?: string;
  policyDecision?: PolicyDecisionRecord;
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
  skillId: string;
  priority: number;
  to: string;
  policyVersion: string;
  expectedGain: number;
  evidence: {
    successProbability: number;
    recallProbability: number;
    confidence: number;
    confidenceLabel: "insufficient" | "low" | "moderate" | "high";
    evidenceCount: number;
    unmetPrerequisiteIds: string[];
  };
}

const DAY = 86_400_000;
const MAX_PROJECTED_ATTEMPTS = 2_000;
const MAX_PROJECTED_POLICY_DECISIONS = 200;
const MAX_EXAMS = 20;

export function emptyLearningSnapshot(): LearningSnapshot {
  return {
    schemaVersion: LEARNING_SNAPSHOT_SCHEMA,
    events: [],
    skills: {},
    attempts: [],
    policyDecisions: [],
    mistakes: {},
    lessons: {},
    lessonXpAwards: [],
    xpByDate: {},
    totalXp: 0,
    examResults: [],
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

/** New questions carry skillId. Legacy snapshots may still carry objectiveId. */
export function questionSkillId(question: Partial<AssessmentQuestion> & { objectiveId?: string }): string {
  const candidate = typeof question.skillId === "string" && question.skillId
    ? question.skillId
    : typeof question.objectiveId === "string"
      ? question.objectiveId
      : "";
  return findSkill(candidate)?.id ?? migrateLegacyObjectiveId(candidate) ?? "";
}

export function dateKey(timestamp: number): string {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function newId(prefix: string, timestamp: number): string {
  return `${prefix}-${timestamp}-${Math.random().toString(36).slice(2, 9)}`;
}

function xpForAttempt(
  correct: boolean,
  difficulty: number,
  source: LearningSource,
  partial: number,
  max: number
): number {
  if (max > 0 && partial > 0 && partial < max) return Math.max(2, Math.round((partial / max) * 8));
  if (!correct) return 2;
  const base = 8 + difficulty * 2;
  return base + (source === "revision" || source === "mistake-notebook" ? 4 : source === "exam" ? 2 : 0);
}

function projectAssessment(
  snapshot: LearningSnapshot,
  event: AssessmentLearningEvent
): LearningSnapshot {
  const skillId = event.skillId || questionSkillId(event.question ?? {});
  const skill = findSkill(skillId);
  // Direct replay callers can supply malformed runtime data even though the
  // TypeScript contract is narrower. Unknown skills never create state.
  if (!skill) return snapshot;
  const state = updateSkillState(snapshot.skills[skillId], {
    skillId,
    questionId: event.questionId,
    difficulty: event.difficulty,
    score: event.score,
    maxScore: event.maxScore,
    hintsUsed: event.hintsUsed,
    timestamp: event.timestamp,
  });
  const attempt: LearningAttempt = {
    id: event.id,
    questionId: event.questionId,
    skillId,
    topicId: event.topicId,
    subjectId: event.subjectId,
    timestamp: event.timestamp,
    source: event.source,
    correct: event.correct,
    partialScore: event.score,
    maxScore: event.maxScore,
    hintsUsed: event.hintsUsed,
    difficulty: event.difficulty,
    durationMs: event.durationMs,
    answer: event.answer,
    correctAnswer: event.correctAnswer,
    xp: xpForAttempt(event.correct, event.difficulty, event.source, event.score, event.maxScore),
    questionType: event.questionType,
    generated: event.generated,
    questionPrompt: event.questionPrompt,
    policyVersion: event.policyVersion,
    ...(event.policyDecision ? { policyDecision: event.policyDecision } : {}),
  };

  const existingMistake = snapshot.mistakes[event.questionId];
  const mistakes = { ...snapshot.mistakes };
  if (!event.correct) {
    mistakes[event.questionId] = {
      questionId: event.questionId,
      skillId,
      topicId: event.topicId,
      subjectId: event.subjectId,
      firstWrongAt: existingMistake?.firstWrongAt ?? event.timestamp,
      lastWrongAt: event.timestamp,
      wrongCount: (existingMistake?.wrongCount ?? 0) + 1,
      lastAnswer: event.answer,
      resolvedAt: null,
      resolutionAttempts: existingMistake?.resolutionAttempts ?? 0,
      ...(event.question ? { question: event.question } : existingMistake?.question ? { question: existingMistake.question } : {}),
    };
  } else if (existingMistake && !existingMistake.resolvedAt) {
    mistakes[event.questionId] = {
      ...existingMistake,
      resolvedAt: event.timestamp,
      resolutionAttempts: existingMistake.resolutionAttempts + 1,
      ...(existingMistake.question ?? event.question ? { question: existingMistake.question ?? event.question } : {}),
    };
  }

  const key = dateKey(event.timestamp);
  const policyDecisions = event.policyDecision
    && !snapshot.policyDecisions.some((decision) => decision.id === event.policyDecision?.id)
    ? [...snapshot.policyDecisions, event.policyDecision].slice(-MAX_PROJECTED_POLICY_DECISIONS)
    : snapshot.policyDecisions;
  return {
    ...snapshot,
    skills: { ...snapshot.skills, [skillId]: state },
    attempts: [...snapshot.attempts, attempt].slice(-MAX_PROJECTED_ATTEMPTS),
    policyDecisions,
    mistakes,
    xpByDate: { ...snapshot.xpByDate, [key]: (snapshot.xpByDate[key] ?? 0) + attempt.xp },
    totalXp: snapshot.totalXp + attempt.xp,
  };
}

function projectLesson(
  snapshot: LearningSnapshot,
  event: LessonLearningEvent
): LearningSnapshot {
  if (event.action === "reopened") {
    const lessons = { ...snapshot.lessons };
    delete lessons[event.topicId];
    return { ...snapshot, lessons };
  }
  const existing = snapshot.lessons[event.topicId];
  if (existing) {
    return {
      ...snapshot,
      lessons: {
        ...snapshot.lessons,
        [event.topicId]: { ...existing, reviewCount: existing.reviewCount + 1 },
      },
    };
  }
  const alreadyAwarded = snapshot.lessonXpAwards.includes(event.topicId);
  const xp = alreadyAwarded ? 0 : 20;
  const key = dateKey(event.timestamp);
  return {
    ...snapshot,
    lessons: {
      ...snapshot.lessons,
      [event.topicId]: { topicId: event.topicId, completedAt: event.timestamp, reviewCount: 0 },
    },
    lessonXpAwards: alreadyAwarded ? snapshot.lessonXpAwards : [...snapshot.lessonXpAwards, event.topicId],
    xpByDate: { ...snapshot.xpByDate, [key]: (snapshot.xpByDate[key] ?? 0) + xp },
    totalXp: snapshot.totalXp + xp,
  };
}

/** Deterministic projection. Calling this twice with the same events is safe. */
export function projectLearningEvents(events: LearningEvent[]): LearningSnapshot {
  let snapshot = emptyLearningSnapshot();
  const canonicalEvents: LearningEvent[] = [];
  const seenEventIds = new Set<string>();
  for (const event of events) {
    // Event IDs are idempotency keys. A duplicated delivery cannot double-count
    // evidence, while the first canonical occurrence remains replayable.
    if (seenEventIds.has(event.id)) continue;
    seenEventIds.add(event.id);
    canonicalEvents.push(event);
    if (event.type === "assessment") snapshot = projectAssessment(snapshot, event);
    else if (event.type === "lesson") snapshot = projectLesson(snapshot, event);
    else if (event.type === "exam") {
      snapshot = {
        ...snapshot,
        examResults: [...snapshot.examResults.filter((item) => item.id !== event.result.id), event.result].slice(-MAX_EXAMS),
      };
    }
  }
  // Canonical history is append-only. Projection lists may be bounded for
  // rendering, but replaying the same events must not discard old evidence.
  snapshot.events = canonicalEvents;
  return snapshot;
}

function normalizeEvent(value: unknown): LearningEvent | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.type !== "string") return null;
  // Missing schemaVersion is the pre-envelope v2 representation and is
  // migrated to event schema 1. Unknown future event contracts fail closed
  // instead of being interpreted with potentially different semantics.
  if (value.schemaVersion !== undefined && value.schemaVersion !== LEARNING_EVENT_SCHEMA) return null;
  if (value.type === "assessment") {
    const skillId = typeof value.skillId === "string"
      ? findSkill(value.skillId)?.id ?? migrateLegacyObjectiveId(value.skillId)
      : null;
    if (!skillId || typeof value.questionId !== "string" || typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
    const maxScore = Math.max(0, finite(value.maxScore));
    const score = Math.max(0, Math.min(maxScore, finite(value.score)));
    const questionTypes = ["multiple-choice", "multiple-select", "true-false", "numeric", "short-text", "matching", "ordering"];
    return {
      schemaVersion: LEARNING_EVENT_SCHEMA,
      id: value.id,
      type: "assessment",
      timestamp: value.timestamp,
      policyVersion: typeof value.policyVersion === "string" ? value.policyVersion : "migrated-v1",
      evaluatorVersion: EVALUATOR_VERSION,
      questionId: value.questionId,
      skillId,
      topicId: typeof value.topicId === "string" ? value.topicId : findSkill(skillId)?.topicId ?? "",
      subjectId: typeof value.subjectId === "string" ? value.subjectId : findSkill(skillId)?.subjectId ?? "",
      questionType: typeof value.questionType === "string" && questionTypes.includes(value.questionType)
        ? value.questionType as AssessmentQuestion["type"]
        : "multiple-choice",
      generated: Boolean(value.generated),
      questionPrompt: typeof value.questionPrompt === "string" ? value.questionPrompt : "Saved assessment",
      answer: typeof value.answer === "string" ? value.answer : "No answer",
      correctAnswer: typeof value.correctAnswer === "string" ? value.correctAnswer : "",
      score,
      maxScore,
      correct: typeof value.correct === "boolean" ? value.correct : maxScore > 0 && score === maxScore,
      hintsUsed: Math.max(0, finite(value.hintsUsed)),
      difficulty: Math.max(1, Math.min(5, finite(value.difficulty, 1))),
      durationMs: Math.max(0, finite(value.durationMs)),
      source: ["lesson", "quiz", "revision", "exam", "mistake-notebook"].includes(String(value.source))
        ? value.source as LearningSource
        : "quiz",
      ...(isRecord(value.question) ? { question: value.question as unknown as AssessmentQuestion } : {}),
      ...(value.response === null || isRecord(value.response)
        ? { response: value.response as QuestionResponse | null }
        : {}),
      ...(isRecord(value.policyDecision) && typeof value.policyDecision.id === "string"
        ? { policyDecision: value.policyDecision as unknown as PolicyDecisionRecord }
        : {}),
    };
  }
  if (value.type === "lesson") {
    if (typeof value.topicId !== "string" || typeof value.timestamp !== "number" || !Number.isFinite(value.timestamp)) return null;
    return {
      schemaVersion: LEARNING_EVENT_SCHEMA,
      id: value.id,
      type: "lesson",
      timestamp: value.timestamp,
      topicId: value.topicId,
      action: value.action === "reopened" ? "reopened" : "completed",
    };
  }
  if (value.type === "exam" && isRecord(value.result) && typeof value.result.id === "string") {
    return {
      schemaVersion: LEARNING_EVENT_SCHEMA,
      id: value.id,
      type: "exam",
      timestamp: finite(value.timestamp),
      result: value.result as unknown as ExamResult,
    };
  }
  return null;
}

function questionForMigration(
  attempt: Record<string, unknown>,
  mistake: Record<string, unknown> | undefined
): AssessmentQuestion | undefined {
  const candidates = [attempt.question, mistake?.question];
  for (const candidate of candidates) {
    if (isRecord(candidate) && typeof candidate.id === "string" && typeof candidate.prompt === "string") {
      return candidate as unknown as AssessmentQuestion;
    }
  }
  return undefined;
}

function eventFromLegacyAttempt(
  value: unknown,
  rawMistakes: Record<string, unknown>
): AssessmentLearningEvent | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.questionId !== "string") return null;
  const objectiveId = typeof value.objectiveId === "string" ? value.objectiveId : "";
  const skillId = findSkill(typeof value.skillId === "string" ? value.skillId : "")?.id
    ?? migrateLegacyObjectiveId(objectiveId)
    ?? "";
  const skill = findSkill(skillId);
  if (!skill) return null;
  const timestamp = finite(value.timestamp);
  const maxScore = Math.max(0, finite(value.maxScore));
  const score = Math.max(0, Math.min(maxScore, finite(value.partialScore)));
  const mistake = isRecord(rawMistakes[value.questionId]) ? rawMistakes[value.questionId] as Record<string, unknown> : undefined;
  const question = questionForMigration(value, mistake);
  return {
    schemaVersion: LEARNING_EVENT_SCHEMA,
    id: value.id,
    type: "assessment",
    timestamp,
    policyVersion: "migrated-v1",
    evaluatorVersion: EVALUATOR_VERSION,
    questionId: value.questionId,
    skillId,
    topicId: typeof value.topicId === "string" ? value.topicId : skill.topicId,
    subjectId: typeof value.subjectId === "string" ? value.subjectId : skill.subjectId,
    questionType: typeof value.questionType === "string" ? value.questionType as AssessmentQuestion["type"] : "multiple-choice",
    generated: Boolean(value.generated),
    questionPrompt: typeof value.questionPrompt === "string" ? value.questionPrompt : "Migrated assessment",
    answer: typeof value.answer === "string" ? value.answer : "No answer",
    correctAnswer: typeof value.correctAnswer === "string" ? value.correctAnswer : "",
    score,
    maxScore,
    correct: typeof value.correct === "boolean" ? value.correct : maxScore > 0 && score === maxScore,
    hintsUsed: Math.max(0, finite(value.hintsUsed)),
    difficulty: Math.max(1, Math.min(5, finite(value.difficulty, 1))),
    durationMs: Math.max(0, finite(value.durationMs)),
    source: ["lesson", "quiz", "revision", "exam", "mistake-notebook"].includes(String(value.source))
      ? value.source as LearningSource
      : "quiz",
    ...(question ? { question } : {}),
  };
}

/**
 * v2 records are rebuilt from their canonical events. v1 records are migrated
 * into evidence events; arbitrary legacy mastery percentages are deliberately
 * discarded and recomputed by the new acquisition/retention models.
 */
export function normalizeLearningSnapshot(value: unknown): LearningSnapshot {
  if (!isRecord(value)) return emptyLearningSnapshot();
  const raw = value as Record<string, unknown>;
  if (typeof raw.schemaVersion === "number" && raw.schemaVersion > LEARNING_SNAPSHOT_SCHEMA) {
    return emptyLearningSnapshot();
  }
  const rawMistakes = isRecord(raw.mistakes) ? raw.mistakes : {};
  let events: LearningEvent[] = [];

  if (Array.isArray(raw.events)) {
    events = raw.events.map(normalizeEvent).filter((event): event is LearningEvent => Boolean(event));
  } else {
    const attempts = Array.isArray(raw.attempts) ? raw.attempts : [];
    events = attempts
      .map((attempt) => eventFromLegacyAttempt(attempt, rawMistakes))
      .filter((event): event is AssessmentLearningEvent => Boolean(event));
    if (isRecord(raw.lessons)) {
      Object.values(raw.lessons).forEach((lesson) => {
        if (!isRecord(lesson) || typeof lesson.topicId !== "string") return;
        events.push({
          schemaVersion: LEARNING_EVENT_SCHEMA,
          id: `migrated-lesson-${lesson.topicId}`,
          type: "lesson",
          timestamp: finite(lesson.completedAt),
          topicId: lesson.topicId,
          action: "completed",
        });
      });
    }
    if (Array.isArray(raw.examResults)) {
      raw.examResults.forEach((result) => {
        if (!isRecord(result) || typeof result.id !== "string") return;
        events.push({
          schemaVersion: LEARNING_EVENT_SCHEMA,
          id: `migrated-exam-${result.id}`,
          type: "exam",
          timestamp: finite(result.finishedAt),
          result: result as unknown as ExamResult,
        });
      });
    }
    events.sort((a, b) => a.timestamp - b.timestamp);
  }

  const snapshot = projectLearningEvents(events);

  // Preserve legacy mistakes that have no corresponding attempt in the
  // retained attempt window. New mistakes are always derived from events.
  if (!Array.isArray(raw.events)) {
    Object.entries(rawMistakes).forEach(([id, value]) => {
      if (snapshot.mistakes[id] || !isRecord(value) || typeof value.questionId !== "string") return;
      const skillId = migrateLegacyObjectiveId(typeof value.objectiveId === "string" ? value.objectiveId : "")
        ?? (typeof value.skillId === "string" ? findSkill(value.skillId)?.id : null);
      if (!skillId) return;
      const skill = findSkill(skillId)!;
      snapshot.mistakes[id] = {
        questionId: value.questionId,
        skillId,
        topicId: typeof value.topicId === "string" ? value.topicId : skill.topicId,
        subjectId: typeof value.subjectId === "string" ? value.subjectId : skill.subjectId,
        firstWrongAt: finite(value.firstWrongAt),
        lastWrongAt: finite(value.lastWrongAt),
        wrongCount: Math.max(1, finite(value.wrongCount, 1)),
        lastAnswer: typeof value.lastAnswer === "string" ? value.lastAnswer : "No answer",
        resolvedAt: typeof value.resolvedAt === "number" ? value.resolvedAt : null,
        resolutionAttempts: Math.max(0, finite(value.resolutionAttempts)),
        ...(isRecord(value.question) ? { question: value.question as unknown as AssessmentQuestion } : {}),
      };
    });
  }
  return snapshot;
}

export function masteryLevel(probability: number): MasteryLevel {
  if (probability >= 0.95) return "Robust";
  if (probability >= 0.8) return "Secure";
  if (probability >= 0.55) return "Developing";
  if (probability > 0) return "Emerging";
  return "Not demonstrated";
}

/** Returns probability of independent success on a medium-difficulty item. */
export function calculateMastery(state: SkillState | undefined, now = Date.now()): number {
  return Math.round(estimateMastery(state, now).probability * 100);
}

export function masteryFor(snapshot: LearningSnapshot, skillId: string, now = Date.now()): number {
  return calculateMastery(snapshot.skills[skillId], now);
}

export function retentionEstimate(state: SkillState | undefined, now = Date.now()): number {
  return estimateMastery(state, now).retrievability;
}

export function applyAttempt(snapshot: LearningSnapshot, input: AttemptInput): LearningSnapshot {
  const timestamp = input.timestamp ?? Date.now();
  const hintsUsed = Math.max(0, input.hintsUsed ?? 0);
  const durationMs = Math.max(0, input.durationMs ?? 0);
  const evaluation = evaluateResponse(input.question, input.response);
  const skillId = questionSkillId(input.question);
  if (!findSkill(skillId)) throw new Error(`Assessment question ${input.question.id} has no authored skill target.`);
  const event: AssessmentLearningEvent = {
    schemaVersion: LEARNING_EVENT_SCHEMA,
    id: newId("attempt", timestamp),
    type: "assessment",
    timestamp,
    policyVersion: input.policyVersion ?? LEARNING_POLICY_VERSION,
    evaluatorVersion: EVALUATOR_VERSION,
    questionId: input.question.id,
    skillId,
    topicId: input.question.topicId,
    subjectId: input.question.subjectId,
    questionType: input.question.type,
    generated: input.question.id.startsWith("generated:"),
    questionPrompt: input.question.prompt,
    answer: responseLabel(input.question, input.response),
    correctAnswer: correctAnswerLabel(input.question),
    score: evaluation.score,
    maxScore: evaluation.maxScore,
    correct: evaluation.correct,
    hintsUsed,
    difficulty: input.question.difficulty,
    durationMs,
    source: input.source,
    question: input.question,
    response: input.response,
    ...(input.policyDecision ?? input.question.policyDecision
      ? { policyDecision: input.policyDecision ?? input.question.policyDecision }
      : {}),
  };
  const projected = projectAssessment(snapshot, event);
  return { ...projected, events: [...snapshot.events, event] };
}

export function applyLessonCompletion(
  snapshot: LearningSnapshot,
  input: LessonCompletionInput
): LearningSnapshot {
  const event: LessonLearningEvent = {
    schemaVersion: LEARNING_EVENT_SCHEMA,
    id: newId("lesson", input.timestamp ?? Date.now()),
    type: "lesson",
    timestamp: input.timestamp ?? Date.now(),
    topicId: input.topicId,
    action: "completed",
  };
  const projected = projectLesson(snapshot, event);
  return { ...projected, events: [...snapshot.events, event] };
}

export function removeLessonCompletion(snapshot: LearningSnapshot, topicId: string): LearningSnapshot {
  if (!snapshot.lessons[topicId]) return snapshot;
  const event: LessonLearningEvent = {
    schemaVersion: LEARNING_EVENT_SCHEMA,
    id: newId("lesson-reopened", Date.now()),
    type: "lesson",
    timestamp: Date.now(),
    topicId,
    action: "reopened",
  };
  const projected = projectLesson(snapshot, event);
  return { ...projected, events: [...snapshot.events, event] };
}

export function addExamResult(snapshot: LearningSnapshot, result: ExamResult): LearningSnapshot {
  const event: ExamLearningEvent = {
    schemaVersion: LEARNING_EVENT_SCHEMA,
    id: `exam-event-${result.id}`,
    type: "exam",
    timestamp: result.finishedAt,
    result,
  };
  const projected = {
    ...snapshot,
    examResults: [...snapshot.examResults.filter((item) => item.id !== result.id), result].slice(-MAX_EXAMS),
  };
  return { ...projected, events: [...snapshot.events, event] };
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

export function topicMastery(snapshot: LearningSnapshot, topicId: string, now = Date.now()): number {
  const states = skillsForTopic(topicId).map((skill) => snapshot.skills[skill.id]);
  return Math.round(aggregateSkillEstimate(states, now).probability * 100);
}

export function subjectMastery(snapshot: LearningSnapshot, subjectId: string, now = Date.now()): number {
  const skills = ALL_TOPICS.filter((entry) => entry.subject.id === subjectId)
    .flatMap(({ topic }) => skillsForTopic(topic.id));
  return Math.round(aggregateSkillEstimate(skills.map((skill) => snapshot.skills[skill.id]), now).probability * 100);
}

export function dueSkillStates(snapshot: LearningSnapshot, now = Date.now()): SkillState[] {
  return dueSkills(snapshot.skills, now).map(({ skill }) => snapshot.skills[skill.id]).filter(Boolean);
}

export function upcomingSkillStates(snapshot: LearningSnapshot, now = Date.now()): SkillState[] {
  return Object.values(snapshot.skills)
    .filter((state) => state.nextReviewAt !== null && state.nextReviewAt > now)
    .sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0));
}

export function weakSkillStates(snapshot: LearningSnapshot, now = Date.now()): SkillState[] {
  return Object.values(snapshot.skills)
    .filter((state) => state.evidenceCount > 0 && estimateMastery(state, now).probability < 0.7)
    .sort((a, b) => estimateMastery(a, now).probability - estimateMastery(b, now).probability);
}

export function unresolvedMistakes(snapshot: LearningSnapshot): MistakeRecord[] {
  return Object.values(snapshot.mistakes)
    .filter((mistake) => !mistake.resolvedAt)
    .sort((a, b) => b.lastWrongAt - a.lastWrongAt);
}

export function buildRecommendations(snapshot: LearningSnapshot, now = Date.now()): Recommendation[] {
  const candidates = rankLearningCandidates({ states: snapshot.skills, now, seed: "home" });
  const seenTopics = new Set<string>();
  const recommendations: Recommendation[] = [];
  for (const candidate of candidates) {
    if (seenTopics.has(candidate.topicId)) continue;
    seenTopics.add(candidate.topicId);
    recommendations.push({
      id: candidate.id,
      type: candidate.type,
      title: candidate.title,
      reason: candidate.reason,
      subjectId: candidate.subjectId,
      topicId: candidate.topicId,
      skillId: candidate.skillId,
      priority: candidate.priority,
      to: candidate.to,
      policyVersion: candidate.policyVersion,
      expectedGain: candidate.evidence.expectedGain,
      evidence: {
        successProbability: candidate.evidence.successProbability,
        recallProbability: candidate.evidence.recallProbability,
        confidence: candidate.evidence.confidence,
        confidenceLabel: candidate.evidence.confidenceLabel,
        evidenceCount: candidate.evidence.evidenceCount,
        unmetPrerequisiteIds: candidate.evidence.unmetPrerequisiteIds,
      },
    });
    if (recommendations.length >= 8) break;
  }
  return recommendations;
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
  const secureSkills = Object.values(snapshot.skills)
    .filter((state) => ["secure", "robust"].includes(estimateMastery(state, now).level)).length;
  const streak = calculateStreak(snapshot.xpByDate, now);
  const lessonCount = Object.keys(snapshot.lessons).length;
  const definitions = [
    { id: "first-lesson", title: "First steps", description: "Complete your first lesson", value: lessonCount, target: 1 },
    { id: "ten-correct", title: "Getting sharper", description: "Answer 10 questions correctly", value: correct, target: 10 },
    { id: "hundred-xp", title: "Momentum", description: "Earn 100 XP", value: snapshot.totalXp, target: 100 },
    { id: "three-day", title: "Consistent", description: "Learn on 3 consecutive days", value: streak, target: 3 },
    { id: "strong-five", title: "Deep understanding", description: "Reach secure evidence in 5 skills", value: secureSkills, target: 5 },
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

/** Human-readable skill evidence used by analytics and recommendation cards. */
export function describeSkillState(state: SkillState | undefined, now = Date.now()) {
  const estimate = estimateMastery(state, now);
  return {
    ...estimate,
    label: state ? estimate.level : "Not demonstrated",
    skill: state ? findSkill(state.skillId) : undefined,
  };
}

/** Re-evaluates an event with the current deterministic evaluator for audit tests. */
export function verifyAssessmentEvent(event: AssessmentLearningEvent): boolean {
  if (!event.question || !("response" in event)) return true;
  const evaluation = evaluateResponse(event.question, event.response ?? null);
  return evaluation.score === event.score
    && evaluation.maxScore === event.maxScore
    && evaluation.correct === event.correct;
}