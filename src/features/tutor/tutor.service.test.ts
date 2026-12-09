import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "../settings/ai-settings";
import { createTutorProvider, type TutorProvider } from "./providers";
import { askTutor } from "./tutor.service";

vi.mock("./providers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./providers")>();
  return { ...actual, createTutorProvider: vi.fn() };
});

const mockedFactory = vi.mocked(createTutorProvider);

function fakeProvider(isPublicFree: boolean, replies: string[]): TutorProvider {
  const complete = vi.fn();
  replies.forEach((reply) => complete.mockResolvedValueOnce(reply));
  return {
    id: "test",
    name: "Test provider",
    isPublicFree,
    complete,
    testConnection: vi.fn(),
  };
}

describe("two-layer tutor orchestration", () => {
  beforeEach(() => mockedFactory.mockReset());

  it("uses both layers automatically for hard questions on private providers", async () => {
    const provider = fakeProvider(false, ["ROUTE:REASONING\nA first draft", "A refined answer"]);
    mockedFactory.mockReturnValue(provider);
    const result = await askTutor({
      question: "Solve 3x + 7 = 22 step by step",
      settings: {
        ...DEFAULT_SETTINGS,
        connection: "custom",
        custom: { ...DEFAULT_SETTINGS.custom, providerId: "custom", fastModel: "fast", reasoningModel: "reason" },
      },
      chunks: [],
    });
    expect(provider.complete).toHaveBeenCalledTimes(2);
    expect(result.layersUsed).toBe(2);
    expect(result.answer).toBe("A refined answer");
  });

  it("passes grounded context and returns visible source references", async () => {
    const provider = fakeProvider(false, ["A derivative is change. [Source 1]"]);
    mockedFactory.mockReturnValue(provider);
    const result = await askTutor({
      question: "Explain the derivative from this reading",
      settings: { ...DEFAULT_SETTINGS, connection: "custom", cavemanMode: true },
      chunks: [{
        id: "mit-1",
        sourceTitle: "MIT · Session 1",
        sourceUrl: "https://ocw.mit.edu/courses/18-01sc/session-1/",
        provider: "mit",
        text: "The derivative measures the instantaneous rate of change.",
      }],
    });
    const request = vi.mocked(provider.complete).mock.calls[0][0];
    expect(request.messages[0].content).toContain("source of truth");
    expect(request.messages[0].content).toContain("Voice: Caveman");
    expect(request.messages[1].content).toContain("https://ocw.mit.edu/courses/18-01sc/session-1/");
    expect(request.messages[1].content).toContain("[Source N] citations");
    expect(result.references).toEqual([{
      title: "MIT · Session 1",
      url: "https://ocw.mit.edu/courses/18-01sc/session-1/",
    }]);
    expect(result.sourceLinks).toEqual(["https://ocw.mit.edu/courses/18-01sc/session-1/"]);
  });

  it("keeps the public free path to one pass unless Deep Mode is requested", async () => {
    const provider = fakeProvider(true, ["ROUTE:REASONING\nA first draft"]);
    mockedFactory.mockReturnValue(provider);
    const result = await askTutor({
      question: "Solve 3x + 7 = 22 step by step",
      settings: DEFAULT_SETTINGS,
      chunks: [],
    });
    expect(provider.complete).toHaveBeenCalledTimes(1);
    expect(result.layersUsed).toBe(1);
    expect(result.answer).toBe("A first draft");
    expect(result.warning).toMatch(/rate-limited/i);
  });
});
