import { describe, expect, it } from "vitest";
import { SKILLS } from "../../domain/learning/skills";
import { emptyLearningSnapshot } from "../../features/learning/engine";
import { DEFAULT_LEARNING_PREFERENCES } from "../../features/learning/learning-preferences";
import { buildLearnerProfile } from "../../features/learning/profile";
import { validateQuestion } from "../../data/curriculum-registry";
import { validateIndependentAnswer } from "./independent-validation";
import { generateQuestionForTarget } from "./question-generator";

const profile = buildLearnerProfile(
  emptyLearningSnapshot(),
  DEFAULT_LEARNING_PREFERENCES,
  1_700_000_000_000
);

describe("generated assessment publication contracts", () => {
  it("publishes only schema-valid, independently answer-verifiable items across the skill graph", () => {
    let checked = 0;
    const errors: string[] = [];
    for (const skill of SKILLS) {
      for (const blueprint of skill.blueprints) {
        for (let difficulty = blueprint.minDifficulty; difficulty <= blueprint.maxDifficulty; difficulty += 1) {
          // Several seeds exercise each generator's random branches without
          // making the suite depend on one lucky parameter combination.
          for (let seedIndex = 0; seedIndex < 8; seedIndex += 1) {
            const seed = `contract-${skill.id}-${blueprint.id}-${difficulty}-${seedIndex}`;
            try {
              const question = generateQuestionForTarget({
                topicId: skill.topicId,
                skillId: skill.id,
                profile,
                seed,
                difficulty: difficulty as 1 | 2 | 3 | 4 | 5,
                blueprintId: blueprint.id,
              });
              const questionErrors = [
                ...validateQuestion(question),
                ...validateIndependentAnswer(question),
              ];
              if (questionErrors.length) {
                errors.push(`${seed}: ${questionErrors.join("; ")}`);
              }
              if (question.blueprintId !== blueprint.id) {
                errors.push(`${seed}: published the wrong task blueprint`);
              }
              if (question.difficulty !== difficulty) {
                errors.push(`${seed}: published difficulty ${question.difficulty}`);
              }
              checked += 1;
            } catch (error) {
              errors.push(`${seed}: ${(error as Error).message}`);
            }
          }
        }
      }
    }
    expect(errors).toEqual([]);
    expect(checked).toBeGreaterThan(5_000);
  }, 120_000);
});
