import { describe, expect, it } from "vitest";
import { emptySkillState, updateSkillState } from "./model";
import {
  LEARNING_POLICY_VERSION,
  planSessionTargets,
  rankLearningCandidates,
  selectNextAction,
} from "./policy";

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;

describe("adaptive learning policy", () => {
  it("returns versioned, explainable candidates with explicit evidence", () => {
    const candidates = rankLearningCandidates({ states: {}, now: NOW, seed: "policy-test" });
    expect(candidates.length).toBeGreaterThan(100);
    expect(candidates.every((candidate) => candidate.policyVersion === LEARNING_POLICY_VERSION)).toBe(true);
    expect(candidates[0].evidence.expectedGain).toBeGreaterThan(0);
    expect(candidates[0].reason.length).toBeGreaterThan(20);
  });

  it("detects unmet prerequisites instead of treating every skill as ready", () => {
    const child = rankLearningCandidates({ states: {}, now: NOW, seed: "prereq" })
      .find((candidate) => candidate.skillId === "m-numbers.percentage-change")!;
    expect(child.evidence.unmetPrerequisiteIds).toContain("m-numbers.order-of-operations");
    expect(child.type).toBe("lesson");
  });

  it("changes action and expected value as secure evidence and retention change", () => {
    const skillId = "m-numbers.order-of-operations";
    let state = emptySkillState(skillId);
    for (let index = 0; index < 4; index += 1) {
      state = updateSkillState(state, {
        skillId,
        questionId: `q-${index}`,
        difficulty: 3,
        score: 1,
        maxScore: 1,
        hintsUsed: 0,
        timestamp: NOW + index * DAY,
      });
    }
    const fresh = rankLearningCandidates({ states: { [skillId]: state }, now: NOW + 3 * DAY, seed: "a" })
      .find((candidate) => candidate.skillId === skillId)!;
    const fading = rankLearningCandidates({ states: { [skillId]: state }, now: NOW + 60 * DAY, seed: "a" })
      .find((candidate) => candidate.skillId === skillId)!;
    expect(fading.evidence.recallProbability).toBeLessThan(fresh.evidence.recallProbability);
    expect(fading.evidence.expectedGain).toBeGreaterThan(fresh.evidence.expectedGain);
  });

  it("plans a constrained, diverse session and records the selected action", () => {
    const targets = planSessionTargets({
      topicId: "m-numbers",
      states: {},
      count: 6,
      now: NOW,
      seed: "session-plan",
    });
    expect(targets).toHaveLength(6);
    expect(targets.every((target) => target.estimatedSeconds > 0)).toBe(true);
    expect(new Set(targets.map((target) => target.skill.id)).size).toBeGreaterThan(1);
    for (const target of targets) {
      expect(target.decision.selectedSkillId).toBe(target.skill.id);
      expect(target.decision.selectedAction).toBeTruthy();
      expect(target.decision.reason.length).toBeGreaterThan(20);
      expect(target.decision.constraints.join(" ")).toContain("workload");
      expect(target.decision.constraints.join(" ")).toContain("planned workload");
      expect(target.decision.candidateScores.length).toBeGreaterThan(0);
      expect(target.decision.candidateScores[0].unmetPrerequisiteIds.every((id) => !id.includes("penalty"))).toBe(true);
      expect(target.decision.candidateScores[0].constraintNotes).toBeDefined();
    }
  });

  it("honours explicit required-evidence constraints", () => {
    const required = "m-numbers.ratio-sharing";
    const targets = planSessionTargets({
      topicId: "m-numbers",
      states: {},
      count: 2,
      now: NOW,
      seed: "required",
      requiredSkillIds: [required],
    });
    expect(targets[0].skill.id).toBe(required);
    expect(targets[0].decision.constraints.join(" ")).toContain("required evidence");
  });

  it("is deterministic for the same learner state and seed", () => {
    const first = selectNextAction({ states: {}, now: NOW, seed: "stable" });
    const second = selectNextAction({ states: {}, now: NOW, seed: "stable" });
    expect(first.action?.skillId).toBe(second.action?.skillId);
    expect(first.decision).toEqual(second.decision);
  });
});
