import type { Subject, Topic } from "../../data/curriculum";
import type {
  AssessmentQuestion,
  LearningObjective,
  MultipleChoiceQuestion,
  NumericQuestion,
  QuestionType,
  ShortTextQuestion,
  TrueFalseQuestion,
} from "../../data/curriculum-registry";
import type { LearnerProfile } from "../../features/learning/profile";

export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface GenerationContext {
  subject: Subject;
  topic: Topic;
  objective: LearningObjective;
  difficulty: Difficulty;
  type: QuestionType;
  seed: string;
  index: number;
  rng: () => number;
  profile: LearnerProfile;
}

export type QuestionGenerator = (context: GenerationContext) => AssessmentQuestion | null;

export function hashSeed(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededRandom(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick<T>(rng: () => number, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)];
}

export function shuffle<T>(rng: () => number, values: readonly T[]): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatNumber(value: number, digits = 2): string {
  const rounded = round(value, digits);
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/0+$/, "").replace(/\.$/, "");
}

export function gcd(a: number, b: number): number {
  let left = Math.abs(a);
  let right = Math.abs(b);
  while (right) [left, right] = [right, left % right];
  return left || 1;
}

export function fractionLabel(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator);
  const top = numerator / divisor;
  const bottom = denominator / divisor;
  return bottom === 1 ? String(top) : `${top}/${bottom}`;
}

function baseQuestion(context: GenerationContext, templateId: string, type: QuestionType) {
  const safeSeed = context.seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-48);
  return {
    id: `generated:${context.topic.id}:${safeSeed}:${context.index}:${templateId}`,
    qualification: context.subject.board,
    subjectId: context.subject.id,
    topicId: context.topic.id,
    objectiveId: context.objective.id,
    difficulty: context.difficulty,
    estimatedSeconds: 35 + context.difficulty * 15 + (type === "matching" || type === "ordering" ? 30 : 0),
    sourceReferences: [],
    verificationStatus: "unverified" as const,
  };
}

export function buildOptions(
  correct: string,
  candidates: readonly (string | number)[],
  rng: () => number,
  format: (value: string | number) => string = String
): { options: string[]; correctIndex: number } {
  const correctLabel = format(correct);
  const labels: string[] = [];
  const seen = new Set([correctLabel]);
  shuffle(rng, candidates).forEach((candidate) => {
    const label = format(candidate);
    if (!seen.has(label) && labels.length < 3) {
      seen.add(label);
      labels.push(label);
    }
  });

  const numericCorrect = Number(correctLabel.replace(/[^0-9+\-.]/g, ""));
  if (Number.isFinite(numericCorrect) && /^-?\d+(\.\d+)?$/.test(correctLabel)) {
    let step = Math.max(1, Math.round(Math.abs(numericCorrect) * 0.1));
    let offset = 1;
    while (labels.length < 3) {
      const label = format(round(numericCorrect + step * offset, 4));
      if (!seen.has(label)) {
        seen.add(label);
        labels.push(label);
      }
      offset += 1;
      if (offset > 12) {
        step += 1;
        offset = 1;
      }
    }
  }

  if (labels.length < 3) throw new Error(`Not enough distractors for ${correctLabel}`);
  const options = shuffle(rng, [correctLabel, ...labels]);
  return { options, correctIndex: options.indexOf(correctLabel) };
}

export function multipleChoice(
  context: GenerationContext,
  templateId: string,
  prompt: string,
  correct: string | number,
  candidates: readonly (string | number)[],
  explanation: string,
  hints: string[],
  format?: (value: string | number) => string,
  marks = 1
): MultipleChoiceQuestion {
  const { options, correctIndex } = buildOptions(String(correct), candidates, context.rng, format);
  return {
    ...baseQuestion(context, templateId, "multiple-choice"),
    type: "multiple-choice",
    prompt,
    options,
    correctIndex,
    explanation,
    hints,
    marks,
  };
}

export function numericQuestion(
  context: GenerationContext,
  templateId: string,
  prompt: string,
  correctAnswer: number,
  explanation: string,
  hints: string[],
  options: { tolerance?: number; unit?: string; acceptedUnits?: string[]; marks?: number } = {}
): NumericQuestion {
  return {
    ...baseQuestion(context, templateId, "numeric"),
    type: "numeric",
    prompt,
    correctAnswer,
    tolerance: options.tolerance ?? 0.001,
    unit: options.unit,
    acceptedUnits: options.acceptedUnits,
    explanation,
    hints,
    marks: options.marks ?? 1,
  };
}

export function trueFalseQuestion(
  context: GenerationContext,
  templateId: string,
  prompt: string,
  correctAnswer: boolean,
  explanation: string,
  hints: string[],
  marks = 1
): TrueFalseQuestion {
  return {
    ...baseQuestion(context, templateId, "true-false"),
    type: "true-false",
    prompt,
    correctAnswer,
    explanation,
    hints,
    marks,
  };
}

export function shortTextQuestion(
  context: GenerationContext,
  templateId: string,
  prompt: string,
  acceptedAnswers: string[],
  explanation: string,
  hints: string[],
  marks = 1
): ShortTextQuestion {
  return {
    ...baseQuestion(context, templateId, "short-text"),
    type: "short-text",
    prompt,
    acceptedAnswers,
    explanation,
    hints,
    marks,
  };
}

export function numericByRequestedType(
  context: GenerationContext,
  templateId: string,
  prompt: string,
  answer: number,
  candidates: number[],
  explanation: string,
  hints: string[],
  options: { tolerance?: number; unit?: string; acceptedUnits?: string[]; marks?: number; digits?: number } = {}
): AssessmentQuestion {
  const digits = options.digits ?? 2;
  if (context.type === "multiple-choice") {
    return multipleChoice(
      context,
      `${templateId}-mcq`,
      prompt,
      formatNumber(answer, digits),
      candidates.map((candidate) => formatNumber(candidate, digits)),
      explanation,
      hints,
      (value) => `${value}${options.unit ? ` ${options.unit}` : ""}`,
      options.marks ?? 1
    );
  }
  return numericQuestion(context, templateId, prompt, answer, explanation, hints, options);
}
