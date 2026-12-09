import { estimateMastery, isPrerequisiteSecure } from "./model";
import {
  planSessionTargets,
  LEARNING_POLICY_VERSION,
  type PolicyDecisionRecord,
} from "./policy";
import { findSkill, prerequisitesFor, type SkillDefinition } from "./skills";

export const LESSON_POLICY_VERSION = "evidence-branching-lesson-v2" as const;

export type LessonStepKind =
  | "goal"
  | "prerequisite"
  | "diagnostic"
  | "model"
  | "guided-practice"
  | "independent-practice"
  | "application"
  | "mastery-check"
  | "summary";

export interface LessonStep {
  id: string;
  kind: LessonStepKind;
  title: string;
  skillIds: string[];
  /** Practice steps generate exactly one task for this target. */
  target?: {
    skillId: string;
    difficulty: 1 | 2 | 3 | 4 | 5;
    blueprintId: string;
    decision: PolicyDecisionRecord;
  };
  /** Mastery checks require two independent items before the next step. */
  checks?: {
    skillId: string;
    difficulty: 1 | 2 | 3 | 4 | 5;
    blueprintId: string;
    decision: PolicyDecisionRecord;
  }[];
}

export interface LessonPlan {
  id: string;
  version: 1;
  topicId: string;
  title: string;
  generatedAt: number;
  policyVersion: typeof LESSON_POLICY_VERSION;
  targetSkillIds: string[];
  steps: LessonStep[];
  reason: string;
  adaptive: boolean;
}

export function buildLessonPlan(input: {
  topicId: string;
  states: Record<string, import("./model").SkillState>;
  now?: number;
  seed?: string;
}): LessonPlan {
  const now = input.now ?? Date.now();
  const seed = input.seed ?? "lesson";
  const targets = planSessionTargets({
    topicId: input.topicId,
    states: input.states,
    count: 4,
    now,
    seed,
  });
  const fallback = targets[0];
  if (!fallback) throw new Error(`No authored skills are available for ${input.topicId}`);
  const primary = fallback.skill;
  const second = targets[1]?.skill ?? primary;
  const third = targets[2]?.skill ?? second;
  const primaryEstimate = estimateMastery(input.states[primary.id], now);
  const unmet = prerequisitesFor(primary).filter((skill) => !isPrerequisiteSecure(input.states[skill.id], now));
  const steps: LessonStep[] = [];

  steps.push({
    id: "goal",
    kind: "goal",
    title: "Performance goal",
    skillIds: [primary.id],
  });

  if (unmet.length) {
    steps.push({
      id: "prerequisite",
      kind: "prerequisite",
      title: "Close the prerequisite gap",
      skillIds: unmet.map((skill) => skill.id),
    });
  }

  // Diagnose uncertain existing knowledge before deciding whether the learner
  // needs a model, guided practice or only retrieval/transfer.
  const needsDiagnosis = primaryEstimate.evidenceCount > 0
    && (primaryEstimate.confidence < 0.55 || primaryEstimate.probability < 0.45);
  if (needsDiagnosis) {
    steps.push({
      id: "diagnostic",
      kind: "diagnostic",
      title: "Diagnose the gap",
      skillIds: [primary.id],
      checks: [{
        skillId: primary.id,
        difficulty: targets[0].difficulty,
        blueprintId: targets[0].blueprintId,
        decision: targets[0].decision,
      }],
    });
  }

  const needsModel = primaryEstimate.evidenceCount === 0 || primaryEstimate.probability < 0.68;
  if (needsModel) {
    steps.push({
      id: "model",
      kind: "model",
      title: "Model the reasoning",
      skillIds: [primary.id],
    });
    steps.push({
      id: "guided",
      kind: "guided-practice",
      title: "Guided practice",
      skillIds: [primary.id],
      target: {
        skillId: primary.id,
        difficulty: targets[0].difficulty,
        blueprintId: targets[0].blueprintId,
        decision: targets[0].decision,
      },
    });
  }

  const independentTarget = targets[1] ?? fallback;
  steps.push({
    id: "independent",
    kind: "independent-practice",
    title: primaryEstimate.level === "secure" || primaryEstimate.level === "robust"
      ? "Retrieval without support"
      : "Independent practice",
    skillIds: [second.id],
    target: {
      skillId: second.id,
      difficulty: independentTarget.difficulty,
      blueprintId: independentTarget.blueprintId,
      decision: independentTarget.decision,
    },
  });

  const needsTransfer = primaryEstimate.evidenceCount >= 2 || primaryEstimate.probability >= 0.55;
  if (needsTransfer) {
    const transferTarget = targets[2] ?? independentTarget;
    steps.push({
      id: "application",
      kind: "application",
      title: "Transfer to a new context",
      skillIds: [third.id],
      target: {
        skillId: third.id,
        difficulty: transferTarget.difficulty,
        blueprintId: transferTarget.blueprintId,
        decision: transferTarget.decision,
      },
    });
  }

  const checkTarget = targets[3] ?? (targets[2] ?? independentTarget);
  steps.push({
    id: "mastery-check",
    kind: "mastery-check",
    title: "Independent evidence check",
    skillIds: [primary.id, checkTarget.skill.id],
    checks: [
      {
        skillId: primary.id,
        difficulty: targets[0].difficulty,
        blueprintId: targets[0].blueprintId,
        decision: targets[0].decision,
      },
      {
        skillId: checkTarget.skill.id,
        difficulty: checkTarget.difficulty,
        blueprintId: checkTarget.blueprintId,
        decision: checkTarget.decision,
      },
    ],
  });

  steps.push({
    id: "summary",
    kind: "summary",
    title: "Evidence and next step",
    skillIds: [...new Set([primary.id, second.id, third.id])],
  });

  const reason = unmet.length
    ? `The lesson starts with ${unmet[0].title} because it is not yet secure enough to support ${primary.title}.`
    : primaryEstimate.evidenceCount === 0
      ? `No evidence exists for ${primary.title}; the lesson moves from a model to guided and independent evidence.`
      : needsDiagnosis
        ? `Existing evidence for ${primary.title} is uncertain, so the lesson begins with a no-hint diagnosis before instruction or transfer.`
        : needsModel
          ? `Current evidence for ${primary.title} is still developing; the lesson rebuilds the model before independent practice.`
          : `Current evidence is sufficient to skip a new model and prioritise retrieval, transfer and independent checks.`;

  return {
    id: `lesson-plan-${primary.topicId}-${primary.id}`,
    version: 1,
    topicId: input.topicId,
    title: primary.title,
    generatedAt: now,
    policyVersion: LESSON_POLICY_VERSION,
    targetSkillIds: [...new Set(targets.map((target) => target.skill.id))],
    steps,
    reason,
    adaptive: true,
  };
}

export function skillForLesson(skillId: string): SkillDefinition | undefined {
  return findSkill(skillId);
}