import type {
  AssessmentQuestion,
  QuestionGenerationTrace,
  QuestionType,
} from "../../data/curriculum-registry";
import { validateQuestion } from "../../data/curriculum-registry";
import {
  hashSeed,
  multipleChoice,
  numericByRequestedType,
  numericQuestion,
  pick,
  randomInt,
  round,
  seededRandom,
  shortTextQuestion,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";
import { validateIndependentAnswer } from "./independent-validation";

export const INFINITE_GENERATOR_VERSION = "procedural-infinite-v1" as const;

export type InfiniteOperator =
  | "scenario"
  | "representation"
  | "extension"
  | "fusion"
  | "expression";

export interface InfiniteGenerationOptions {
  /** Ordered, semantics-preserving transformations applied to a generated task. */
  operators?: InfiniteOperator[];
  /** Optional learner-selected theme for procedural scenario framing. */
  theme?: string;
  /** Optional externally generated scene. Only the frame is replaced. */
  scenarioOverride?: string;
  /** Request a format; unsupported/blueprint-invalid formats are ignored. */
  format?: QuestionType;
}

export type GenerationTrace = QuestionGenerationTrace;
export type SiblingGenerator = (seed: string, index: number) => AssessmentQuestion | null;

const ACTORS = [
  "Aya", "Milo", "Nori", "Bit", "Zara", "Kian", "Inez", "Ravi", "Sora", "Nova",
  "Lena", "Tariq", "Mika", "Ari", "Jules", "Sana",
] as const;

const SETTINGS = [
  "an orbital greenhouse", "a neon transit hub", "a deep-space relay", "a solar-sail workshop",
  "a quantum archive", "a lunar robotics bay", "a cloud-city market", "a holographic research deck",
  "an underwater lab", "a desert solar array", "a magnetic-train depot", "a virtual reality studio",
] as const;

const OBJECTS = [
  "navigation core", "holographic map", "fusion cell", "quantum lock", "signal array",
  "repair drone", "star chart", "energy shield", "data crystal", "gravity engine",
  "robot companion", "weather satellite",
] as const;

const MISSIONS = [
  "calibrate", "decode", "stabilize", "route", "charge", "align",
  "repair", "map", "amplify", "secure", "launch", "rebalance",
] as const;

const EXPRESSION_SKILLS = new Set([
  "m-numbers.order-of-operations",
]);

function cleanTheme(theme?: string): string | null {
  const clean = theme
    ?.normalize("NFKC")
    .replace(/[^\p{L}\p{N} _-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
  return clean || null;
}

function cleanScene(scene?: string): string | null {
  const clean = scene
    ?.normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/[\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return clean || null;
}

function scenarioFor(context: GenerationContext, options: InfiniteGenerationOptions) {
  const override = cleanScene(options.scenarioOverride);
  if (override) return { text: override, label: "external-scene" };
  const rng = seededRandom(`${context.seed}:scenario:${context.index}`);
  const actor = pick(rng, ACTORS);
  const setting = pick(rng, SETTINGS);
  const object = pick(rng, OBJECTS);
  const mission = pick(rng, MISSIONS);
  const sector = 1 + Math.floor(rng() * 999);
  const theme = cleanTheme(options.theme);
  const frames = theme
    ? [
        `${theme} challenge · ${actor} in ${setting}: `,
        `${actor}'s ${theme} simulation needs a ${object}. `,
        `Mission ${sector} (${theme}): ${mission} the ${object}. `,
      ]
    : [
        `${actor} is working in ${setting}. `,
        `Mission ${sector}: ${mission} the ${object}. `,
        `${actor}'s ${object} is running a new simulation. `,
        `Sector ${sector} · ${setting}: `,
        `In ${setting}, ${actor} is calibrating a ${object}. `,
      ];
  const frame = frames[Math.floor(rng() * frames.length)];
  return { text: frame, label: `${actor}|${setting}|${object}|${mission}|${sector}` };
}

function blueprintAllows(context: GenerationContext, type: QuestionType): boolean {
  const blueprint = context.skill.blueprints.find((item) => item.id === context.blueprintId);
  return Boolean(blueprint?.formats.includes(type));
}

function compatibleTypes(question: AssessmentQuestion): QuestionType[] {
  if (question.type === "numeric") return ["multiple-choice", "short-text", "true-false"];
  if (question.type === "multiple-choice") return ["true-false", "short-text"];
  if (question.type === "true-false") return ["multiple-choice", "short-text"];
  return [];
}

function numericDistractors(answer: number): number[] {
  const magnitude = Math.max(1, Math.abs(answer) * 0.1);
  return [
    round(answer + magnitude, 4),
    round(answer - magnitude, 4),
    round(answer * 2, 4),
    round(answer / 2, 4),
    round(-answer, 4),
    round(answer + 1, 4),
    round(answer - 1, 4),
    round(answer + magnitude * 2, 4),
  ].filter((value) => Number.isFinite(value));
}

/**
 * Change the interaction format without changing the assessed answer. This is
 * deliberately limited to formats whose semantics can be preserved exactly.
 */
export function morphQuestion(
  question: AssessmentQuestion,
  targetType: QuestionType,
  context: GenerationContext
): AssessmentQuestion | null {
  if (question.type === targetType) return question;
  if (!blueprintAllows(context, targetType)) return null;
  const rng = seededRandom(`${context.seed}:morph:${targetType}:${context.index}`);
  const nextContext = { ...context, type: targetType, rng };
  const templateId = `morph-${hashSeed(`${question.id}:${targetType}`).toString(36)}`;

  if (question.type === "numeric") {
    if (targetType !== "multiple-choice" && targetType !== "short-text" && targetType !== "true-false") {
      return null;
    }
    return numericByRequestedType(
      nextContext,
      templateId,
      question.prompt,
      question.correctAnswer,
      numericDistractors(question.correctAnswer),
      question.explanation,
      question.hints,
      {
        unit: question.unit,
        acceptedUnits: question.acceptedUnits,
        tolerance: question.tolerance,
        digits: 4,
        marks: question.marks,
      }
    );
  }

  if (question.type === "multiple-choice") {
    const correctText = question.options[question.correctIndex];
    if (targetType === "true-false") {
      const wrong = question.options.filter((_, index) => index !== question.correctIndex);
      const truthful = rng() < 0.5;
      const proposed = truthful ? correctText : pick(rng, wrong);
      return trueFalseQuestion(
        nextContext,
        templateId,
        `${question.prompt} True or false: the correct answer is “${proposed}”.`,
        truthful,
        truthful
          ? `${question.explanation} The proposed answer matches the correct option.`
          : `${question.explanation} The proposed answer is not the correct option.`,
        question.hints,
        question.marks
      );
    }
    if (targetType === "short-text") {
      // Long constructed explanations do not become good exact-match items.
      // Restrict this morph to genuinely short labels and values.
      if (correctText.length > 48 || /[.!?]$/.test(correctText)) return null;
      return shortTextQuestion(
        nextContext,
        templateId,
        `${question.prompt} Write the exact answer.`,
        [correctText],
        question.explanation,
        question.hints,
        question.marks
      );
    }
  }

  if (question.type === "true-false") {
    const label = question.correctAnswer ? "True" : "False";
    if (targetType === "multiple-choice") {
      return multipleChoice(
        nextContext,
        templateId,
        question.prompt,
        label,
        ["True", "False", "Cannot be determined", "Not enough information"],
        question.explanation,
        question.hints,
        undefined,
        question.marks
      );
    }
    if (targetType === "short-text") {
      return shortTextQuestion(
        nextContext,
        templateId,
        `${question.prompt} Write TRUE or FALSE.`,
        [label, label.toUpperCase()],
        question.explanation,
        question.hints,
        question.marks
      );
    }
  }
  return null;
}

type NumericExpression =
  | { kind: "number"; value: number }
  | { kind: "binary"; operator: "+" | "-" | "×"; left: NumericExpression; right: NumericExpression };

function expressionValue(expression: NumericExpression): number {
  if (expression.kind === "number") return expression.value;
  const left = expressionValue(expression.left);
  const right = expressionValue(expression.right);
  if (expression.operator === "+") return left + right;
  if (expression.operator === "-") return left - right;
  return left * right;
}

function expressionPrecedence(expression: NumericExpression): number {
  if (expression.kind === "number") return 3;
  return expression.operator === "×" ? 2 : 1;
}

function renderExpression(expression: NumericExpression, parentPrecedence = 0, rng?: () => number): string {
  if (expression.kind === "number") return String(expression.value);
  const precedence = expressionPrecedence(expression);
  const left = renderExpression(expression.left, precedence, rng);
  const right = renderExpression(
    expression.right,
    expression.operator === "-" && expression.right.kind === "binary" ? precedence + 0.1 : precedence,
    rng
  );
  const body = `${left} ${expression.operator} ${right}`;
  const needsBrackets = precedence < parentPrecedence;
  const redundant = parentPrecedence > 0 && rng && rng() < 0.18;
  return needsBrackets || redundant ? `(${body})` : body;
}

function expressionTree(rng: () => number, depth: number): NumericExpression {
  if (depth <= 0 || rng() < 0.3) {
    return { kind: "number", value: randomInt(rng, 1, 12) };
  }
  const operator = pick(rng, ["+", "-", "×"] as const);
  return {
    kind: "binary",
    operator,
    left: expressionTree(rng, depth - 1),
    right: expressionTree(rng, depth - 1),
  };
}

function generateExpression(context: GenerationContext): AssessmentQuestion | null {
  if (!EXPRESSION_SKILLS.has(context.skill.id)) return null;
  const rng = seededRandom(`${context.seed}:expression:${context.index}`);
  let tree = expressionTree(rng, context.difficulty >= 4 ? 3 : context.difficulty >= 2 ? 2 : 1);
  if (tree.kind === "number") {
    tree = {
      kind: "binary",
      operator: pick(rng, ["+", "-", "×"] as const),
      left: tree,
      right: { kind: "number", value: randomInt(rng, 1, 12) },
    };
  }
  const answer = expressionValue(tree);
  const prompt = `Evaluate ${renderExpression(tree, 0, rng)}.`;
  const explanation = `Use brackets first, then multiplication, then addition and subtraction. The expression evaluates to ${answer}.`;
  const hints = ["Work from the innermost brackets outwards, then apply operation order."];
  if (context.type === "numeric") {
    return numericQuestion(context, `expression-${hashSeed(prompt).toString(36)}`, prompt, answer, explanation, hints, {
      marks: context.difficulty >= 3 ? 2 : 1,
    });
  }
  if (context.type === "multiple-choice" || context.type === "true-false" || context.type === "short-text") {
    return numericByRequestedType(
      context,
      `expression-${hashSeed(prompt).toString(36)}`,
      prompt,
      answer,
      numericDistractors(answer),
      explanation,
      hints,
      { digits: 0, marks: context.difficulty >= 3 ? 2 : 1 }
    );
  }
  return null;
}

function extendNumeric(question: AssessmentQuestion & { type: "numeric" }, context: GenerationContext): AssessmentQuestion {
  const rng = seededRandom(`${context.seed}:extension:${context.index}`);
  const scale = pick(rng, [2, 3, 4, 5, 10]);
  const shift = randomInt(rng, -6, 12);
  const answer = round(question.correctAnswer * scale + shift, 4);
  const operation = shift >= 0 ? `add ${shift}` : `subtract ${Math.abs(shift)}`;
  const prompt = `${question.prompt} Then multiply that result by ${scale} and ${operation}. What is the final numerical value?`;
  const explanation = `${question.explanation} The first result is ${question.correctAnswer}; ${question.correctAnswer} × ${scale} ${shift >= 0 ? "+" : "−"} ${Math.abs(shift)} = ${answer}.`;
  return {
    ...numericQuestion(context, `extension-${hashSeed(prompt).toString(36)}`, prompt, answer, explanation, [
      ...question.hints,
      "Keep the first answer before applying the final transformation.",
    ], { marks: question.marks + 1 }),
    estimatedSeconds: question.estimatedSeconds + 25,
  };
}

function fuseNumeric(
  first: AssessmentQuestion & { type: "numeric" },
  second: AssessmentQuestion & { type: "numeric" },
  context: GenerationContext
): AssessmentQuestion {
  const rng = seededRandom(`${context.seed}:fusion:${context.index}`);
  const operator = pick(rng, ["+", "−", "×"] as const);
  const answer = operator === "+"
    ? first.correctAnswer + second.correctAnswer
    : operator === "−"
      ? first.correctAnswer - second.correctAnswer
      : first.correctAnswer * second.correctAnswer;
  const rounded = round(answer, 4);
  const prompt = `Two linked simulations feed one final calculation. Part A: ${first.prompt} Part B: ${second.prompt} Let A be the Part A result and B the Part B result. Calculate A ${operator} B.`;
  const explanation = `${first.explanation} ${second.explanation} Therefore A ${operator} B = ${first.correctAnswer} ${operator} ${second.correctAnswer} = ${rounded}.`;
  return {
    ...numericQuestion(context, `fusion-${hashSeed(prompt).toString(36)}`, prompt, rounded, explanation, [
      "Solve each part separately, then combine the two numerical results.",
    ], { marks: first.marks + second.marks }),
    estimatedSeconds: first.estimatedSeconds + second.estimatedSeconds + 20,
  };
}

function withScenario(question: AssessmentQuestion, scene: string): AssessmentQuestion {
  const prompt = `${scene.trim()} ${question.prompt}`;
  return {
    ...question,
    id: `${question.id}:scene-${hashSeed(prompt).toString(36)}`,
    prompt,
  };
}

function accepted(question: AssessmentQuestion): boolean {
  return validateIndependentAnswer(question).length === 0;
}

/**
 * Apply an ordered operator pipeline. Every transformed item must pass the
 * same independent answer-contract validation as a base generated item; a
 * failed transformation is skipped rather than publishing a broken question.
 */
export function applyInfiniteOperators(
  base: AssessmentQuestion,
  context: GenerationContext,
  options: InfiniteGenerationOptions = {},
  sibling: SiblingGenerator = () => null
): AssessmentQuestion {
  const operators = [...new Set(options.operators ?? ["scenario"])];
  const applied: InfiniteOperator[] = [];
  const sourceQuestionIds = [base.id];
  let question = base;
  let scene: string | undefined;

  if (operators.includes("expression")) {
    const candidate = generateExpression({ ...context, type: "numeric" });
    if (candidate && accepted(candidate)) {
      question = candidate;
      sourceQuestionIds.push(candidate.id);
      applied.push("expression");
    }
  }

  if (operators.includes("fusion") && question.type === "numeric" && !question.unit) {
    const second = sibling(`${context.seed}:fusion-sibling`, context.index + 1);
    if (second?.type === "numeric" && !second.unit) {
      const candidate = fuseNumeric(question, second, context);
      if (accepted(candidate)) {
        question = candidate;
        sourceQuestionIds.push(second.id);
        applied.push("fusion");
      }
    }
  }

  if (operators.includes("extension") && question.type === "numeric" && !question.unit) {
    const candidate = extendNumeric(question, context);
    if (accepted(candidate)) {
      question = candidate;
      applied.push("extension");
    }
  }

  const requestedFormat = options.format;
  if (requestedFormat && question.type !== requestedFormat) {
    const candidate = morphQuestion(question, requestedFormat, context);
    if (candidate && accepted(candidate)) {
      question = candidate;
      applied.push("representation");
    }
  } else if (operators.includes("representation")) {
    const alternatives = compatibleTypes(question).filter((type) => blueprintAllows(context, type));
    if (alternatives.length) {
      const rng = seededRandom(`${context.seed}:representation:${context.index}`);
      const target = alternatives[Math.floor(rng() * alternatives.length)];
      const candidate = morphQuestion(question, target, context);
      if (candidate && accepted(candidate)) {
        question = candidate;
        applied.push("representation");
      }
    }
  }

  if (operators.includes("scenario")) {
    const scenario = scenarioFor(context, options);
    const candidate = withScenario(question, scenario.text);
    if (accepted(candidate)) {
      question = candidate;
      scene = scenario.label;
      applied.push("scenario");
    }
  }

  // The trace is descriptive metadata only. It never changes the answer key.
  const trace: GenerationTrace = {
    engine: INFINITE_GENERATOR_VERSION,
    seed: context.seed,
    operators: applied,
    ...(scene ? { scenario: scene } : {}),
    baseQuestionId: base.id,
    sourceQuestionIds: [...new Set(sourceQuestionIds)],
  };
  return { ...question, generationTrace: trace };
}


export function traceSummary(question: AssessmentQuestion): string {
  const trace = question.generationTrace;
  if (!trace?.operators.length) return "Base generator";
  return trace.operators.join(" → ");
}

export function scenarioLabel(question: AssessmentQuestion): string | null {
  return question.generationTrace?.scenario ?? null;
}

export function sourceCount(question: AssessmentQuestion): number {
  return question.generationTrace?.sourceQuestionIds.length ?? 1;
}

export function validateInfiniteQuestion(question: AssessmentQuestion): string[] {
  const errors = validateQuestion(question);
  return errors.length ? errors : validateIndependentAnswer(question);
}

export function validateGeneratedSet(questions: AssessmentQuestion[]): string[] {
  return questions.flatMap((question) => validateInfiniteQuestion(question));
}

export function uniquePromptCount(questions: AssessmentQuestion[]): number {
  return new Set(questions.map((question) => question.prompt)).size;
}

export function uniqueAssessmentCount(questions: AssessmentQuestion[]): number {
  return new Set(questions.map((question) => `${question.skillId}|${question.type}|${question.prompt}`)).size;
}

export function generatedAnswerLabel(question: AssessmentQuestion): string {
  if (question.type === "multiple-choice") return question.options[question.correctIndex];
  if (question.type === "true-false") return question.correctAnswer ? "True" : "False";
  if (question.type === "numeric") return String(question.correctAnswer);
  if (question.type === "short-text") return question.acceptedAnswers[0];
  if (question.type === "multiple-select") {
    return question.correctIndices.map((index) => question.options[index]).join(", ");
  }
  return "See answer key";
}

export function operatorLabel(operator: InfiniteOperator): string {
  const labels: Record<InfiniteOperator, string> = {
    scenario: "Scenario synthesis",
    representation: "Format morph",
    extension: "Transfer extension",
    fusion: "Dual-task fusion",
    expression: "Expression tree",
  };
  return labels[operator];
}

export function operatorDescription(operator: InfiniteOperator): string {
  const descriptions: Record<InfiniteOperator, string> = {
    scenario: "Wraps the unchanged task in a newly synthesised mission context.",
    representation: "Changes the response format while preserving the exact answer contract.",
    extension: "Adds a parameterised transformation after the base solution.",
    fusion: "Combines two independently generated numerical results.",
    expression: "Builds a fresh expression tree instead of sampling a fixed template.",
  };
  return descriptions[operator];
}

export function supportedOperatorsFor(
  question: AssessmentQuestion,
  skillId: string
): InfiniteOperator[] {
  const operators: InfiniteOperator[] = ["scenario"];
  if (compatibleTypes(question).length) operators.push("representation");
  if (question.type === "numeric") operators.push("extension", "fusion");
  if (isExpressionSkill(skillId)) operators.push("expression");
  return operators;
}

export function canonicalQuestionPayload(question: AssessmentQuestion): string {
  return JSON.stringify({
    skillId: question.skillId,
    type: question.type,
    prompt: question.prompt,
    answerVerification: question.answerVerification,
  });
}

export function randomSeed(scope = "infinite"): string {
  return `${scope}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeGenerationSeed(scope: string, index: number): string {
  return `${scope}:variation:${index}`;
}

export function isExpressionSkill(skillId: string): boolean {
  return EXPRESSION_SKILLS.has(skillId);
}

export function expressionSkillList(): string[] {
  return [...EXPRESSION_SKILLS];
}
