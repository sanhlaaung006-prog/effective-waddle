import type { AiSettings } from "../settings/ai-settings";
import { customPresetFor, freeProviderFor } from "../settings/ai-settings";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  signal?: AbortSignal;
}

export interface TutorProvider {
  readonly id: string;
  readonly name: string;
  readonly isPublicFree: boolean;
  complete(request: CompletionRequest): Promise<string>;
  testConnection(model?: string): Promise<string>;
}

export class ProviderError extends Error {
  status?: number;
  retryAfter?: number;

  constructor(message: string, status?: number, retryAfter?: number) {
    super(message);
    this.name = "ProviderError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const TIMEOUT_MS = 45_000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener("abort", abortFromCaller, { once: true });
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (externalSignal?.aborted) throw new ProviderError("Request cancelled.");
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ProviderError("The endpoint took too long to respond. You can retry or use Offline mode.");
    }
    throw new ProviderError("Could not reach the endpoint. Check your connection, browser privacy settings or CORS policy.");
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abortFromCaller);
  }
}

async function responseError(res: Response, providerName: string): Promise<ProviderError> {
  const body = await res.text().catch(() => "");
  const retryAfter = Number(res.headers.get("retry-after")) || undefined;
  if (res.status === 402 || res.status === 429) {
    return new ProviderError(
      `${providerName} is rate-limited right now${retryAfter ? ` — try again in about ${retryAfter}s` : ""}. The offline tutor is still available.`,
      res.status,
      retryAfter
    );
  }
  if (res.status === 413) {
    return new ProviderError("The question and retrieved context are too large for this free endpoint. Try a shorter question or import a smaller document.", 413);
  }
  return new ProviderError(
    `${providerName} returned ${res.status}. ${body.slice(0, 180) || "Please try again later."}`,
    res.status,
    retryAfter
  );
}

function extractContent(data: unknown): string {
  const content = (data as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new ProviderError("The endpoint returned an empty answer.");
  }
  return content.trim();
}

export class OpenAICompatibleProvider implements TutorProvider {
  readonly isPublicFree: boolean = false;

  constructor(
    public readonly id: string,
    public readonly name: string,
    private readonly baseUrl: string,
    private readonly apiKey = ""
  ) {}

  async complete({ model, messages, temperature = 0.4, signal }: CompletionRequest): Promise<string> {
    const base = this.baseUrl.replace(/\/$/, "");
    const res = await fetchWithTimeout(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(this.apiKey.trim() ? { Authorization: `Bearer ${this.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({ model, messages, temperature }),
    }, TIMEOUT_MS, signal);
    if (!res.ok) throw await responseError(res, this.name);
    return extractContent(await res.json());
  }

  async testConnection(model?: string): Promise<string> {
    const base = this.baseUrl.replace(/\/$/, "");
    try {
      const res = await fetchWithTimeout(
        `${base}/models`,
        { headers: this.apiKey.trim() ? { Authorization: `Bearer ${this.apiKey.trim()}` } : {} },
        15_000
      );
      if (res.ok) return `${this.name} is reachable. Chat completions can be used when the selected models are available.`;
      if (res.status === 401 || res.status === 403) throw new ProviderError("The provider rejected the API key.", res.status);
      if (res.status === 404 || res.status === 405) throw new Error("Models endpoint unavailable");
      throw await responseError(res, this.name);
    } catch (error) {
      if (error instanceof ProviderError && error.status) throw error;
      const reply = await this.complete({
        model: model ?? "gpt-4o-mini",
        messages: [{ role: "user", content: "Reply with the single word: ok" }],
      });
      return `Connected — the endpoint replied: “${reply.slice(0, 50)}”`;
    }
  }
}

/**
 * Pollinations Classic: anonymous, keyless and best-effort.
 * Tries its OpenAI-compatible endpoint first, then its documented plain-text endpoint
 * for route/server failures. Rate-limit responses are surfaced rather than retried.
 */
export class PollinationsFreeProvider extends OpenAICompatibleProvider {
  readonly isPublicFree = true;

  constructor(
    id: string,
    name: string,
    baseUrl: string,
    private readonly plainTextUrl: string,
    private readonly modelsUrl: string,
    private readonly maxPromptChars: number
  ) {
    super(id, name, baseUrl);
  }

  async complete(request: CompletionRequest): Promise<string> {
    try {
      return await super.complete(request);
    } catch (error) {
      const status = error instanceof ProviderError ? error.status : undefined;
      if (status === 402 || status === 413 || status === 429) throw error;

      const system = request.messages.find((m) => m.role === "system")?.content ?? "";
      const user = request.messages.filter((m) => m.role !== "system").map((m) => m.content).join("\n\n");
      const prompt = `${system}\n\n${user}`.trim().slice(0, this.maxPromptChars);
      const url = new URL(`${this.plainTextUrl.replace(/\/$/, "")}/${encodeURIComponent(prompt)}`);
      url.searchParams.set("model", request.model);
      const res = await fetchWithTimeout(url.toString(), {}, 35_000, request.signal);
      if (!res.ok) throw await responseError(res, this.name);
      const text = (await res.text()).trim();
      if (!text) throw new ProviderError("The free endpoint returned an empty answer.");
      return text;
    }
  }

  async testConnection(): Promise<string> {
    const res = await fetchWithTimeout(this.modelsUrl, {}, 15_000);
    if (!res.ok) throw await responseError(res, this.name);
    const models = (await res.json()) as { name?: string; description?: string }[];
    const model = models.find((m) => m.name === "openai-fast") ?? models[0];
    return `${this.name} is live — ${model?.name ?? "text model"} is available without an API key.`;
  }
}

export function createTutorProvider(settings: AiSettings): TutorProvider {
  if (settings.connection === "free") {
    const p = freeProviderFor(settings);
    return new PollinationsFreeProvider(p.id, p.name, p.baseUrl, p.plainTextUrl, p.modelsUrl, p.maxPromptChars);
  }
  const preset = customPresetFor(settings);
  return new OpenAICompatibleProvider(
    preset.id,
    preset.name,
    settings.custom.baseUrl,
    settings.custom.apiKey
  );
}
