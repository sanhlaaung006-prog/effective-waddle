import type { Chunk } from "../../lib/rag";
import { needsReasoning } from "../../lib/rag";
import type { AiSettings } from "../settings/ai-settings";
import { createTutorProvider, ProviderError } from "./providers";

export interface TutorResult {
  answer: string;
  steps: string[];
  layersUsed: 0 | 1 | 2;
  fastModel?: string;
  reasoningModel?: string;
  sources: string[];
  warning?: string;
}

export const TUTOR_SYSTEM = `You are OpenStart, a patient tutor for middle-grade, high-school and returning self-learners.
Rules:
- Teach step by step; show working, not just final answers.
- Use the retrieved context where relevant. If it is insufficient, say so and use sound general curriculum knowledge.
- Be encouraging, concise and age-appropriate without talking down. Never ask for private information.
- Explain assumed prerequisites and offer a smaller first step when a topic feels too advanced.
- Use short paragraphs and bullet steps.
- End with one short practice question for the student when natural.`;

function contextBlock(chunks: Chunk[], maxChars: number): string {
  if (!chunks.length) return "(no retrieved context)";
  const block = chunks
    .map((c, i) => `[Source ${i + 1}: ${c.sourceTitle}]\n${c.text}`)
    .join("\n\n");
  return block.length > maxChars ? `${block.slice(0, maxChars)}\n[Context truncated for endpoint limits]` : block;
}

export interface AskTutorOptions {
  question: string;
  settings: AiSettings;
  chunks: Chunk[];
  /** Live progress for the UI while a multi-layer request is in flight. */
  onProgress?: (step: string) => void;
  signal?: AbortSignal;
}

/**
 * Two-layer tutor orchestration.
 * Layer 1 always answers first. Layer 2 runs for hard questions on private providers,
 * or whenever Deep Mode is enabled. Public free endpoints use a single pass by default
 * because their anonymous rate limits make an immediate second request unreliable.
 */
export async function askTutor({
  question,
  settings,
  chunks,
  onProgress,
  signal,
}: AskTutorOptions): Promise<TutorResult> {
  const provider = createTutorProvider(settings);
  const steps: string[] = [];
  const emit = (step: string) => {
    steps.push(step);
    onProgress?.(step);
  };

  emit(`Retrieved ${chunks.length} relevant chunk${chunks.length === 1 ? "" : "s"} from the curriculum and library.`);
  const maxContext = provider.isPublicFree ? 6000 : 24000;
  const context = contextBlock(chunks, maxContext);
  const sources = [...new Set(chunks.map((c) => c.sourceTitle))];
  const fastModel = settings.connection === "free" ? "openai-fast" : settings.custom.fastModel;
  const reasoningModel = settings.connection === "free" ? "openai-fast" : settings.custom.reasoningModel;

  emit(`Layer 1 · ${fastModel} is answering.`);
  const layer1 = await provider.complete({
    model: fastModel,
    messages: [
      { role: "system", content: TUTOR_SYSTEM },
      {
        role: "user",
        content: `Retrieved context:\n${context}\n\nStudent question: ${question}\n\nIf this needs multi-step reasoning, derivation, comparison or careful evaluation, start your reply with the exact token ROUTE:REASONING on its own first line, then give your best draft. Otherwise answer directly and teach step by step.`,
      },
    ],
    signal,
  });

  const flagged = /^\s*ROUTE:REASONING/i.test(layer1);
  const draft = layer1.replace(/^\s*ROUTE:REASONING\s*/i, "").trim();
  const shouldRoute = flagged || needsReasoning(question);
  const autoLayer2 = shouldRoute && !provider.isPublicFree;
  const useLayer2 = settings.deepMode || autoLayer2;

  if (!useLayer2) {
    emit(
      shouldRoute && provider.isPublicFree
        ? "Layer 1 answered in one pass. Public free endpoints have a cooldown; use Deep Mode if you want to request a second reasoning pass."
        : "Layer 1 answered directly — no second reasoning pass needed."
    );
    return {
      answer: draft,
      steps,
      layersUsed: 1,
      fastModel,
      sources,
      warning: provider.isPublicFree
        ? "Free public AI is best-effort and rate-limited. Verify important answers with your textbook or teacher."
        : undefined,
    };
  }

  emit(`Layer 2 · ${reasoningModel} is checking the draft and reasoning through the solution.`);
  try {
    const final = await provider.complete({
      model: reasoningModel,
      messages: [
        { role: "system", content: TUTOR_SYSTEM },
        {
          role: "user",
          content: `Retrieved context:\n${context}\n\nStudent question: ${question}\n\nA fast first draft said:\n${provider.isPublicFree ? draft.slice(0, 3000) : draft}\n\nProduce the final teaching answer. Correct any errors, show clean step-by-step working, explain why each step works, and finish with one quick check question.`,
        },
      ],
      signal,
    });
    emit("Layer 2 finished — the answer has been checked and refined.");
    return {
      answer: final,
      steps,
      layersUsed: 2,
      fastModel,
      reasoningModel,
      sources,
      warning: provider.isPublicFree
        ? "Free public AI is best-effort and rate-limited. Verify important answers with your textbook or teacher."
        : undefined,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    emit("Layer 2 could not run, so the Layer 1 answer is shown instead.");
    return {
      answer: draft,
      steps,
      layersUsed: 1,
      fastModel,
      reasoningModel,
      sources,
      warning: `Reasoning pass unavailable: ${reason}`,
    };
  }
}

export async function testConnection(settings: AiSettings): Promise<string> {
  const provider = createTutorProvider(settings);
  const model = settings.connection === "free" ? "openai-fast" : settings.custom.fastModel;
  return provider.testConnection(model);
}

export function friendlyProviderError(error: unknown): string {
  if (error instanceof ProviderError) return error.message;
  return error instanceof Error ? error.message : String(error);
}
