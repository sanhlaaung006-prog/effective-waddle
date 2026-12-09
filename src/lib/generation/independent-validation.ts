import {
  validateQuestion,
  type AnswerVerification,
  type AssessmentQuestion,
  type QuestionResponse,
} from "../../data/curriculum-registry";
import { evaluateResponse } from "../assessment/evaluator";

function responseFromVerification(
  question: AssessmentQuestion,
  verification: AnswerVerification
): QuestionResponse | null {
  switch (verification.kind) {
    case "option-text": {
      const index = question.type === "multiple-choice" ? question.options.indexOf(verification.correctText) : -1;
      return index >= 0 ? { type: "multiple-choice", index } : null;
    }
    case "option-texts": {
      if (question.type !== "multiple-select") return null;
      const indices = verification.correctTexts.map((text) => question.options.indexOf(text));
      return indices.every((index) => index >= 0) ? { type: "multiple-select", indices } : null;
    }
    case "boolean":
      return question.type === "true-false" ? { type: "true-false", value: verification.correctAnswer } : null;
    case "numeric":
      return question.type === "numeric"
        ? { type: "numeric", value: `${verification.value}${verification.unit ? ` ${verification.unit}` : ""}` }
        : null;
    case "short-text":
      return question.type === "short-text" && verification.acceptedAnswers.length
        ? { type: "short-text", value: verification.acceptedAnswers[0] }
        : null;
    case "matching-pairs": {
      if (question.type !== "matching") return null;
      const matches = verification.pairs.map((pair) => {
        const promptIndex = question.prompts.indexOf(pair.prompt);
        const optionIndex = question.options.indexOf(pair.option);
        return promptIndex >= 0 && optionIndex >= 0 ? optionIndex : -1;
      });
      return matches.every((index) => index >= 0) ? { type: "matching", matches } : null;
    }
    case "ordering":
      return question.type === "ordering" ? { type: "ordering", order: verification.order } : null;
  }
}

function verificationMatchesAnswerKey(question: AssessmentQuestion, verification: AnswerVerification): boolean {
  switch (verification.kind) {
    case "option-text":
      return question.type === "multiple-choice"
        && question.options[question.correctIndex] === verification.correctText;
    case "option-texts": {
      if (question.type !== "multiple-select") return false;
      const actual = question.correctIndices.map((index) => question.options[index]);
      return actual.length === verification.correctTexts.length
        && actual.every((text, index) => text === verification.correctTexts[index]);
    }
    case "boolean":
      return question.type === "true-false" && question.correctAnswer === verification.correctAnswer;
    case "numeric":
      return question.type === "numeric"
        && question.correctAnswer === verification.value
        && question.tolerance === verification.tolerance
        && (question.unit ?? undefined) === (verification.unit ?? undefined);
    case "short-text":
      return question.type === "short-text"
        && question.acceptedAnswers.length === verification.acceptedAnswers.length
        && question.acceptedAnswers.every((answer, index) => answer === verification.acceptedAnswers[index]);
    case "matching-pairs": {
      if (question.type !== "matching") return false;
      return verification.pairs.every((pair) => {
        const promptIndex = question.prompts.indexOf(pair.prompt);
        const optionIndex = question.options.indexOf(pair.option);
        return promptIndex >= 0 && optionIndex >= 0 && question.correctMatches[promptIndex] === optionIndex;
      });
    }
    case "ordering":
      return question.type === "ordering"
        && question.correctOrder.length === verification.order.length
        && question.correctOrder.every((value, index) => value === verification.order[index]);
  }
}

function deliberatelyWrongResponse(question: AssessmentQuestion): QuestionResponse | null {
  switch (question.type) {
    case "multiple-choice": {
      const wrongIndex = question.options.findIndex((_, index) => index !== question.correctIndex);
      return wrongIndex >= 0 ? { type: "multiple-choice", index: wrongIndex } : null;
    }
    case "multiple-select":
      return { type: "multiple-select", indices: [] };
    case "true-false":
      return { type: "true-false", value: !question.correctAnswer };
    case "numeric":
      return {
        type: "numeric",
        value: String(question.correctAnswer + Math.max(1, question.tolerance * 2 + 0.01)),
      };
    case "short-text":
      return { type: "short-text", value: "__independently_wrong_answer__" };
    case "matching":
      return { type: "matching", matches: question.correctMatches.map(() => -1) };
    case "ordering":
      return { type: "ordering", order: [...question.correctOrder].reverse() };
  }
}

/**
 * Independent publication gate. The generator supplies an answer contract;
 * this module reconstructs a learner response from that contract, verifies it
 * against the serialized key, and runs the deterministic marker. For generated
 * questions a deliberately wrong response must not receive full credit.
 */
export function validateIndependentAnswer(question: AssessmentQuestion): string[] {
  const errors = validateQuestion(question);
  const generated = question.id.startsWith("generated:");
  if (!question.answerVerification) {
    if (generated) errors.push("Generated question has no independent answer verification.");
    return errors;
  }
  if (!verificationMatchesAnswerKey(question, question.answerVerification)) {
    errors.push("Independent answer contract disagrees with the published answer key.");
    return errors;
  }
  const response = responseFromVerification(question, question.answerVerification);
  if (!response) {
    errors.push("Independent answer contract cannot construct a learner response.");
    return errors;
  }
  const evaluation = evaluateResponse(question, response);
  if (!evaluation.correct || evaluation.score !== evaluation.maxScore) {
    errors.push("Deterministic marking did not award full credit to the independently verified answer.");
  }
  const wrongResponse = deliberatelyWrongResponse(question);
  if (wrongResponse) {
    const wrongEvaluation = evaluateResponse(question, wrongResponse);
    if (wrongEvaluation.score === wrongEvaluation.maxScore) {
      errors.push("A deliberately wrong answer received full credit.");
    }
  }
  return errors;
}
