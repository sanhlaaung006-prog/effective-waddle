import { describe, expect, it } from "vitest";
import { ALL_TOPICS, SUBJECTS } from "./curriculum";

describe("curriculum integrity", () => {
  it("has unique subject and topic ids", () => {
    const subjectIds = SUBJECTS.map((subject) => subject.id);
    const topicIds = ALL_TOPICS.map(({ topic }) => topic.id);
    expect(new Set(subjectIds).size).toBe(subjectIds.length);
    expect(new Set(topicIds).size).toBe(topicIds.length);
  });

  it("keeps every quiz answer and explanation valid", () => {
    for (const { topic } of ALL_TOPICS) {
      expect(topic.quiz.length).toBeGreaterThan(0);
      for (const question of topic.quiz) {
        expect(question.options.length).toBeGreaterThanOrEqual(2);
        expect(question.answer).toBeGreaterThanOrEqual(0);
        expect(question.answer).toBeLessThan(question.options.length);
        expect(question.explanation.trim()).not.toBe("");
      }
    }
  });
});
