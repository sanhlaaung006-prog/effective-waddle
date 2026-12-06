/* ============================================================
   Two-layer AI tutor
   ------------------------------------------------------------
   Layer 1 — FAST model: cheap/small, answers everyday
             recall & homework-check questions, and decides
             whether a question needs deeper reasoning.
   Layer 2 — REASONING model: invoked for multi-step problems
             (or when "Deep think" is on), receives the fast
             model's draft + retrieved context, and produces
             the final step-by-step teaching answer.

   Provider-agnostic: anything speaking the OpenAI
   /chat/completions API works (OpenAI, DeepSeek,
   OpenRouter, Gemini's OpenAI-compatible endpoint,
   a local Ollama server, ...).

   NOTE (production): in the shipped APK the API key must
   NOT live in the app. Phase 2 puts a small backend proxy
   in front so keys stay secret and usage can be limited.
   Browser-direct calls here are for prototyping/personal use.
   ============================================================ */

import type { Chunk } from "./rag";
import { needsReasoning } from "./rag";

export interface AiSettings {
  providerId: string;
  baseUrl: string;
  apiKey: string;
  fastModel: string;
  reasoningModel: string;
  deepMode: boolean;
}

export const DEFAULT_SETTINGS: AiSettings = {
  providerId: "openai",
  baseUrl: "https://api.openai.com/v1",
  apiKey: "",
  fastModel: "gpt-4o-mini",
  reasoningModel: "gpt-4o",
  deepMode: false,
};

export interface ProviderPreset {
  id: string;
  name: string;
  baseUrl: string;
  fastModel: string;
  reasoningModel: string;
  hint: string;
}

export const PROVIDERS: ProviderPreset[] = [
  {
    id: "openai",
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    fastModel: "gpt-4o-mini",
    reasoningModel: "gpt-4o",
    hint: "Fast: gpt-4o-mini · Reasoning: gpt-4o (or o4-mini). Get a key at platform.openai.com",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    fastModel: "deepseek-chat",
    reasoningModel: "deepseek-reasoner",
    hint: "Very cheap. Fast: deepseek-chat · Reasoning: deepseek-reasoner.",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    fastModel: "openai/gpt-4o-mini",
    reasoningModel: "openai/gpt-4o",
    hint: "One key, hundreds of models. Edit model names to any OpenRouter slug.",
  },
  {
    id: "gemini",
    name: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    fastModel: "gemini-2.0-flash",
    reasoningModel: "gemini-2.0-flash-thinking-exp",
    hint: "Uses Gemini's OpenAI-compatible endpoint. Edit model names if needed.",
  },
  {
    id: "custom",
    name: "Custom / Local (Ollama)",
    baseUrl: "http://localhost:11434/v1",
    fastModel: "llama3.1",
    reasoningModel: "qwen2.5:14b",
    hint: "Local Ollama or any OpenAI-compatible server. Key can be blank for local.",
  },
];

export interface TutorResult {
  answer: string;
  steps: string[];
  layersUsed: 0 | 1 | 2; // 0 = offline knowledge base
  fastModel?: string;
  reasoningModel?: string;
  sources: string[];
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

async function chatCompletion(
  settings: AiSettings,
  model: string,
  messages: ChatMessage[]
): Promise<string> {
  const base = settings.baseUrl.replace(/\/$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(settings.apiKey.trim()
        ? { Authorization: `Bearer ${settings.apiKey.trim()}` }
        : {}),
    },
    body: JSON.stringify({ model, messages, temperature: 0.4 }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Provider returned ${res.status}. ${body.slice(0, 220)} — check the base URL, model name and API key in Settings.`
    );
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim())
    throw new Error("Provider returned an empty answer. Try again or check the model name.");
  return content.trim();
}

const TUTOR_SYSTEM = `You are TutorTwin, a patient expert tutor for GED and Cambridge IGCSE students.
Rules:
- Teach step by step; show working, not just final answers.
- Use ONLY the retrieved context facts where provided; if the context is insufficient, say so and rely on general curriculum knowledge.
- Be encouraging, use short paragraphs and bullet steps.
- End with one short practice question for the student when natural.`;

function contextBlock(chunks: Chunk[]): string {
  if (!chunks.length) return "(no retrieved context)";
  return chunks
    .map((c, i) => `[Source ${i + 1}: ${c.sourceTitle}]\n${c.text}`)
    .join("\n\n");
}

/**
 * Ask the two-layer tutor.
 * - Layer 1 (fast model) always runs when an API is configured.
 * - Layer 2 (reasoning model) runs when the question looks multi-step,
 *   when Layer 1 flags ROUTE:REASONING, or when Deep Mode is on.
 */
export async function askTutor(opts: {
  question: string;
  settings: AiSettings;
  chunks: Chunk[];
}): Promise<TutorResult> {
  const { question, settings, chunks } = opts;
  const steps: string[] = [
    `Retrieved ${chunks.length} relevant chunk${chunks.length === 1 ? "" : "s"} from the curriculum + your library.`,
  ];
  const ctx = contextBlock(chunks);
  const sources = chunks.map((c) => c.sourceTitle);

  // ---- Layer 1: fast model ----
  steps.push(`Layer 1 · ${settings.fastModel} is thinking…`);
  const layer1 = await chatCompletion(settings, settings.fastModel, [
    { role: "system", content: TUTOR_SYSTEM },
    {
      role: "user",
      content: `Retrieved context:\n${ctx}\n\nStudent question: ${question}\n\nIf this needs multi-step reasoning, derivation, comparison or careful evaluation, start your reply with the exact token ROUTE:REASONING on its own first line, then give your best draft. Otherwise answer directly and teach step by step.`,
    },
  ]);

  const flagged = layer1.startsWith("ROUTE:REASONING");
  const draft = flagged ? layer1.replace("ROUTE:REASONING", "").trim() : layer1;
  const heuristic = needsReasoning(question);
  const useLayer2 = settings.deepMode || flagged || heuristic;

  if (!useLayer2) {
    steps.push("Layer 1 answered directly — no deep reasoning needed (saves cost & time).");
    return { answer: draft, steps, layersUsed: 1, fastModel: settings.fastModel, sources };
  }

  // ---- Layer 2: reasoning model ----
  steps.push(
    settings.deepMode
      ? `Deep Mode on → Layer 2 · ${settings.reasoningModel} is reasoning…`
      : `Layer 1 flagged a hard problem → Layer 2 · ${settings.reasoningModel} is reasoning…`
  );
  const final = await chatCompletion(settings, settings.reasoningModel, [
    { role: "system", content: TUTOR_SYSTEM },
    {
      role: "user",
      content: `Retrieved context:\n${ctx}\n\nStudent question: ${question}\n\nA fast first draft said:\n${draft}\n\nNow produce the final teaching answer: correct any errors in the draft, show clean step-by-step working, explain WHY each step works, and finish with a quick check question for the student.`,
    },
  ]);
  steps.push("Layer 2 finished — answer refined with full reasoning.");
  return {
    answer: final,
    steps,
    layersUsed: 2,
    fastModel: settings.fastModel,
    reasoningModel: settings.reasoningModel,
    sources,
  };
}

/** Lightweight connection test for the Settings screen. */
export async function testConnection(settings: AiSettings): Promise<string> {
  const base = settings.baseUrl.replace(/\/$/, "");
  try {
    const res = await fetch(`${base}/models`, {
      headers: settings.apiKey.trim()
        ? { Authorization: `Bearer ${settings.apiKey.trim()}` }
        : {},
    });
    if (res.ok) return `Connected to ${base} (${res.status}). Models endpoint reachable.`;
    return `Reached ${base} but got ${res.status}. The key or URL may be wrong — chat calls may still work on some providers.`;
  } catch (e) {
    // Some providers block /models from browsers; fall back to a tiny chat ping.
    const ping = await chatCompletion(settings, settings.fastModel, [
      { role: "user", content: "Reply with the single word: ok" },
    ]);
    return `Connected — ${settings.fastModel} replied: “${ping.slice(0, 40)}”`;
  }
}
