import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, freeProviderFor, isTutorOnline } from "./ai-settings";

describe("AI settings", () => {
  it("starts with a keyless online provider", () => {
    expect(DEFAULT_SETTINGS.connection).toBe("free");
    expect(freeProviderFor(DEFAULT_SETTINGS).baseUrl).toMatch(/^https:\/\//);
    expect(isTutorOnline(DEFAULT_SETTINGS)).toBe(true);
  });

  it("does not require a key for free or offline mode", () => {
    expect(isTutorOnline({ ...DEFAULT_SETTINGS, connection: "offline" })).toBe(false);
    expect(
      isTutorOnline({
        ...DEFAULT_SETTINGS,
        connection: "custom",
        custom: { ...DEFAULT_SETTINGS.custom, providerId: "openai", apiKey: "" },
      })
    ).toBe(false);
  });
});
