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
import type { SkillDefinition } from "../../domain/learning/skills";
import type { LearnerProfile } from "../../features/learning/profile";

export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface GenerationContext {
  subject: Subject;
  topic: Topic;
  /** Authored performance contract used by the learning engine. */
  skill: SkillDefinition;
  /** Compatibility view used by specialist generators during migration. */
  objective: LearningObjective;
  blueprintId: string;
  policyVersion: string;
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
    skillId: context.skill.id,
    blueprintId: context.blueprintId,
    policyVersion: context.policyVersion,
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

  // Preserve a unit/suffix (for example "0 m/s²") while synthesising
  // additional distractors. Testing only plain numbers left some valid
  // numeric questions with fewer than three distinct alternatives.
  const numericParts = /^([+-]?\d+(?:\.\d+)?)(.*)$/.exec(correctLabel);
  const numericCorrect = numericParts ? Number(numericParts[1]) : Number.NaN;
  if (Number.isFinite(numericCorrect) && numericParts) {
    const suffix = numericParts[2];
    let step = Math.max(1, Math.round(Math.abs(numericCorrect) * 0.1));
    let offset = 1;
    while (labels.length < 3) {
      const label = `${format(round(numericCorrect + step * offset, 4))}${suffix && !format(round(numericCorrect + step * offset, 4)).endsWith(suffix) ? suffix : ""}`;
      if (!seen.has(label)) {
        seen.add(label);
        labels.push(label);
      }
      offset += 1;
      if (offset > 24) {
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
    answerVerification: { kind: "option-text", correctText: (format ?? String)(correct) },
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
    answerVerification: {
      kind: "numeric",
      value: correctAnswer,
      tolerance: options.tolerance ?? 0.001,
      ...(options.unit ? { unit: options.unit } : {}),
    },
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
    answerVerification: { kind: "boolean", correctAnswer },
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
    answerVerification: { kind: "short-text", acceptedAnswers: [...acceptedAnswers] },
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
  const decorate = (value: string | number) => `${value}${options.unit ? ` ${options.unit}` : ""}`;
  if (context.type === "multiple-choice") {
    return multipleChoice(
      context,
      `${templateId}-mcq`,
      prompt,
      formatNumber(answer, digits),
      candidates.map((candidate) => formatNumber(candidate, digits)),
      explanation,
      hints,
      decorate,
      options.marks ?? 1
    );
  }
  if (context.type === "short-text") {
    const acceptedAnswers = [
      decorate(formatNumber(answer, digits)),
      formatNumber(answer, digits),
      ...(options.acceptedUnits ?? []).map((unit) => `${formatNumber(answer, digits)} ${unit}`),
    ];
    return shortTextQuestion(
      context,
      `${templateId}-text`,
      `${prompt}${options.unit || options.acceptedUnits?.length ? " Include units where appropriate." : ""}`,
      [...new Set(acceptedAnswers)],
      explanation,
      hints,
      options.marks ?? 1
    );
  }
  if (context.type === "true-false") {
    const answerLabel = decorate(formatNumber(answer, digits));
    const alternatives = [...new Set(candidates.map((candidate) => decorate(formatNumber(candidate, digits))))]
      .filter((candidate) => candidate !== answerLabel);
    const statementIsTrue = context.rng() < 0.5;
    const proposed = statementIsTrue
      ? answerLabel
      : alternatives[Math.floor(context.rng() * Math.max(1, alternatives.length))]
        ?? decorate(formatNumber(answer + Math.max(1, Math.abs(answer) * 0.1), digits));
    const truthLabel = statementIsTrue ? "is" : "is not";
    return trueFalseQuestion(
      context,
      `${templateId}-tf-${statementIsTrue ? "true" : "false"}`,
      `${prompt} True or false: the answer is ${proposed}.`,
      statementIsTrue,
      `${explanation} The stated answer ${truthLabel} correct; the correct answer is ${answerLabel}.`,
      hints,
      options.marks ?? 1
    );
  }
  return numericQuestion(context, templateId, prompt, answer, explanation, hints, options);
}
