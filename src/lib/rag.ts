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
  /** Original public page, when the chunk came from a web source. */
  sourceUrl?: string;
  provider?: "curriculum" | "notes" | "mit";
}

export interface ImportedDoc {
  id: string;
  title: string;
  text: string;
  chunks: string[];
  addedAt: number;
  chars: number;
  sourceUrl?: string;
  provider?: "notes" | "mit";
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

interface LexicalIndex {
  vocabulary: string[];
  postings: Map<string, Map<number, number>>;
}

// allChunks is memoized by the study provider, so one index serves many questions.
// WeakMap avoids stale indexes when new papers replace the chunk array.
const INDEX_CACHE = new WeakMap<Chunk[], LexicalIndex>();

function lexicalIndexFor(chunks: Chunk[]): LexicalIndex {
  const cached = INDEX_CACHE.get(chunks);
  if (cached) return cached;

  const postings = new Map<string, Map<number, number>>();
  chunks.forEach((chunk, chunkIndex) => {
    const counts = new Map<string, number>();
    tokenize(chunk.text).forEach((token) => counts.set(token, (counts.get(token) ?? 0) + 1));
    counts.forEach((count, token) => {
      const posting = postings.get(token) ?? new Map<number, number>();
      posting.set(chunkIndex, count);
      postings.set(token, posting);
    });
  });
  const index = { vocabulary: [...postings.keys()], postings };
  INDEX_CACHE.set(chunks, index);
  return index;
}

/** Score with a cached inverted index rather than rescanning every paper per query. */
function indexedScores(queryTokens: string[], chunks: Chunk[]): Map<number, number> {
  const index = lexicalIndexFor(chunks);
  const scores = new Map<number, number>();
  queryTokens.forEach((queryToken) => {
    const matchingTerms = index.vocabulary.filter((term) =>
      term.includes(queryToken)
      // Light suffix matching: "derivatives" should find "derivative" and
      // "reading" should find "read", without a heavyweight stemmer.
      || (queryToken.length > 4 && term.length >= 4 && queryToken.startsWith(term) && queryToken.length - term.length <= 3)
    );
    const weight = queryToken.length > 5 ? 1.4 : 1;
    matchingTerms.forEach((term) => {
      index.postings.get(term)?.forEach((count, chunkIndex) => {
        scores.set(chunkIndex, (scores.get(chunkIndex) ?? 0) + count * weight);
      });
    });
  });
  return scores;
}

/**
 * Retrieve with the learner's wording in mind. When they explicitly point at
 * "this MIT reading" or "my library", search those sources first so a long
 * prompt full of generic words cannot bury the very page they just opened.
 */
export function retrieveForQuestion(
  question: string,
  docChunks: Chunk[],
  k = 4
): { chunk: Chunk; score: number }[] {
  const sourceFocused = /\b(mit reading|my library|this (?:reading|passage|page|chapter|text)|source text)\b/i.test(question);
  if (sourceFocused) {
    const wantsMit = /\bmit\b/i.test(question);
    const library = docChunks.filter((chunk) =>
      wantsMit ? chunk.provider === "mit" : chunk.provider === "mit" || chunk.provider === "notes"
    );
    const fallbackLibrary = wantsMit && !library.length
      ? docChunks.filter((chunk) => chunk.provider === "mit" || chunk.provider === "notes")
      : library;
    if (fallbackLibrary.length) {
      const libraryHits = retrieve(question, fallbackLibrary, k);
      if (libraryHits.length) return libraryHits;
      // The learner explicitly named the source. Even if their question uses
      // different words, that source is still the right context to hand over.
      return fallbackLibrary.slice(0, k).map((chunk) => ({ chunk, score: 0 }));
    }
  }
  return retrieve(question, docChunks, k);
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
  const scores = indexedScores(tokens, docChunks);
  const firstToken = tokens[0];
  return [...scores.entries()]
    .map(([chunkIndex, textScore]) => {
      const chunk = docChunks[chunkIndex];
      const titleBoost = chunk.sourceTitle.toLowerCase().includes(firstToken) ? 3 : 0;
      return { chunk, score: textScore + titleBoost };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/* ---------- Offline tutor (works with no API key) ---------- */

const PLAIN_WORDS: Array<[RegExp, string]> = [
  [/\btangents?\b/i, "A tangent line just touches a curve at one point and shows its direction there."],
  [/\bsecants?\b/i, "A secant line joins two points on a curve so you can compare their change."],
  [/\bderivatives?\b/i, "A derivative tells how fast one thing changes when another thing changes."],
  [/\bintegrals?\b/i, "An integral adds many tiny pieces to find a total, such as area under a curve."],
  [/\blimits?\b/i, "A limit is the value something gets closer and closer to."],
  [/\bfunctions?\b/i, "A function is a rule that takes an input and gives one output."],
  [/\bslopes?\b/i, "Slope means how much a line rises or falls as you move along it."],
  [/\b(?:matrix|matrices)\b/i, "A matrix is a grid of numbers that can describe a transformation."],
  [/\beigenvalues?\b/i, "An eigenvalue tells how much a special direction is stretched by a transformation."],
  [/\b(?:velocity|velocities)\b/i, "Velocity is speed in a particular direction."],
  [/\bacceleration\b/i, "Acceleration means velocity is changing."],
  [/\bmomentum\b/i, "Momentum is mass in motion: how hard it is to stop something moving."],
  [/\batoms?\b/i, "An atom is one of the tiny building blocks of matter."],
  [/\bmolecules?\b/i, "A molecule is two or more atoms joined together."],
  [/\bcells?\b/i, "A cell is the small living unit that makes up living things."],
  [/\bgenes?\b/i, "A gene is a piece of inherited instructions inside a living thing."],
  [/\benzymes?\b/i, "An enzyme is a molecule that helps a chemical reaction happen."],
  [/\bacids?\b/i, "An acid is a substance that can donate a proton in a chemical reaction."],
  [/\bbases?\b/i, "A base is a substance that can accept a proton in a chemical reaction."],
];

function plainWordHelp(text: string, question = ""): string[] {
  return PLAIN_WORDS
    .filter(([pattern]) => pattern.test(text))
    .sort((a, b) => Number(b[0].test(question)) - Number(a[0].test(question)))
    .slice(0, 3)
    .map(([, explanation]) => explanation);
}

function sourceLabel(chunk: Chunk): string {
  return `${chunk.sourceTitle}${chunk.sourceUrl ? ` · ${chunk.sourceUrl}` : ""}`;
}

export function offlineAnswer(
  question: string,
  docChunks: Chunk[],
  caveman = true
): {
  answer: string;
  sources: string[];
  sourceUrls: string[];
  references: Array<{ title: string; url?: string }>;
  usedReasoning: boolean;
} {
  const hits = retrieveForQuestion(question, docChunks, 3);
  const libraryHits = hits.filter((hit) => hit.chunk.provider === "mit" || hit.chunk.provider === "notes");
  const topics = ALL_TOPICS.filter(({ topic }) => {
    const hay = `${topic.title} ${topic.summary} ${topic.keyPoints.join(" ")}`.toLowerCase();
    return tokenize(question).some((t) => hay.includes(t));
  }).slice(0, 2);

  if (!hits.length && !topics.length) {
    return {
      answer: caveman
        ? "I don’t have enough of that text in your library yet. Open an MIT reading and add it here, paste some notes, or ask about a chapter like fractions, Newton’s laws or acids. Then I can point to the exact words I used."
        : "I couldn't find that in the built-in curriculum or your imported papers yet. Try a topic such as Pythagoras, fractions, Newton’s laws or acids, or add MIT reading in the Reader tab.",
      sources: [],
      sourceUrls: [],
      references: [],
      usedReasoning: false,
    };
  }

  const parts: string[] = [];
  let usedHits = hits;
  if (libraryHits.length) {
    // A learner's own MIT/library source wins over a coincidental built-in
    // curriculum keyword. This keeps the answer grounded in the text they read.
    usedHits = libraryHits;
    const best = libraryHits[0].chunk;
    const excerpt = best.text.slice(0, 520);
    const help = plainWordHelp(libraryHits.map((hit) => hit.chunk.text).join(" "), question);
    const simpleLead = help[0] ?? "Start with the first sentence below. It carries the main idea.";
    parts.push(
      caveman
        ? `I found the part of your reading that matches. Here is the simple version first:\n\n${simpleLead}${help.length > 1 ? `\n${help.slice(1).map((item) => `• ${item}`).join("\n")}` : ""}\n\nNow read the exact words from **${best.sourceTitle}**:\n“${excerpt}${best.text.length > excerpt.length ? "…" : ""}”`
        : `The most relevant passage from your library is:\n\nFrom **${best.sourceTitle}**:\n“${excerpt}${best.text.length > excerpt.length ? "…" : ""}”${help.length ? `\n\nSmall word help:\n${help.map((item) => `• ${item}`).join("\n")}` : ""}`
    );
    parts.push(
      caveman
        ? "Say the main idea back in your own words. It does not need to sound fancy. Open the source link below for the full paragraph."
        : "Use the source link below to verify the passage in its full context."
    );
  } else if (topics.length) {
    const t = topics[0];
    usedHits = hits;
    parts.push(caveman
      ? `Here’s the simple version of **${t.topic.title}**.\n\n${t.topic.summary}\n\nHold onto these ideas:\n${t.topic.keyPoints.map((p) => `• ${p}`).join("\n")}`
      : `Let's break down **${t.topic.title}** (${t.subject.name}):\n\n${t.topic.summary}\n\nKey points:\n${t.topic.keyPoints.map((p) => `• ${p}`).join("\n")}`
    );
    if (t.topic.formulas.length)
      parts.push(`Formulas to remember:\n${t.topic.formulas.map((f) => `• ${f}`).join("\n")}`);
    parts.push(
      `Worked example — ${t.topic.example.question}\n${t.topic.example.working.join("\n")}\nAnswer: **${t.topic.example.answer}**`
    );
    parts.push(caveman
      ? "Now try to say that idea back in your own words. If it still feels foggy, ask me for another example — no need to start over."
      : "Ask a follow-up for another example, or open the related chapter for the full explanation."
    );
  } else {
    parts.push(
      `${caveman ? "I found this in your reading:" : "From your materials, the most relevant part is:"}\n\n${hits.map((h) => `“${h.chunk.text.slice(0, 520)}${h.chunk.text.length > 520 ? "…" : ""}”`).join("\n\n")}`
    );
    parts.push(
      "Ask me to explain one sentence from that passage, or switch to Free online for a fuller plain-language explanation."
    );
  }

  const uniqueReferences = new Map<string, { title: string; url?: string }>();
  for (const hit of usedHits) {
    const key = `${hit.chunk.sourceTitle}|${hit.chunk.sourceUrl ?? ""}`;
    if (!uniqueReferences.has(key)) {
      uniqueReferences.set(key, {
        title: hit.chunk.sourceTitle,
        ...(hit.chunk.sourceUrl ? { url: hit.chunk.sourceUrl } : {}),
      });
    }
  }
  return {
    answer: parts.join("\n\n"),
    sources: [...new Set(usedHits.map((h) => h.chunk.sourceTitle))],
    sourceUrls: [...new Set(usedHits.map((h) => h.chunk.sourceUrl).filter((url): url is string => Boolean(url)))],
    references: [...uniqueReferences.values()],
    usedReasoning: false,
  };
}

/** Rough routing heuristic for the offline/demo path. */
export function needsReasoning(question: string): boolean {
  return /\b(solve|derive|prove|compare|why|explain how|step by step|worked|calculate|essay|analyze|analyse|evaluate|difference between|word problem)\b/i.test(
    question
  );
}
