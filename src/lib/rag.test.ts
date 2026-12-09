import { describe, expect, it } from "vitest";
import { chunkText, curriculumChunks, needsReasoning, offlineAnswer, retrieve, retrieveForQuestion, tokenize } from "./rag";

describe("rag", () => {
  it("removes stopwords and short tokens", () => {
    expect(tokenize("How do I calculate the percentage change?")).toEqual(["calculate", "percentage", "change"]);
  });

  it("returns one chunk for short text and bounded chunks for long text", () => {
    expect(chunkText("Short lesson.")).toEqual(["Short lesson."]);
    const long = "Sentence about forces and motion. ".repeat(150);
    const chunks = chunkText(long, 500, 80);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 520)).toBe(true);
  });

  it("retrieves relevant curriculum context", () => {
    const chunks = curriculumChunks();
    const results = retrieve("How do I calculate percentage change?", chunks, 3);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].chunk.sourceTitle.toLowerCase()).toContain("numbers");
  });

  it("routes multi-step questions to the reasoning path", () => {
    expect(needsReasoning("Solve this step by step")).toBe(true);
    expect(needsReasoning("What is the capital of France?")).toBe(false);
  });
});

describe("retrieval indexing", () => {
  it("retrieves from a large paper set without rescanning text per query", () => {
    const chunks: Parameters<typeof retrieve>[1] = Array.from({ length: 1_500 }, (_, index) => ({
      id: `paper-${index}`,
      sourceTitle: `Practice paper ${index + 1}`,
      text: `Question ${index + 1} about ${index === 1_234 ? "simultaneous equations and elimination" : "general arithmetic"}.`,
    }));
    const first = retrieve("How do I solve simultaneous equations?", chunks, 3);
    expect(first[0].chunk.id).toBe("paper-1234");
    const second = retrieve("simultaneous equations", chunks, 3);
    expect(second[0].chunk.id).toBe("paper-1234");
  });
});

describe("source-grounded offline answers", () => {
  it("prioritises the MIT page when the question points at this reading", () => {
    const mitChunk = {
      id: "mit-source",
      sourceTitle: "Single Variable Calculus — Session 1: Introduction to Derivatives",
      sourceUrl: "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/pages/session-1/",
      provider: "mit" as const,
      text: "The derivative measures the instantaneous rate of change of a function. It is the slope of the tangent line at a point.",
    };
    const question = "Use the MIT reading “Session 1: Introduction to Derivatives” in my library. Explain the main ideas in simple natural language, with one everyday example.";
    const hits = retrieveForQuestion(question, [...curriculumChunks(), mitChunk], 4);
    expect(hits[0].chunk.id).toBe("mit-source");
    expect(hits.some((hit) => hit.chunk.provider === "mit")).toBe(true);
  });

  it("prefers an imported MIT passage over a coincidental built-in topic", () => {
    const mitChunk = {
      id: "mit-1",
      sourceTitle: "MIT · Single Variable Calculus · Session 1",
      sourceUrl: "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/pages/session-1/",
      provider: "mit" as const,
      text: "The derivative measures the instantaneous rate of change of a function. It is the slope of the tangent line at a point.",
    };
    const answer = offlineAnswer("What does derivative mean in this MIT reading?", [mitChunk], true);
    expect(answer.answer).toContain("part of your reading that matches");
    expect(answer.answer).toContain("instantaneous rate of change");
    expect(answer.sources).toEqual([mitChunk.sourceTitle]);
    expect(answer.sourceUrls).toEqual([mitChunk.sourceUrl]);
  });
});
