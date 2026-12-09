import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, freeProviderFor, isTutorOnline, normalizeSettings } from "./ai-settings";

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

  it("retires the removed gateway mode safely when loading old settings", () => {
    const migrated = normalizeSettings({ ...DEFAULT_SETTINGS, connection: "gateway" });
    expect(migrated.connection).toBe("free");
    expect(isTutorOnline(migrated)).toBe(true);
  });
});
