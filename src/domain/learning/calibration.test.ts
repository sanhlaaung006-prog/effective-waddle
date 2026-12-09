import { describe, expect, it } from "vitest";
import { emptySkillState, estimateMastery, sigmoid, updateSkillState } from "./model";

const DAY = 86_400_000;
const NOW = 1_700_000_000_000;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
}

/**
 * Synthetic recovery check: when responses are generated from a known latent
 * ability, the posterior should rank outcomes better than a constant guess
 * and its probability bins should track observed frequencies.
 *
 * This is a regression test for the mathematics, not evidence of calibration
 * on a real learner population.
 */
describe("learner-model calibration regression", () => {
  it("beats a constant probability and keeps reliability bins close to observed outcomes", () => {
    const random = seededRandom(12_345);
    const predictions: { probability: number; outcome: number }[] = [];

    for (let learner = 0; learner < 600; learner += 1) {
      const trueTheta = -2.5 + random() * 5;
      let state = emptySkillState("m-numbers.order-of-operations");
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const difficulty = 1 + Math.floor(random() * 5);
        const successProbability = sigmoid(trueTheta - (difficulty - 3) * 0.7);
        const correct = random() < successProbability;
        state = updateSkillState(state, {
          skillId: "m-numbers.order-of-operations",
          questionId: `calibration-${learner}-${attempt}`,
          difficulty,
          score: correct ? 1 : 0,
          maxScore: 1,
          hintsUsed: 0,
          timestamp: NOW + attempt * DAY,
        });
      }
      const heldOutOutcome = random() < sigmoid(trueTheta) ? 1 : 0;
      predictions.push({
        probability: estimateMastery(state, NOW + 5 * DAY).probability,
        outcome: heldOutOutcome,
      });
    }

    const brier = predictions.reduce(
      (sum, row) => sum + (row.probability - row.outcome) ** 2,
      0
    ) / predictions.length;
    expect(brier).toBeLessThan(0.22);
    expect(brier).toBeLessThan(0.25); // constant 50% baseline

    const bins = Array.from({ length: 10 }, () => ({ probability: 0, outcome: 0, count: 0 }));
    predictions.forEach((row) => {
      const bin = bins[Math.min(9, Math.floor(row.probability * 10))];
      bin.probability += row.probability;
      bin.outcome += row.outcome;
      bin.count += 1;
    });
    const weightedCalibrationGap = bins.reduce((sum, bin) => {
      if (!bin.count) return sum;
      return sum + Math.abs(bin.probability / bin.count - bin.outcome / bin.count) * bin.count;
    }, 0) / predictions.length;
    expect(weightedCalibrationGap).toBeLessThan(0.08);
  });
});
