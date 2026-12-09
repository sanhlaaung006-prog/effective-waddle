import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createChatSession,
  normalizeHistory,
  revealTokens,
  sessionPreview,
  STREAM_TOKENS_PER_SECOND,
  titleFromQuestion,
  tokenizeForStream,
  updateSession,
} from "./chat-history";

afterEach(() => {
  vi.useRealTimers();
});

describe("chat history", () => {
  it("creates a titled session after the first question", () => {
    const session = createChatSession(100);
    expect(titleFromQuestion("  Explain   Pythagoras simply ")).toBe("Explain Pythagoras simply");
    expect(session.messages).toEqual([]);

    const updated = updateSession(
      { sessions: [session], activeId: session.id },
      session.id,
      (current) => ({
        ...current,
        title: titleFromQuestion("Explain Pythagoras simply"),
        messages: [{ id: "m1", role: "user", content: "Explain Pythagoras simply" }],
      })
    ).sessions[0];

    expect(updated.title).toBe("Explain Pythagoras simply");
    expect(sessionPreview(updated)).toBe("Explain Pythagoras simply");
  });

  it("validates persisted sessions and repairs the active id", () => {
    const valid = createChatSession(200);
    const history = normalizeHistory({
      activeId: "missing",
      sessions: [
        valid,
        { id: "broken", messages: [{ role: "system", content: "do not keep" }] },
        null,
      ],
    });

    expect(history.activeId).toBe(valid.id);
    expect(history.sessions).toHaveLength(2);
    expect(history.sessions.find((session) => session.id === "broken")?.messages).toEqual([]);
  });

  it("keeps whitespace in stream tokens", () => {
    expect(tokenizeForStream("one two\nthree")).toEqual(["one ", "two\n", "three"]);
  });
});

describe("controlled response streaming", () => {
  it("reveals tokens at the configured rate", async () => {
    vi.useFakeTimers();
    const updates: string[] = [];
    const controller = new AbortController();
    const done = revealTokens("one two three", (partial) => updates.push(partial), controller.signal);

    await vi.advanceTimersByTimeAsync(0);
    expect(updates).toEqual(["one "]);

    await vi.advanceTimersByTimeAsync(1000 / STREAM_TOKENS_PER_SECOND);
    expect(updates[updates.length - 1]).toBe("one two ");

    await vi.advanceTimersByTimeAsync(1000 / STREAM_TOKENS_PER_SECOND);
    expect(updates[updates.length - 1]).toBe("one two three");
    await vi.advanceTimersByTimeAsync(1000 / STREAM_TOKENS_PER_SECOND);
    await expect(done).resolves.toBeUndefined();
  });

  it("stops revealing immediately when cancelled", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const done = revealTokens("one two three", () => undefined, controller.signal);
    controller.abort();
    await expect(done).rejects.toMatchObject({ name: "AbortError" });
  });
});
