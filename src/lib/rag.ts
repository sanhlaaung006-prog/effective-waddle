/* ============================================================
   RAG engine (runs fully on-device)
   ------------------------------------------------------------
   Instead of "training" a model on past papers, TutorTwin
   indexes documents into chunks and retrieves the most
   relevant ones at question time. This is how modern AI
   tutors work: fast to update, no retraining, sources can
   be shown to the student.

   Pipeline:  import text -> chunk (~800 chars, overlap)
              -> keyword scoring (TF-style) -> top-k chunks
   Phase 2 roadmap: swap keyword scoring for embeddings +
   a vector database on the backend.
   ============================================================ */

import { ALL_TOPICS } from "../data/curriculum";

export interface Chunk {
  id: string;
  sourceTitle: string;
  text: string;
}

export interface ImportedDoc {
  id: string;
  title: string;
  text: string;
  chunks: string[];
  addedAt: number;
  chars: number;
}

const STOPWORDS = new Set(
  "the a an and or of to in is are was were be been being what why how when where which who whom this that these those it its as at on for with by from explain please tell me about give help i you he she we they my your do does did can could should would".split(
    " "
  )
);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

/** Split a document into overlapping chunks suitable for retrieval. */
export function chunkText(text: string, size = 800, overlap = 120): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  const chunks: string[] = [];
  let i = 0;
  while (i < clean.length) {
    let end = Math.min(i + size, clean.length);
    // Prefer breaking at a sentence/word boundary near the limit.
    if (end < clean.length) {
      const slice = clean.slice(i, end);
      const lastSentence = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
      const lastSpace = slice.lastIndexOf(" ");
      const cut = lastSentence > size * 0.5 ? lastSentence + 1 : lastSpace;
      if (cut > 0) end = i + cut;
    }
    chunks.push(clean.slice(i, end).trim());
    if (end >= clean.length) break;
    i = Math.max(end - overlap, i + 1);
  }
  return chunks.filter(Boolean);
}

/** Score a text against query tokens (simple TF with title boost). */
function scoreText(queryTokens: string[], text: string, titleBoost = 0): number {
  const lower = text.toLowerCase();
  let score = titleBoost;
  for (const tok of queryTokens) {
    const count = lower.split(tok).length - 1;
    if (count > 0) score += count * (tok.length > 5 ? 1.4 : 1);
    // Exact phrase bonus
  }
  return score;
}

/** Built-in curriculum as retrievable chunks (always available, offline). */
export function curriculumChunks(): Chunk[] {
  return ALL_TOPICS.flatMap(({ subject, topic }) => [
    {
      id: `curr-${topic.id}`,
      sourceTitle: `${subject.name} — ${topic.title}`,
      text: [
        `${subject.name} (${subject.code}): ${topic.title}. ${topic.summary}`,
        `Key points: ${topic.keyPoints.join(" ")}`,
        topic.formulas.length ? `Formulas: ${topic.formulas.join("; ")}.` : "",
        `Worked example: ${topic.example.question} Working: ${topic.example.working.join(" ")} Answer: ${topic.example.answer}.`,
      ]
        .filter(Boolean)
        .join(" "),
    },
  ]);
}

/** Retrieve the top-k most relevant chunks for a question. */
export function retrieve(
  question: string,
  docChunks: Chunk[],
  k = 4
): { chunk: Chunk; score: number }[] {
  const tokens = tokenize(question);
  if (!tokens.length) return [];
  return docChunks
    .map((chunk) => ({
      chunk,
      score: scoreText(tokens, chunk.text, chunk.sourceTitle.toLowerCase().includes(tokens[0]) ? 3 : 0),
    }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/* ---------- Offline tutor (works with no API key) ---------- */

export function offlineAnswer(
  question: string,
  docChunks: Chunk[]
): { answer: string; sources: string[]; usedReasoning: boolean } {
  const hits = retrieve(question, docChunks, 3);
  const topics = ALL_TOPICS.filter(({ topic }) => {
    const hay = `${topic.title} ${topic.summary} ${topic.keyPoints.join(" ")}`.toLowerCase();
    return tokenize(question).some((t) => hay.includes(t));
  }).slice(0, 2);

  if (!hits.length && !topics.length) {
    return {
      answer:
        "I couldn't find that in the built-in curriculum or your imported papers yet. Try asking about a topic like \"Pythagoras\", \"fractions\", \"Newton's laws\", \"acids\" or \"main idea\" — or import a past paper in the Library tab and ask me from it.\n\nTip: in Settings you can add an AI provider API key to unlock full two-layer tutoring on any question.",
      sources: [],
      usedReasoning: false,
    };
  }

  const parts: string[] = [];
  if (topics.length) {
    const t = topics[0];
    parts.push(
      `Let's break down **${t.topic.title}** (${t.subject.name}):\n\n${t.topic.summary}\n\nKey points:\n${t.topic.keyPoints.map((p) => `• ${p}`).join("\n")}`
    );
    if (t.topic.formulas.length)
      parts.push(`Formulas to remember:\n${t.topic.formulas.map((f) => `• ${f}`).join("\n")}`);
    parts.push(
      `Worked example — ${t.topic.example.question}\n${t.topic.example.working.join("\n")}\nAnswer: **${t.topic.example.answer}**`
    );
    parts.push(
      `Now you try: head to the Quiz tab and pick “${t.topic.title}” — or ask me a follow-up like “explain ${t.topic.title} with another example”.`
    );
  } else {
    parts.push(
      `From your materials, the most relevant part is:\n\n${hits.map((h) => `“${h.chunk.text.slice(0, 420)}${h.chunk.text.length > 420 ? "…" : ""}”`).join("\n\n")}`
    );
    parts.push(
      "Try rephrasing with the exact topic words (e.g. “forces”, “percentages”, “inference”), or add an API key in Settings for full AI explanations."
    );
  }

  return {
    answer: parts.join("\n\n"),
    sources: hits.map((h) => h.chunk.sourceTitle),
    usedReasoning: false,
  };
}

/** Rough routing heuristic for the offline/demo path. */
export function needsReasoning(question: string): boolean {
  return /\b(solve|derive|prove|compare|why|explain how|step by step|worked|calculate|essay|analyze|analyse|evaluate|difference between|word problem)\b/i.test(
    question
  );
}
