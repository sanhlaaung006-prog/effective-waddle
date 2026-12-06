import type { Chunk } from "../../lib/rag";
import { GATEWAY_URL } from "../../config/env";
import type { AiSettings } from "../settings/ai-settings";
import type { TutorResult } from "./tutor.service";

interface GatewayTutorResponse {
  answer: string;
  steps: string[];
  layers_used: 0 | 1 | 2;
  provider?: string;
  warning?: string;
}

function gatewayContext(chunks: Chunk[]): string {
  return chunks
    .map((chunk, index) => `[Source ${index + 1}: ${chunk.sourceTitle}]\n${chunk.text}`)
    .join("\n\n")
    .slice(0, 8000);
}

/** Browser client for the Rust gateway. Provider credentials never enter the browser. */
async function gatewayFetch(url: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (signal?.aborted) throw new Error("Request cancelled.");
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The Rust gateway took too long to respond.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export async function askGateway(opts: {
  question: string;
  settings: AiSettings;
  chunks: Chunk[];
  signal?: AbortSignal;
}): Promise<TutorResult> {
  if (!GATEWAY_URL) throw new Error("No Rust gateway URL is configured for this build.");
  const response = await gatewayFetch(`${GATEWAY_URL}/api/tutor`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: opts.question,
      context: gatewayContext(opts.chunks),
      deep_mode: opts.settings.deepMode,
    }),
  }, opts.signal);

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Gateway returned ${response.status}. ${detail.slice(0, 180)}`);
  }

  const data = (await response.json()) as GatewayTutorResponse;
  return {
    answer: data.answer,
    steps: data.steps,
    layersUsed: data.layers_used,
    fastModel: data.provider ?? "Rust gateway",
    reasoningModel: data.provider,
    sources: [...new Set(opts.chunks.map((chunk) => chunk.sourceTitle))],
    warning: data.warning,
  };
}

export async function testGateway(): Promise<string> {
  if (!GATEWAY_URL) throw new Error("No Rust gateway URL is configured for this build.");
  const response = await gatewayFetch(`${GATEWAY_URL}/api/health`, { method: "GET" });
  if (!response.ok) throw new Error(`Gateway health check returned ${response.status}.`);
  const data = (await response.json()) as { status: string; providers?: number };
  return `Rust gateway is reachable — ${data.providers ?? 0} provider route${data.providers === 1 ? "" : "s"} available.`;
}
