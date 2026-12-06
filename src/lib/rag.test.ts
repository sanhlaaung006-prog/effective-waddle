import { describe, expect, it } from "vitest";
import { chunkText, curriculumChunks, needsReasoning, retrieve, tokenize } from "./rag";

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
