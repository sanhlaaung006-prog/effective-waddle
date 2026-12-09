import { describe, expect, it } from "vitest";
import { buildLessonPlan } from "./lesson-policy";
import { emptySkillState, updateSkillState } from "./model";
import { skillsForTopic } from "./skills";

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;

describe("evidence-branching lesson policy", () => {
  it("builds a diagnostic/model/guided/independent/mastery sequence for a new learner", () => {
    const plan = buildLessonPlan({ topicId: "m-numbers", states: {}, now: NOW, seed: "new" });
    const kinds = plan.steps.map((step) => step.kind);
    expect(plan.adaptive).toBe(true);
    expect(plan.policyVersion).toContain("evidence-branching");
    expect(kinds).toContain("model");
    expect(kinds).toContain("guided-practice");
    expect(kinds).toContain("independent-practice");
    expect(kinds).toContain("mastery-check");
    expect(kinds[kinds.length - 1]).toBe("summary");
    expect(plan.reason.length).toBeGreaterThan(20);
  });

  it("skips a new model when secure, confident evidence supports retrieval and transfer", () => {
    const states = Object.fromEntries(skillsForTopic("m-numbers").map((skill) => {
      let state = emptySkillState(skill.id);
      for (let index = 0; index < 8; index += 1) {
        state = updateSkillState(state, {
          skillId: skill.id,
          questionId: `${skill.id}-${index}`,
          difficulty: 4,
          score: 1,
          maxScore: 1,
          hintsUsed: 0,
          timestamp: NOW - (10 - index) * DAY,
        });
      }
      return [skill.id, state];
    }));
    const plan = buildLessonPlan({ topicId: "m-numbers", states, now: NOW, seed: "secure" });
    const kinds = plan.steps.map((step) => step.kind);
    expect(kinds).not.toContain("model");
    expect(kinds).not.toContain("guided-practice");
    expect(kinds).toContain("application");
    expect(kinds).toContain("mastery-check");
  });

  it("attaches the policy decision that selected every practice target", () => {
    const plan = buildLessonPlan({ topicId: "g-algebra", states: {}, now: NOW, seed: "audit" });
    for (const step of plan.steps) {
      if (step.target) expect(step.target.decision.selectedSkillId).toBe(step.target.skillId);
      step.checks?.forEach((check) => expect(check.decision.selectedSkillId).toBe(check.skillId));
    }
  });

  it("is reproducible for the same evidence and seed", () => {
    const first = buildLessonPlan({ topicId: "cs-data", states: {}, now: NOW, seed: "stable" });
    const second = buildLessonPlan({ topicId: "cs-data", states: {}, now: NOW, seed: "stable" });
    expect(first.steps).toEqual(second.steps);
  });
});
