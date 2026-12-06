import type { AssessmentQuestion, QuestionResponse } from "../../data/curriculum-registry";

export interface EvaluationResult {
  correct: boolean;
  score: number;
  maxScore: number;
  normalizedAnswer: string;
  feedback: string;
}

type Token = { kind: "number" | "operator" | "paren" | "function"; value: string };

function tokenizeMath(input: string): Token[] {
  const tokens: Token[] = [];
  const clean = input
    .replace(/,/g, "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .trim();
  let index = 0;

  while (index < clean.length) {
    const char = clean[index];
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if (/[\d.]/.test(char)) {
      const match = clean.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
      if (!match) throw new Error("Invalid number.");
      tokens.push({ kind: "number", value: match[0] });
      index += match[0].length;
      continue;
    }
    if (/[+\-*/^%()]/.test(char)) {
      tokens.push({ kind: char === "(" || char === ")" ? "paren" : "operator", value: char });
      index += 1;
      continue;
    }
    if (clean.startsWith("pi", index) || char === "π") {
      tokens.push({ kind: "number", value: String(Math.PI) });
      index += char === "π" ? 1 : 2;
      continue;
    }
    if (clean.startsWith("sqrt", index)) {
      tokens.push({ kind: "function", value: "sqrt" });
      index += 4;
      continue;
    }
    throw new Error("Unsupported character.");
  }
  return tokens;
}

/** Recursive-descent parser: no eval(), Function(), or script execution. */
class MathParser {
  private position = 0;

  constructor(private readonly tokens: Token[]) {}

  parse(): number {
    const value = this.expression();
    if (this.position !== this.tokens.length) throw new Error("Unexpected token.");
    if (!Number.isFinite(value)) throw new Error("Non-finite result.");
    return value;
  }

  private peek(value?: string): boolean {
    const token = this.tokens[this.position];
    return Boolean(token && (value === undefined || token.value === value));
  }

  private take(): Token {
    const token = this.tokens[this.position];
    if (!token) throw new Error("Unexpected end of expression.");
    this.position += 1;
    return token;
  }

  private expression(): number {
    let value = this.term();
    while (this.peek("+") || this.peek("-")) {
      const operator = this.take().value;
      const right = this.term();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }

  private term(): number {
    let value = this.unary();
    while (this.peek("*") || this.peek("/")) {
      const operator = this.take().value;
      const right = this.unary();
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }

  private unary(): number {
    if (this.peek("+")) {
      this.take();
      return this.unary();
    }
    if (this.peek("-")) {
      this.take();
      return -this.unary();
    }
    return this.power();
  }

  private power(): number {
    let value = this.postfix();
    if (this.peek("^")) {
      this.take();
      value = value ** this.unary();
    }
    return value;
  }

  private postfix(): number {
    let value = this.primary();
    while (this.peek("%")) {
      this.take();
      value /= 100;
    }
    return value;
  }

  private primary(): number {
    if (this.peek("(")) {
      this.take();
      const value = this.expression();
      if (!this.peek(")")) throw new Error("Missing closing bracket.");
      this.take();
      return value;
    }
    if (this.peek("sqrt")) {
      this.take();
      if (!this.peek("(")) throw new Error("sqrt needs brackets.");
      this.take();
      const value = this.expression();
      if (!this.peek(")")) throw new Error("Missing closing bracket.");
      this.take();
      return Math.sqrt(value);
    }
    const token = this.take();
    if (token.kind !== "number") throw new Error("Expected a number.");
    const value = Number(token.value);
    if (!Number.isFinite(value)) throw new Error("Invalid number.");
    return value;
  }
}

export function evaluateMathExpression(input: string): number {
  const mixedNumber = input.trim().match(/^([+-]?\d+)\s+(\d+\s*\/\s*\d+)$/);
  if (mixedNumber) return evaluateMathExpression(`(${mixedNumber[1]}) + (${mixedNumber[2]})`);
  const tokens = tokenizeMath(input);
  if (!tokens.length) throw new Error("Enter an answer.");
  return new MathParser(tokens).parse();
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseNumericAnswer(raw: string, unit?: string, acceptedUnits: string[] = []): { value: number; unit: string } | null {
  let clean = raw.trim();
  if (!clean) return null;
  let usedUnit = "";

  const units = [unit, ...acceptedUnits].filter((value): value is string => Boolean(value));
  for (const candidate of units.sort((a, b) => b.length - a.length)) {
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = clean.match(new RegExp(`^(.*?)\\s*${escaped}$`, "i"));
    if (match) {
      usedUnit = candidate;
      clean = match[1];
      break;
    }
  }

  if (unit && usedUnit && usedUnit.toLowerCase() !== unit.toLowerCase() && !acceptedUnits.some((item) => item.toLowerCase() === usedUnit.toLowerCase())) {
    return null;
  }
  try {
    return { value: evaluateMathExpression(clean), unit: usedUnit };
  } catch {
    return null;
  }
}

function result(correct: boolean, score: number, maxScore: number, normalizedAnswer: string, feedback: string): EvaluationResult {
  return { correct, score: Math.max(0, Math.min(maxScore, score)), maxScore, normalizedAnswer, feedback };
}

export function evaluateResponse(question: AssessmentQuestion, response: QuestionResponse | null): EvaluationResult {
  if (!response) return result(false, 0, question.marks, "No answer", "Answer the question before checking.");

  if (question.type === "multiple-choice" && response.type === "multiple-choice") {
    const correct = response.index === question.correctIndex;
    return result(
      correct,
      correct ? question.marks : 0,
      question.marks,
      question.options[response.index] ?? "No answer",
      correct ? "Correct." : question.explanation
    );
  }

  if (question.type === "multiple-select" && response.type === "multiple-select") {
    const selected = new Set(response.indices);
    const correctSet = new Set(question.correctIndices);
    const hits = [...selected].filter((index) => correctSet.has(index)).length;
    const misses = [...selected].filter((index) => !correctSet.has(index)).length;
    const earned = question.marks * Math.max(0, (hits - misses) / correctSet.size);
    const correct = hits === correctSet.size && misses === 0;
    return result(
      correct,
      earned,
      question.marks,
      [...selected].map((index) => question.options[index] ?? "?").join(", ") || "No answer",
      correct ? "Correct." : question.explanation
    );
  }

  if (question.type === "true-false" && response.type === "true-false") {
    const correct = response.value === question.correctAnswer;
    return result(correct, correct ? question.marks : 0, question.marks, String(response.value), correct ? "Correct." : question.explanation);
  }

  if (question.type === "numeric" && response.type === "numeric") {
    const parsed = parseNumericAnswer(response.value, question.unit, question.acceptedUnits);
    if (!parsed) {
      return result(false, 0, question.marks, response.value, "Enter a valid number, fraction, percentage or expression.");
    }
    const difference = Math.abs(parsed.value - question.correctAnswer);
    const correct = difference <= question.tolerance;
    return result(
      correct,
      correct ? question.marks : 0,
      question.marks,
      `${parsed.value}${question.unit ? ` ${question.unit}` : ""}`,
      correct ? "Correct." : question.explanation
    );
  }

  if (question.type === "short-text" && response.type === "short-text") {
    const normalized = normalizeText(response.value);
    const correct = question.acceptedAnswers.some((answer) => normalizeText(answer) === normalized);
    return result(correct, correct ? question.marks : 0, question.marks, response.value, correct ? "Correct." : question.explanation);
  }

  if (question.type === "matching" && response.type === "matching") {
    if (response.matches.length !== question.correctMatches.length) {
      return result(false, 0, question.marks, "Incomplete", "Match every item before checking.");
    }
    const hits = response.matches.filter((match, index) => match === question.correctMatches[index]).length;
    const score = (hits / question.correctMatches.length) * question.marks;
    const correct = hits === question.correctMatches.length;
    return result(correct, score, question.marks, response.matches.join(", "), correct ? "Correct." : question.explanation);
  }

  if (question.type === "ordering" && response.type === "ordering") {
    const hits = response.order.filter((item, index) => item === question.correctOrder[index]).length;
    const score = (hits / question.correctOrder.length) * question.marks;
    const correct = hits === question.correctOrder.length;
    return result(correct, score, question.marks, response.order.join(", "), correct ? "Correct." : question.explanation);
  }

  return result(false, 0, question.marks, "Unsupported response", "This response does not match the question type.");
}

export function formatMarks(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(2).replace(/0$/, "");
}

export function responseLabel(question: AssessmentQuestion, response: QuestionResponse | null): string {
  if (!response) return "No answer";
  if (response.type === "multiple-choice" && question.type === "multiple-choice") return question.options[response.index] ?? "No answer";
  if (response.type === "multiple-select" && question.type === "multiple-select") {
    return response.indices.map((index) => question.options[index]).filter(Boolean).join(", ") || "No answer";
  }
  if (response.type === "true-false") return response.value ? "True" : "False";
  if (response.type === "numeric" || response.type === "short-text") return response.value || "No answer";
  if (response.type === "matching") return response.matches.map((match) => question.type === "matching" ? question.options[match] : match).join(", ");
  if (response.type === "ordering") return response.order.join(" → ");
  return "Answer";
}

export function correctAnswerLabel(question: AssessmentQuestion): string {
  if (question.type === "multiple-choice") return question.options[question.correctIndex];
  if (question.type === "multiple-select") return question.correctIndices.map((index) => question.options[index]).join(", ");
  if (question.type === "true-false") return question.correctAnswer ? "True" : "False";
  if (question.type === "numeric") return `${question.correctAnswer}${question.unit ? ` ${question.unit}` : ""}`;
  if (question.type === "short-text") return question.acceptedAnswers[0];
  if (question.type === "matching") return question.correctMatches.map((match) => question.options[match]).join(", ");
  return question.correctOrder.map((index) => question.items[index]).join(" → ");
}
