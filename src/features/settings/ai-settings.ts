/* AI connection configuration. Keyless public endpoints are the default; private providers remain optional. */

export type ConnectionMode = "free" | "offline" | "custom";

export interface CustomAiConfig {
  providerId: string;
  baseUrl: string;
  apiKey: string;
  fastModel: string;
  reasoningModel: string;
}

export interface AiSettings {
  connection: ConnectionMode;
  freeProviderId: string;
  custom: CustomAiConfig;
  deepMode: boolean;
  /** Plain-language "Caveman" explanations instead of academic phrasing. */
  cavemanMode: boolean;
}

export interface FreeProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  modelsUrl: string;
  model: string;
  plainTextUrl: string;
  description: string;
  /** Public free endpoints are rate-limited and should not be treated as production infrastructure. */
  rateLimitNote: string;
  maxPromptChars: number;
}

export interface CustomProviderPreset extends Omit<CustomAiConfig, "providerId"> {
  id: string;
  name: string;
  hint: string;
  requiresKey: boolean;
}

export const FREE_PROVIDERS: FreeProviderPreset[] = [
  {
    id: "pollinations-classic",
    name: "Pollinations Classic",
    baseUrl: "https://text.pollinations.ai/openai",
    modelsUrl: "https://text.pollinations.ai/models",
    model: "openai-fast",
    plainTextUrl: "https://text.pollinations.ai",
    description: "Free, anonymous AI. No account or API key.",
    rateLimitNote: "Best effort with public rate limits. Answers may be slower or unavailable.",
    maxPromptChars: 12000,
  },
];

export const CUSTOM_PROVIDERS: CustomProviderPreset[] = [
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    fastModel: "gpt-4o-mini",
    reasoningModel: "gpt-4o",
    hint: "Uses your OpenAI API key.",
    requiresKey: true,
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    apiKey: "",
    fastModel: "deepseek-chat",
    reasoningModel: "deepseek-reasoner",
    hint: "Uses your DeepSeek API key.",
    requiresKey: true,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: "",
    fastModel: "openai/gpt-4o-mini",
    reasoningModel: "openai/gpt-4o",
    hint: "Uses your OpenRouter API key.",
    requiresKey: true,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: "",
    fastModel: "gemini-2.0-flash",
    reasoningModel: "gemini-2.0-flash-thinking-exp",
    hint: "Uses your Google AI API key.",
    requiresKey: true,
  },
  {
    id: "custom",
    name: "Custom or local server",
    baseUrl: "http://localhost:11434/v1",
    apiKey: "",
    fastModel: "llama3.1",
    reasoningModel: "qwen2.5:14b",
    hint: "Any OpenAI-compatible endpoint. Local servers can leave the key blank.",
    requiresKey: false,
  },
];

export const DEFAULT_SETTINGS: AiSettings = {
  connection: "free",
  freeProviderId: FREE_PROVIDERS[0].id,
  custom: {
    providerId: "openai",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    fastModel: "gpt-4o-mini",
    reasoningModel: "gpt-4o",
  },
  deepMode: false,
  cavemanMode: true,
};

/** Sanitize persisted settings so retired or malformed values fall back to keyless online mode. */
export function normalizeSettings(value: unknown): AiSettings {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<AiSettings> & {
    connection?: string;
  };
  const connection: ConnectionMode =
    raw.connection === "offline" || raw.connection === "custom" || raw.connection === "free"
      ? raw.connection
      : "free";

  return {
    connection,
    freeProviderId: FREE_PROVIDERS.some((provider) => provider.id === raw.freeProviderId)
      ? raw.freeProviderId!
      : DEFAULT_SETTINGS.freeProviderId,
    custom: {
      ...DEFAULT_SETTINGS.custom,
      ...(raw.custom && typeof raw.custom === "object" ? raw.custom : {}),
    },
    deepMode: Boolean(raw.deepMode),
    cavemanMode: raw.cavemanMode !== false,
  };
}

export function freeProviderFor(settings: AiSettings): FreeProviderPreset {
  return FREE_PROVIDERS.find((provider) => provider.id === settings.freeProviderId) ?? FREE_PROVIDERS[0];
}

export function customPresetFor(settings: AiSettings): CustomProviderPreset {
  return CUSTOM_PROVIDERS.find((provider) => provider.id === settings.custom.providerId) ?? CUSTOM_PROVIDERS[0];
}

/** Free mode needs no setup. Custom mode is usable when its endpoint/models exist and a key is supplied if required. */
export function isTutorOnline(settings: AiSettings): boolean {
  if (settings.connection === "free") return true;
  if (settings.connection === "offline") return false;
  const preset = customPresetFor(settings);
  const config = settings.custom;
  return Boolean(config.baseUrl && config.fastModel && (!preset.requiresKey || config.apiKey.trim()));
}

export function connectionLabel(settings: AiSettings): string {
  if (settings.connection === "free") return "Free online";
  if (settings.connection === "offline") return "Offline";
  return customPresetFor(settings).name;
}