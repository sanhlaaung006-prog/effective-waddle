import { findSkill, SKILLS, type SkillDefinition, type SkillEvidenceLevel } from "./skills";

/**
 * Learner model v2.
 *
 * Two deliberately separate estimates are maintained:
 * - acquisition: a one-dimensional Bayesian item-response estimate of a
 *   learner's latent ability, with uncertainty (not a weighted quiz score);
 * - retention: an individual half-life memory model for that skill.
 *
 * Assessment evidence updates acquisition. The time since the previous
 * independent recall updates retention. Neither estimate treats lesson
 * completion as demonstrated ability.
 */

export const LEARNER_MODEL_VERSION = "bayesian-irt-halflife-v1" as const;
export const DEFAULT_REVIEW_TARGET = 0.85;
const DAY = 86_400_000;
const INITIAL_VARIANCE = 1.21;
const MIN_VARIANCE = 0.08;
const MAX_VARIANCE = 2.25;

export interface SkillState {
  skillId: string;
  /** Latent ability mean. Probability estimates are sigmoid-transformed. */
  theta: number;
  /** Posterior variance; drives the uncertainty interval and confidence label. */
  variance: number;
  evidenceCount: number;
  independentEvidence: number;
  hintsUsed: number;
  earnedMarks: number;
  possibleMarks: number;
  correctAttempts: number;
  incorrectAttempts: number;
  /** Highest item difficulty answered correctly without hints. */
  demonstratedDifficulty: number;
  lastEvidenceAt: number | null;
  halfLifeDays: number;
  nextReviewAt: number | null;
  successfulRecalls: number;
  failedRecalls: number;
  delayedRecallAttempts: number;
  delayedRecallCorrect: number;
  distinctQuestionIds: string[];
  lastQuestionId: string | null;
}

export interface AssessmentEvidence {
  skillId: string;
  questionId: string;
  difficulty: number;
  score: number;
  maxScore: number;
  hintsUsed: number;
  timestamp: number;
}

export interface MasteryEstimate {
  skillId: string;
  /** Probability of independent success on a medium-difficulty task, 0–1. */
  probability: number;
  /** Probability that the skill can be retrieved successfully now, 0–1. */
  recallProbability: number;
  /** Bayesian 95% interval for latent success probability. */
  interval: [number, number];
  /** 0–1, derived from interval width and evidence count. */
  confidence: number;
  confidenceLabel: "insufficient" | "low" | "moderate" | "high";
  evidenceCount: number;
  independentEvidence: number;
  level: SkillEvidenceLevel;
  retrievability: number;
  halfLifeDays: number;
  nextReviewAt: number | null;
}

export function sigmoid(value: number): number {
  if (value >= 0) {
    const z = Math.exp(-value);
    return 1 / (1 + z);
  }
  const z = Math.exp(value);
  return z / (1 + z);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function emptySkillState(skillId: string): SkillState {
  return {
    skillId,
    // Before evidence the UI reports "not started", not a made-up probability.
    // Once evidence exists, an uncertain neutral prior avoids both overclaiming
    // mastery and making early success look like a low weighted quiz score.
    theta: 0,
    variance: INITIAL_VARIANCE,
    evidenceCount: 0,
    independentEvidence: 0,
    hintsUsed: 0,
    earnedMarks: 0,
    possibleMarks: 0,
    correctAttempts: 0,
    incorrectAttempts: 0,
    demonstratedDifficulty: 0,
    lastEvidenceAt: null,
    halfLifeDays: 1,
    nextReviewAt: null,
    successfulRecalls: 0,
    failedRecalls: 0,
    delayedRecallAttempts: 0,
    delayedRecallCorrect: 0,
    distinctQuestionIds: [],
    lastQuestionId: null,
  };
}

/**
 * One-dimensional Bayesian item-response update with time-based process noise.
 * Hints and repeated copies reduce evidence weight rather than silently
 * counting as equivalent independent demonstrations.
 */
export function updateSkillState(
  current: SkillState | undefined,
  evidence: AssessmentEvidence
): SkillState {
  const base = current?.skillId === evidence.skillId ? current : emptySkillState(evidence.skillId);
  const elapsedDays = base.lastEvidenceAt === null
    ? 0
    : Math.max(0, evidence.timestamp - base.lastEvidenceAt) / DAY;
  const scoreFraction = evidence.maxScore > 0 ? clamp(evidence.score / evidence.maxScore, 0, 1) : 0;
  const correct = scoreFraction >= 0.999;
  const independent = evidence.hintsUsed === 0;
  const repeatedQuestion = base.distinctQuestionIds.includes(evidence.questionId);
  const hintWeight = independent ? 1 : 0.35;
  const repeatWeight = repeatedQuestion ? 0.4 : 1;
  const evidenceWeight = hintWeight * repeatWeight;

  const priorMean = base.theta;
  const priorVariance = clamp(
    base.variance + elapsedDays * 0.015,
    MIN_VARIANCE,
    MAX_VARIANCE
  );
  const difficulty = clamp(evidence.difficulty, 1, 5);
  const itemLocation = (difficulty - 3) * 0.7;
  const successProbability = sigmoid(priorMean - itemLocation);
  // Laplace/Newton step for a one-parameter logistic IRT model. Evidence
  // weight scales both the score residual and item information, so hints and
  // repeated copies move the posterior less without becoming zero evidence.
  const itemInformation = Math.max(0.01, successProbability * (1 - successProbability));
  const posteriorVariance = 1 / (1 / priorVariance + evidenceWeight * itemInformation);
  const theta = clamp(
    priorMean + posteriorVariance * evidenceWeight * (scoreFraction - successProbability),
    -4.5,
    4.5
  );
  const variance = clamp(posteriorVariance, MIN_VARIANCE, MAX_VARIANCE);

  const next: SkillState = {
    ...base,
    theta,
    variance,
    evidenceCount: base.evidenceCount + 1,
    independentEvidence: base.independentEvidence + (independent && correct ? 1 : 0),
    hintsUsed: base.hintsUsed + Math.max(0, evidence.hintsUsed),
    earnedMarks: base.earnedMarks + Math.max(0, evidence.score),
    possibleMarks: base.possibleMarks + Math.max(0, evidence.maxScore),
    correctAttempts: base.correctAttempts + (correct ? 1 : 0),
    incorrectAttempts: base.incorrectAttempts + (correct ? 0 : 1),
    demonstratedDifficulty: correct && independent
      ? Math.max(base.demonstratedDifficulty, difficulty)
      : base.demonstratedDifficulty,
    lastEvidenceAt: evidence.timestamp,
    lastQuestionId: evidence.questionId,
    distinctQuestionIds: repeatedQuestion
      ? base.distinctQuestionIds
      : [...base.distinctQuestionIds, evidence.questionId].slice(-80),
  };

  const wasDelayed = elapsedDays >= 0.5;
  if (wasDelayed) {
    next.delayedRecallAttempts = base.delayedRecallAttempts + 1;
    next.delayedRecallCorrect = base.delayedRecallCorrect + (correct && independent ? 1 : 0);
  }

  if (correct) {
    const firstSuccess = base.correctAttempts === 0;
    const spacingBonus = clamp(elapsedDays / Math.max(0.25, base.halfLifeDays), 0, 2);
    const growth = firstSuccess || elapsedDays < 0.25
      ? 1
      : Math.max(1.05, 1.5 + spacingBonus * 0.5 - (independent ? 0 : 0.45));
    next.halfLifeDays = clamp(firstSuccess ? (independent ? 1 : 0.5) : base.halfLifeDays * growth, 0.25, 365);
    next.successfulRecalls = base.successfulRecalls + (wasDelayed ? 1 : 0);
    next.nextReviewAt = evidence.timestamp + reviewDelayMs(next.halfLifeDays, retentionTargetFor(evidence.skillId));
  } else {
    next.halfLifeDays = clamp(base.halfLifeDays * 0.45, 0.25, 365);
    next.failedRecalls = base.failedRecalls + 1;
    next.nextReviewAt = evidence.timestamp + 10 * 60 * 1000;
  }
  return next;
}

export function retentionTargetFor(skillId: string): number {
  return findSkill(skillId)?.mastery.retentionTarget ?? DEFAULT_REVIEW_TARGET;
}

export function reviewDelayMs(halfLifeDays: number, target = DEFAULT_REVIEW_TARGET): number {
  const boundedTarget = clamp(target, 0.5, 0.95);
  return Math.max(10 * 60 * 1000, halfLifeDays * -Math.log2(boundedTarget) * DAY);
}

export function retrievabilityAt(state: SkillState | undefined, now = Date.now()): number {
  if (!state || state.lastEvidenceAt === null) return 0;
  const elapsedDays = Math.max(0, now - state.lastEvidenceAt) / DAY;
  return clamp(2 ** (-elapsedDays / Math.max(0.25, state.halfLifeDays)), 0, 1);
}

export function estimateMastery(state: SkillState | undefined, now = Date.now()): MasteryEstimate {
  const skillId = state?.skillId ?? "";
  if (!state) {
    return {
      skillId,
      probability: 0,
      recallProbability: 0,
      interval: [0, 0],
      confidence: 0,
      confidenceLabel: "insufficient",
      evidenceCount: 0,
      independentEvidence: 0,
      level: "not-started",
      retrievability: 0,
      halfLifeDays: 1,
      nextReviewAt: null,
    };
  }
  const probability = sigmoid(state.theta);
  const radius = 1.96 * Math.sqrt(state.variance);
  const lower = sigmoid(state.theta - radius);
  const upper = sigmoid(state.theta + radius);
  const interval = [lower, upper] as [number, number];
  const width = upper - lower;
  const confidence = clamp(1 - width, 0, 1);
  const confidenceLabel: MasteryEstimate["confidenceLabel"] = state.evidenceCount < 2
    ? "insufficient"
    : width > 0.55
      ? "low"
      : width > 0.30
        ? "moderate"
        : "high";
  const retrievability = retrievabilityAt(state, now);
  const recallProbability = probability * retrievability;
  const requirements = findSkill(skillId)?.mastery;
  const minimumIndependent = requirements?.minimumIndependentSuccesses ?? 3;
  const minimumDistinct = requirements?.minimumDistinctItems ?? 3;
  const minimumDelayed = requirements?.minimumDelayedRecalls ?? 2;
  const minimumDifficulty = requirements?.minimumDifficulty ?? 2;
  const distinctItems = state.distinctQuestionIds.length;
  const diverse = distinctItems >= minimumDistinct;
  const difficultEnough = state.demonstratedDifficulty >= minimumDifficulty;
  const enoughIndependent = state.independentEvidence >= minimumIndependent;
  let level: SkillEvidenceLevel = "emerging";
  if (
    state.evidenceCount >= Math.max(5, minimumIndependent + 2)
    && lower >= Math.max(0.78, (requirements?.targetSuccessProbability ?? 0.8) - 0.02)
    && enoughIndependent
    && diverse
    && difficultEnough
    && state.successfulRecalls >= minimumDelayed
    && retrievability >= 0.75
  ) {
    level = "robust";
  } else if (
    state.evidenceCount >= 3
    && lower >= 0.58
    && enoughIndependent
    && diverse
    && difficultEnough
    && state.successfulRecalls >= Math.max(1, minimumDelayed - 1)
    && retrievability >= 0.65
  ) {
    level = "secure";
  } else if (state.evidenceCount >= 2 && probability >= 0.55) {
    level = "developing";
  }
  return {
    skillId: state.skillId,
    probability,
    recallProbability,
    interval,
    confidence,
    confidenceLabel,
    evidenceCount: state.evidenceCount,
    independentEvidence: state.independentEvidence,
    level,
    retrievability,
    halfLifeDays: state.halfLifeDays,
    nextReviewAt: state.nextReviewAt,
  };
}

export function probabilityOfSuccess(
  state: SkillState | undefined,
  difficulty = 3,
  now = Date.now()
): number {
  if (!state) return 0;
  const latent = sigmoid(state.theta - (clamp(difficulty, 1, 5) - 3) * 0.7);
  return clamp(latent * retrievabilityAt(state, now), 0, 1);
}

export function isPrerequisiteSecure(state: SkillState | undefined, now = Date.now()): boolean {
  if (!state || state.evidenceCount === 0) return false;
  const estimate = estimateMastery(state, now);
  return estimate.probability >= 0.72 && estimate.retrievability >= 0.55 && estimate.evidenceCount >= 2;
}

export function aggregateSkillEstimate(
  states: (SkillState | undefined)[],
  now = Date.now()
): { probability: number; confidence: number; coverage: number; secureCount: number; total: number } {
  if (!states.length) return { probability: 0, confidence: 0, coverage: 0, secureCount: 0, total: 0 };
  let weightedProbability = 0;
  let weightedConfidence = 0;
  let totalWeight = 0;
  let covered = 0;
  let secureCount = 0;
  for (const state of states) {
    const estimate = estimateMastery(state, now);
    if (estimate.evidenceCount > 0) covered += 1;
    if (estimate.level === "secure" || estimate.level === "robust") secureCount += 1;
    const weight = 0.2 + Math.min(1, estimate.evidenceCount / 4) * estimate.confidence;
    weightedProbability += estimate.probability * weight;
    weightedConfidence += estimate.confidence * weight;
    totalWeight += weight;
  }
  return {
    probability: totalWeight ? weightedProbability / totalWeight : 0,
    confidence: totalWeight ? weightedConfidence / totalWeight : 0,
    coverage: covered / states.length,
    secureCount,
    total: states.length,
  };
}

export function nextReviewDue(
  state: SkillState | undefined,
  now = Date.now(),
  target?: number
): boolean {
  if (!state?.lastEvidenceAt) return false;
  // The scheduler writes an explicit due time for both successful spacing and
  // short post-error relearning. Falling back to the retention target keeps
  // pre-scheduler records usable.
  if (state.nextReviewAt !== null) return state.nextReviewAt <= now;
  return retrievabilityAt(state, now) < (target ?? retentionTargetFor(state.skillId));
}

export function skillTitle(skillId: string): string {
  return findSkill(skillId)?.title ?? skillId;
}

export function allSkillStates(states: Record<string, SkillState>): SkillState[] {
  return SKILLS.map((skill) => states[skill.id] ?? emptySkillState(skill.id));
}

export function evidenceSummary(skill: SkillDefinition, estimate: MasteryEstimate): string {
  if (!estimate.evidenceCount) return "No assessment evidence yet.";
  const percent = Math.round(estimate.probability * 100);
  const recall = Math.round(estimate.recallProbability * 100);
  return `${percent}% estimated independent success · ${estimate.confidenceLabel} confidence from ${estimate.evidenceCount} item${estimate.evidenceCount === 1 ? "" : "s"} · ${recall}% current recall.`;
}