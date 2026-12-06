import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider, PollinationsFreeProvider } from "./providers";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("provider adapters", () => {
  it("calls OpenAI-compatible endpoints without an Authorization header when no key is configured", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ choices: [{ message: { content: "A clear answer" } }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new OpenAICompatibleProvider("local", "Local", "http://localhost:11434/v1");
    await expect(provider.complete({ model: "llama3", messages: [{ role: "user", content: "Hello" }] })).resolves.toBe("A clear answer");
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.headers).not.toHaveProperty("Authorization");
  });

  it("falls back to the documented plain-text endpoint if the free chat route fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("server error", { status: 500 }))
      .mockResolvedValueOnce(new Response("Fallback answer", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const provider = new PollinationsFreeProvider(
      "pollinations",
      "Pollinations",
      "https://text.pollinations.ai/openai",
      "https://text.pollinations.ai",
      "https://text.pollinations.ai/models",
      12000
    );
    await expect(
      provider.complete({ model: "openai-fast", messages: [{ role: "user", content: "Explain forces" }] })
    ).resolves.toBe("Fallback answer");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
