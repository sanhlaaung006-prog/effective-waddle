import { GATEWAY_URL, gatewayAvailable } from "../../config/env";

/* AI connection configuration. Keyless public endpoints are the default; private providers remain optional. */

export type ConnectionMode = "gateway" | "offline" | "free" | "custom";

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
    description: "Free, anonymous, OpenAI-compatible public text endpoint. No account or API key.",
    rateLimitNote: "Best effort, one request at a time with a public cooldown and daily cap. Answers may be slower or unavailable.",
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
    hint: "Private provider. Requires an API key; browser calls should move behind a backend proxy before launch.",
    requiresKey: true,
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    apiKey: "",
    fastModel: "deepseek-chat",
    reasoningModel: "deepseek-reasoner",
    hint: "Uses separate fast and reasoning models. Requires a DeepSeek API key.",
    requiresKey: true,
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: "",
    fastModel: "openai/gpt-4o-mini",
    reasoningModel: "openai/gpt-4o",
    hint: "One provider account with many model choices. Requires an API key.",
    requiresKey: true,
  },
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey: "",
    fastModel: "gemini-2.0-flash",
    reasoningModel: "gemini-2.0-flash-thinking-exp",
    hint: "Gemini's OpenAI-compatible endpoint. Requires a Google AI API key.",
    requiresKey: true,
  },
  {
    id: "custom",
    name: "Custom or local server",
    baseUrl: "http://localhost:11434/v1",
    apiKey: "",
    fastModel: "llama3.1",
    reasoningModel: "qwen2.5:14b",
    hint: "Any OpenAI-compatible endpoint. Local Ollama servers can leave the key blank.",
    requiresKey: false,
  },
];

export const DEFAULT_SETTINGS: AiSettings = {
  connection: GATEWAY_URL ? "gateway" : "free",
  freeProviderId: FREE_PROVIDERS[0].id,
  custom: {
    providerId: "openai",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    fastModel: "gpt-4o-mini",
    reasoningModel: "gpt-4o",
  },
  deepMode: false,
};

export function freeProviderFor(settings: AiSettings): FreeProviderPreset {
  return FREE_PROVIDERS.find((p) => p.id === settings.freeProviderId) ?? FREE_PROVIDERS[0];
}

export function customPresetFor(settings: AiSettings): CustomProviderPreset {
  return CUSTOM_PROVIDERS.find((p) => p.id === settings.custom.providerId) ?? CUSTOM_PROVIDERS[0];
}

/** Free mode needs no setup. Custom mode is usable when its endpoint/models exist and a key is supplied if required. */
export function isTutorOnline(settings: AiSettings): boolean {
  if (settings.connection === "gateway") return gatewayAvailable;
  if (settings.connection === "free") return true;
  if (settings.connection === "offline") return false;
  const preset = customPresetFor(settings);
  const c = settings.custom;
  return Boolean(c.baseUrl && c.fastModel && (!preset.requiresKey || c.apiKey.trim()));
}

export function connectionLabel(settings: AiSettings): string {
  if (settings.connection === "gateway") return "Rust gateway";
  if (settings.connection === "free") return `${freeProviderFor(settings).name} · free`;
  if (settings.connection === "offline") return "Offline knowledge base";
  return customPresetFor(settings).name;
}

export { gatewayAvailable };
