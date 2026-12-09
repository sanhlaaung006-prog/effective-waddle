import type { ExamBoard } from "../../data/curriculum";
import {
  estimateMastery,
  isPrerequisiteSecure,
  nextReviewDue,
  probabilityOfSuccess,
  retrievabilityAt,
  retentionTargetFor,
  type MasteryEstimate,
} from "./model";
import {
  findSkill,
  prerequisitesFor,
  SKILLS,
  skillsForSubject,
  skillsForTopic,
  type SkillDefinition,
} from "./skills";

export const LEARNING_POLICY_VERSION = "prerequisite-expected-gain-v1" as const;

export type LearningActionType =
  | "lesson"
  | "guided-practice"
  | "practice"
  | "revision"
  | "challenge"
  | "exam";

export interface PolicyCandidate {
  id: string;
  type: LearningActionType;
  skillId: string;
  subjectId: string;
  topicId: string;
  title: string;
  reason: string;
  priority: number;
  to: string;
  policyVersion: typeof LEARNING_POLICY_VERSION;
  evidence: {
    successProbability: number;
    recallProbability: number;
    confidence: number;
    confidenceLabel: MasteryEstimate["confidenceLabel"];
    evidenceCount: number;
    prerequisiteIds: string[];
    unmetPrerequisiteIds: string[];
    expectedGain: number;
  };
}

export interface PolicyCandidateScore {
  skillId: string;
  action: LearningActionType;
  priority: number;
  expectedGain: number;
  successProbability: number;
  recallProbability: number;
  confidence: number;
  unmetPrerequisiteIds: string[];
  /** Explicit session constraints/penalties applied to this candidate. */
  constraintNotes: string[];
}

export interface PolicyDecisionRecord {
  id: string;
  policyVersion: typeof LEARNING_POLICY_VERSION;
  selectedSkillId: string;
  selectedAction: LearningActionType;
  reason: string;
  constraints: string[];
  candidateScores: PolicyCandidateScore[];
}

export interface LearningDecision {
  id: string;
  skillId: string;
  action: LearningActionType;
  reason: string;
  candidatesConsidered: number;
  expectedGain: number;
  policyVersion: typeof LEARNING_POLICY_VERSION;
  candidateScores: PolicyCandidateScore[];
  constraints: string[];
}

export interface SessionTarget {
  skill: SkillDefinition;
  difficulty: 1 | 2 | 3 | 4 | 5;
  blueprintId: string;
  reason: string;
  expectedGain: number;
  /** Transparent workload estimate used by the session constraint. */
  estimatedSeconds: number;
  decision: PolicyDecisionRecord;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function seededTieBreak(seed: string, skillId: string): number {
  let hash = 2166136261;
  for (const character of `${seed}:${skillId}`) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4_294_967_295;
}

function nextDifficulty(
  skill: SkillDefinition,
  blueprint: SkillDefinition["blueprints"][number],
  state: Parameters<typeof estimateMastery>[0],
  now: number
): 1 | 2 | 3 | 4 | 5 {
  if (!state || state.evidenceCount === 0) {
    return blueprint.minDifficulty;
  }
  // Target roughly 75% latent success before retention decay. This is a
  // constrained challenge band, not random difficulty selection.
  const targetItemLocation = state.theta - Math.log(3);
  const raw = 3 + targetItemLocation / 0.7;
  const estimate = estimateMastery(state, now);
  const adjustment = estimate.retrievability < 0.55 ? -1 : 0;
  return clamp(Math.round(raw + adjustment), blueprint.minDifficulty, blueprint.maxDifficulty) as 1 | 2 | 3 | 4 | 5;
}

function actionFor(
  skill: SkillDefinition,
  estimate: MasteryEstimate,
  unmetPrerequisites: string[],
  now: number
): LearningActionType {
  if (unmetPrerequisites.length) return "lesson";
  if (estimate.evidenceCount === 0) return "lesson";
  const reviewIsDue = estimate.nextReviewAt !== null && estimate.nextReviewAt <= now;
  if (reviewIsDue && estimate.evidenceCount >= 2) {
    return estimate.recallProbability < 0.5 ? "revision" : "practice";
  }
  if (estimate.probability < 0.45) return "lesson";
  if (estimate.probability < 0.7) return "guided-practice";
  if (estimate.level === "secure" || estimate.level === "robust") return "challenge";
  return "practice";
}

function actionTitle(action: LearningActionType, skill: SkillDefinition): string {
  switch (action) {
    case "lesson": return skill.title;
    case "guided-practice": return `Guided: ${skill.title}`;
    case "practice": return `Practice: ${skill.title}`;
    case "revision": return `Retrieve: ${skill.title}`;
    case "challenge": return `Stretch: ${skill.title}`;
    case "exam": return skill.title;
  }
}

function routeFor(action: LearningActionType, skill: SkillDefinition): string {
  if (action === "lesson" || action === "guided-practice") {
    return action === "guided-practice"
      ? `/quiz/${skill.topicId}`
      : `/learn/${skill.topicId}?skill=${encodeURIComponent(skill.id)}`;
  }
  if (action === "revision") return `/quiz/${skill.topicId}?mode=revision`;
  if (action === "challenge") return `/exam?subject=${skill.subjectId}`;
  return `/quiz/${skill.topicId}`;
}

function explanationFor(
  action: LearningActionType,
  skill: SkillDefinition,
  estimate: MasteryEstimate,
  unmet: SkillDefinition[],
  expectedGain: number,
  now: number
): string {
  if (unmet.length) {
    return `Prepare ${unmet[0].title} first; it is a prerequisite for ${skill.title}.`;
  }
  if (estimate.evidenceCount === 0) {
    return `New skill with no prerequisite debt. Learn the model, then prove it with independent practice.`;
  }
  if (action === "revision") {
    const elapsedDays = Math.max(0, Math.floor((now - (estimate.nextReviewAt ?? now)) / 86_400_000));
    const timing = elapsedDays > 0 ? `${elapsedDays} day${elapsedDays === 1 ? "" : "s"} past its review point` : "at its review point";
    return `Recall is ${Math.round(estimate.recallProbability * 100)}% and this skill is ${timing}. Expected review value: ${expectedGain.toFixed(2)}.`;
  }
  if (action === "challenge") {
    return `${Math.round(estimate.probability * 100)}% estimated independent success with ${estimate.confidenceLabel} confidence. Increase task demand while keeping the skill secure.`;
  }
  if (action === "lesson") {
    return `Recent evidence indicates the underlying model needs rebuilding before more assessment. Current success estimate: ${Math.round(estimate.probability * 100)}% (${estimate.confidenceLabel} confidence).`;
  }
  return `${Math.round(estimate.probability * 100)}% estimated success with ${estimate.confidenceLabel} confidence from ${estimate.evidenceCount} assessment${estimate.evidenceCount === 1 ? "" : "s"}. This task maximises expected progress without jumping ahead.`;
}

function candidateFor(
  skill: SkillDefinition,
  states: Record<string, Parameters<typeof estimateMastery>[0]>,
  now: number,
  seed: string
): PolicyCandidate {
  const state = states[skill.id];
  const estimate = estimateMastery(state, now);
  const prerequisites = prerequisitesFor(skill);
  const unmet = prerequisites.filter((prerequisite) => !isPrerequisiteSecure(states[prerequisite.id], now));
  const action = actionFor(skill, estimate, unmet.map((item) => item.id), now);
  const retrievalRisk = estimate.evidenceCount ? 1 - estimate.retrievability : 0;
  const acquisitionGap = 1 - estimate.probability;
  const uncertainty = 1 - estimate.confidence;
  const prerequisiteReadiness = prerequisites.length
    ? prerequisites.reduce((sum, prerequisite) => sum + (isPrerequisiteSecure(states[prerequisite.id], now) ? 1 : 0), 0) / prerequisites.length
    : 1;
  const distinctness = state?.distinctQuestionIds.length ?? 0;
  const diversityNeed = clamp(1 - distinctness / 5, 0, 1);
  const expectedGain = clamp(
    acquisitionGap * 0.42
      + uncertainty * 0.18
      + retrievalRisk * 0.48
      + diversityNeed * 0.06
      + (unmet.length ? 0.12 : 0),
    0,
    1.5
  );
  const recencyPenalty = state?.lastEvidenceAt && now - state.lastEvidenceAt < 15 * 60 * 1000 ? 0.18 : 0;
  const priority = Math.max(0, expectedGain * (0.55 + prerequisiteReadiness * 0.45) - recencyPenalty) * 100;
  return {
    id: `decision-${skill.id}-${action}`,
    type: action,
    skillId: skill.id,
    subjectId: skill.subjectId,
    topicId: skill.topicId,
    title: actionTitle(action, skill),
    reason: explanationFor(action, skill, estimate, unmet, expectedGain, now),
    priority: priority + seededTieBreak(seed, skill.id) / 1000,
    to: routeFor(action, skill),
    policyVersion: LEARNING_POLICY_VERSION,
    evidence: {
      successProbability: estimate.probability,
      recallProbability: estimate.recallProbability,
      confidence: estimate.confidence,
      confidenceLabel: estimate.confidenceLabel,
      evidenceCount: estimate.evidenceCount,
      prerequisiteIds: skill.prerequisites,
      unmetPrerequisiteIds: unmet.map((item) => item.id),
      expectedGain,
    },
  };
}

export function rankLearningCandidates(input: {
  states: Record<string, Parameters<typeof estimateMastery>[0]>;
  qualification?: ExamBoard;
  topicId?: string;
  subjectId?: string;
  now?: number;
  seed?: string;
}): PolicyCandidate[] {
  const now = input.now ?? Date.now();
  const seed = input.seed ?? "default-policy";
  let skills = SKILLS;
  if (input.topicId) skills = skillsForTopic(input.topicId);
  else if (input.subjectId) skills = skillsForSubject(input.subjectId);
  else if (input.qualification) skills = SKILLS.filter((skill) => skill.qualification === input.qualification);
  return skills
    .map((skill) => candidateFor(skill, input.states, now, seed))
    .sort((a, b) => b.priority - a.priority || a.skillId.localeCompare(b.skillId));
}

export function explainDecision(
  candidate: PolicyCandidate,
  candidatesConsidered: number,
  candidates: PolicyCandidate[] = [candidate],
  constraints: string[] = []
): LearningDecision {
  return {
    id: `${candidate.id}-${Math.round(candidate.evidence.expectedGain * 1000)}`,
    skillId: candidate.skillId,
    action: candidate.type,
    reason: candidate.reason,
    candidatesConsidered,
    expectedGain: candidate.evidence.expectedGain,
    policyVersion: LEARNING_POLICY_VERSION,
    candidateScores: candidates.map((item) => ({
      skillId: item.skillId,
      action: item.type,
      priority: Number(item.priority.toFixed(3)),
      expectedGain: Number(item.evidence.expectedGain.toFixed(4)),
      successProbability: Number(item.evidence.successProbability.toFixed(4)),
      recallProbability: Number(item.evidence.recallProbability.toFixed(4)),
      confidence: Number(item.evidence.confidence.toFixed(4)),
      unmetPrerequisiteIds: item.evidence.unmetPrerequisiteIds,
      constraintNotes: [],
    })),
    constraints,
  };
}

/**
 * Produces a deterministic session plan. Skills are ranked by expected gain;
 * a diversity pass prevents one weak skill from consuming the entire session.
 */
export function planSessionTargets(input: {
  topicId: string;
  states: Record<string, Parameters<typeof estimateMastery>[0]>;
  count: number;
  now?: number;
  seed?: string;
  /** Skills that must receive evidence in this session, in priority order. */
  requiredSkillIds?: string[];
}): SessionTarget[] {
  const now = input.now ?? Date.now();
  const seed = input.seed ?? "session";
  const candidates = rankLearningCandidates({
    states: input.states,
    topicId: input.topicId,
    now,
    seed,
  });
  const topicSkillIds = new Set(candidates.map((candidate) => candidate.skillId));
  const requiredQueue = [...new Set(input.requiredSkillIds ?? [])]
    .filter((skillId) => topicSkillIds.has(skillId))
    .slice(0, Math.max(0, input.count));
  const targets: SessionTarget[] = [];
  const usage = new Map<string, number>();
  const recentPenalty = new Set<string>();
  let plannedSeconds = 0;
  const constraints = [
    "prerequisite readiness gates progression",
    "expected learning gain combines acquisition, uncertainty, retention and diversity",
    "skill diversity penalty: 0.28 per earlier selection",
    "difficulty is bounded by the selected task blueprint",
    `session workload is capped at ${input.count} independently scored task${input.count === 1 ? "" : "s"}`,
  ];

  for (let index = 0; index < input.count; index += 1) {
    const scored = candidates
      .map((candidate) => {
        const used = usage.get(candidate.skillId) ?? 0;
        const usedPenalty = used * 0.28;
        const repetitionPenalty = recentPenalty.has(candidate.skillId) ? 0.2 : 0;
        return {
          candidate,
          value: candidate.priority / 100 - usedPenalty - repetitionPenalty,
          usedPenalty,
          repetitionPenalty,
        };
      })
      .sort((a, b) => b.value - a.value || a.candidate.skillId.localeCompare(b.candidate.skillId));
    const requiredSkillId = requiredQueue.shift();
    const required = requiredSkillId
      ? scored.find((item) => item.candidate.skillId === requiredSkillId)
      : undefined;
    const selected = (required ?? scored[0])?.candidate;
    if (!selected) break;
    const selectedScore = (required ?? scored[0]).value;
    const skill = findSkill(selected.skillId);
    if (!skill) break;
    const state = input.states[skill.id];
    const preferredKind = selected.type === "revision"
      ? "retrieval"
      : selected.evidence.successProbability >= 0.72
        ? "application"
        : "procedural";
    const blueprint = skill.blueprints.find((item) => item.kind === preferredKind)
      ?? skill.blueprints[0];
    const difficulty = nextDifficulty(skill, blueprint, state, now);
    const estimatedSeconds = 35 + difficulty * 15 + (blueprint.kind === "application" ? 15 : 0);
    const nextWorkload = plannedSeconds + estimatedSeconds;
    const decisionConstraints = [
      ...constraints,
      ...(requiredSkillId ? [`required evidence: ${requiredSkillId}`] : []),
      `selected task blueprint: ${blueprint.id}`,
      `planned workload: ${index + 1} of ${input.count} tasks, about ${Math.ceil(nextWorkload / 60)} min`,
    ];
    const decision: PolicyDecisionRecord = {
      id: `${LEARNING_POLICY_VERSION}:${seed}:${index}:${selected.skillId}`,
      policyVersion: LEARNING_POLICY_VERSION,
      selectedSkillId: selected.skillId,
      selectedAction: selected.type,
      reason: selected.reason,
      constraints: decisionConstraints,
      candidateScores: scored.slice(0, 8).map(({ candidate, value, usedPenalty, repetitionPenalty }) => ({
        skillId: candidate.skillId,
        action: candidate.type,
        priority: Number(value.toFixed(4)),
        expectedGain: Number(candidate.evidence.expectedGain.toFixed(4)),
        successProbability: Number(candidate.evidence.successProbability.toFixed(4)),
        recallProbability: Number(candidate.evidence.recallProbability.toFixed(4)),
        confidence: Number(candidate.evidence.confidence.toFixed(4)),
        unmetPrerequisiteIds: candidate.evidence.unmetPrerequisiteIds,
        constraintNotes: [
          ...(usedPenalty > 0 ? [`skill-diversity penalty: -${usedPenalty.toFixed(2)}`] : []),
          ...(repetitionPenalty > 0 ? [`consecutive-repeat penalty: -${repetitionPenalty.toFixed(2)}`] : []),
          ...(requiredSkillId ? ["required evidence constraint"] : []),
        ],
      })),
    };
    targets.push({
      skill,
      difficulty,
      blueprintId: blueprint.id,
      reason: `${selected.reason} Session score ${selectedScore.toFixed(2)} after explicit constraints.`,
      expectedGain: selected.evidence.expectedGain,
      estimatedSeconds,
      decision,
    });
    plannedSeconds = nextWorkload;
    usage.set(skill.id, (usage.get(skill.id) ?? 0) + 1);
    recentPenalty.clear();
    recentPenalty.add(skill.id);
  }
  return targets;
}

/**
 * Explains a caller-directed skill target (for example a lesson remediation
 * check) while retaining the same candidate audit trail as policy-selected
 * work. It never silently redirects the caller to another skill.
 */
export function createDirectPolicyDecision(input: {
  skillId: string;
  states: Record<string, Parameters<typeof estimateMastery>[0]>;
  now?: number;
  seed?: string;
  action?: LearningActionType;
  reason?: string;
  constraints?: string[];
  blueprintId?: string;
  difficulty?: number;
}): PolicyDecisionRecord {
  const skill = findSkill(input.skillId);
  if (!skill) throw new Error(`Unknown skill: ${input.skillId}`);
  const now = input.now ?? Date.now();
  const seed = input.seed ?? "direct-target";
  const candidates = rankLearningCandidates({
    states: input.states,
    topicId: skill.topicId,
    now,
    seed,
  });
  const selected = candidates.find((candidate) => candidate.skillId === skill.id);
  if (!selected) throw new Error(`Skill is not plannable: ${input.skillId}`);
  const constraints = [
    "caller-directed skill target; no silent retargeting",
    ...(input.blueprintId ? [`required task blueprint: ${input.blueprintId}`] : []),
    ...(input.difficulty ? [`required difficulty: ${input.difficulty}`] : []),
    ...(input.constraints ?? []),
  ];
  const explanation = explainDecision(selected, candidates.length, candidates.slice(0, 8), constraints);
  return {
    id: `${LEARNING_POLICY_VERSION}:${seed}:direct:${skill.id}`,
    policyVersion: LEARNING_POLICY_VERSION,
    selectedSkillId: skill.id,
    selectedAction: input.action ?? selected.type,
    reason: input.reason ?? selected.reason,
    constraints,
    candidateScores: explanation.candidateScores,
  };
}

export function selectNextAction(input: {
  states: Record<string, Parameters<typeof estimateMastery>[0]>;
  qualification?: ExamBoard;
  now?: number;
  seed?: string;
}): { action: PolicyCandidate | null; decision: LearningDecision | null } {
  const ranked = rankLearningCandidates(input);
  const action = ranked[0] ?? null;
  return {
    action,
    decision: action
      ? explainDecision(action, ranked.length, ranked.slice(0, 8), [
          "prerequisite readiness gates progression",
          "expected gain ranks actions; uncertainty and retention risk increase value",
        ])
      : null,
  };
}

export function prerequisiteStatus(skill: SkillDefinition, states: Record<string, Parameters<typeof estimateMastery>[0]>, now = Date.now()) {
  return prerequisitesFor(skill).map((prerequisite) => ({
    skill: prerequisite,
    secure: isPrerequisiteSecure(states[prerequisite.id], now),
    estimate: estimateMastery(states[prerequisite.id], now),
  }));
}

export function dueSkills(
  states: Record<string, Parameters<typeof estimateMastery>[0]>,
  now = Date.now()
): { skill: SkillDefinition; estimate: MasteryEstimate }[] {
  return SKILLS
    .map((skill) => ({ skill, estimate: estimateMastery(states[skill.id], now) }))
    .filter(({ skill, estimate }) => estimate.evidenceCount > 0 && nextReviewDue(states[skill.id], now, retentionTargetFor(skill.id)))
    .sort((a, b) => a.estimate.retrievability - b.estimate.retrievability);
}

export function learningCoverage(
  states: Record<string, Parameters<typeof estimateMastery>[0]>,
  qualification?: ExamBoard,
  now = Date.now()
) {
  const skills = qualification ? SKILLS.filter((skill) => skill.qualification === qualification) : SKILLS;
  return skills.map((skill) => ({
    skill,
    estimate: estimateMastery(states[skill.id], now),
    state: states[skill.id],
    retrievability: retrievabilityAt(states[skill.id], now),
    successAtMedium: probabilityOfSuccess(states[skill.id], 3, now),
  }));
}