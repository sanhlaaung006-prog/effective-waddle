import type { AssessmentQuestion } from "../../data/curriculum-registry";
import { generateConceptQuestion } from "./concept-generator";
import {
  multipleChoice,
  numericByRequestedType,
  pick,
  randomInt,
  shortTextQuestion,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";

function binaryDigits(rng: () => number, length: number): string {
  const digits: string[] = Array.from({ length }, () => (rng() < 0.5 ? "0" : "1"));
  if (digits.join("") === "0".repeat(length)) digits[digits.length - 1] = "1";
  return digits.join("");
}

function booleanAnswer(context: GenerationContext, templateId: string, prompt: string, answer: boolean, explanation: string, hint: string): AssessmentQuestion {
  if (context.type === "multiple-choice") {
    return multipleChoice(
      context,
      `${templateId}-mcq`,
      prompt,
      answer ? "TRUE" : "FALSE",
      [answer ? "FALSE" : "TRUE", "NOT ENOUGH INFORMATION", "0"],
      explanation,
      [hint]
    );
  }
  if (context.type === "short-text") {
    return shortTextQuestion(context, templateId, `${prompt} Write TRUE or FALSE.`, [answer ? "TRUE" : "FALSE"], explanation, [hint]);
  }
  return trueFalseQuestion(context, templateId, prompt, answer, explanation, [hint]);
}

function dataQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective <= 1) {
    const bits = randomInt(context.rng, 4, Math.min(8, 4 + context.difficulty));
    const binary = binaryDigits(context.rng, bits);
    const answer = parseInt(binary, 2);
    const candidates = [
      parseInt(binary.split("").reverse().join(""), 2),
      answer + 1,
      Math.max(0, answer - 1),
      answer + 2,
      2 ** bits - 1 - answer,
      answer + 4,
      parseInt(binary.slice(1) + binary[0], 2),
    ];
    return numericByRequestedType(
      context,
      `binary-denary-${binary}`,
      `Convert binary ${binary} to denary.`,
      answer,
      candidates,
      `Add the column values where a 1 appears: binary ${binary} = ${answer}.`,
      ["Binary columns are powers of two: … 8, 4, 2, 1."],
      { digits: 0 }
    );
  }
  if (objective === 2) {
    const denary = randomInt(context.rng, 10, context.difficulty >= 4 ? 255 : 63);
    const hex = denary.toString(16).toUpperCase();
    const prompt = `Convert denary ${denary} to hexadecimal.`;
    if (context.type === "short-text") {
      return shortTextQuestion(
        context,
        `denary-hex-${denary}`,
        `${prompt} Write only the hexadecimal digits.`,
        [hex, `0x${hex}`],
        `${denary} = ${hex} in base 16.`,
        ["Hex uses 0–9, then A = 10 through F = 15."]
      );
    }
    if (context.type === "true-false" || context.type === "multiple-choice") {
      const candidates = [denary + 1, denary + 2, Math.max(1, denary - 1), denary + 16, denary ^ 1, denary + 4]
        .map((value) => value.toString(16).toUpperCase());
      return multipleChoice(
        context,
        `denary-hex-${denary}`,
        prompt,
        hex,
        candidates,
        `${denary} = ${hex} in base 16.`,
        ["Hex uses 0–9, then A = 10 through F = 15."]
      );
    }
    return generateConceptQuestion(context);
  }
  if (objective === 3) {
    const bits = pick(context.rng, [3, 4, 5, 6, 7, 8]);
    const answer = 2 ** bits;
    return numericByRequestedType(
      context,
      `character-set-${bits}`,
      `A character set uses ${bits} bits per character. How many different character codes can it represent?`,
      answer,
      [bits * 2, 2 ** (bits - 1), 2 ** (bits + 1), answer - 1, answer / 2, answer + 2],
      `Each bit has two possibilities, so ${bits} bits represent 2^${bits} = ${answer} different codes.`,
      ["With n bits, the number of patterns is 2ⁿ."],
      { digits: 0 }
    );
  }
  const bitmap = context.rng() < 0.5;
  if (bitmap) {
    const width = pick(context.rng, [8, 16, 32, 64, 100, 200]);
    const height = pick(context.rng, [8, 16, 32, 50, 100]);
    const depth = pick(context.rng, [1, 2, 4, 8, 16, 24]);
    const answer = width * height * depth;
    return numericByRequestedType(
      context,
      `bitmap-${width}-${height}-${depth}`,
      `An image is ${width} pixels wide and ${height} pixels high, with a colour depth of ${depth} bits per pixel. What is its uncompressed size in bits?`,
      answer,
      [width * height + depth, width * height * (depth + 1), answer / 2, answer * 2, answer + width * height, Math.max(1, answer - width * height)],
      `Bitmap size = width × height × colour depth = ${width} × ${height} × ${depth} = ${answer} bits.`,
      ["Multiply both dimensions by the number of bits stored for each pixel."],
      { digits: 0, marks: 2 }
    );
  }
  const sampleRate = pick(context.rng, [8000, 16000, 44100, 48000]);
  const seconds = pick(context.rng, [2, 5, 10, 20]);
  const bitDepth = pick(context.rng, [8, 16, 24]);
  const channels = pick(context.rng, [1, 2]);
  const answer = sampleRate * seconds * bitDepth * channels;
  return numericByRequestedType(
    context,
    `sound-${sampleRate}-${seconds}-${bitDepth}-${channels}`,
    `A ${seconds}-second sound sample has a sample rate of ${sampleRate} Hz, ${bitDepth}-bit depth and ${channels} channel${channels === 1 ? "" : "s"}. What is its uncompressed size in bits?`,
    answer,
    [sampleRate * seconds, sampleRate * bitDepth * channels, answer / 2, answer * 2, answer + sampleRate, answer - sampleRate],
    `Sound size = sample rate × seconds × bit depth × channels = ${sampleRate} × ${seconds} × ${bitDepth} × ${channels} = ${answer} bits.`,
    ["Multiply every factor: samples per second, duration, bits per sample and channels."],
    { digits: 0, marks: 2 }
  );
}

function algorithmsQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 3) {
    const start = randomInt(context.rng, 1, 8);
    const repeats = randomInt(context.rng, 2, 4 + context.difficulty);
    const step = randomInt(context.rng, 2, 7);
    const answer = start + repeats * step;
    return numericByRequestedType(
      context,
      `trace-${start}-${repeats}-${step}`,
      `Trace this algorithm: x ← ${start}. Repeat ${repeats} times: x ← x + ${step}. What is the final value of x?`,
      answer,
      [start + repeats, start + step, answer - step, answer + step, start * repeats * step, answer + repeats],
      `The loop adds ${step} exactly ${repeats} times, so x = ${start} + ${repeats} × ${step} = ${answer}.`,
      ["Use a trace table: record x after each repetition."],
      { digits: 0 }
    );
  }
  if (objective === 4) {
    const askLoop = context.rng() < 0.5;
    if (askLoop) {
      const start = randomInt(context.rng, 0, 2);
      const end = start + randomInt(context.rng, 3, 7 + context.difficulty);
      const answer = end - start + 1;
      return numericByRequestedType(
        context,
        `loop-count-${start}-${end}`,
        `How many times does this loop run? FOR count ← ${start} TO ${end}: OUTPUT count NEXT count`,
        answer,
        [end - start, end - start + 2, end, answer + 1, Math.max(1, answer - 1), end + start],
        `The count takes every value from ${start} through ${end}, inclusive, so the loop runs ${answer} times.`,
        ["Include both the starting and ending values."],
        { digits: 0 }
      );
    }
    return multipleChoice(
      context,
      "binary-search-requirement",
      "Why must data be sorted before a binary search?",
      "The middle value shows which half can safely be discarded",
      [
        "It makes the file smaller",
        "It removes every duplicate value",
        "It converts the data to binary",
        "It makes every item the same data type",
        "It guarantees the target is present",
      ],
      "Only sorted data tells the algorithm which half cannot contain the target.",
      ["Binary search repeatedly discards half of the remaining sorted section."]
    );
  }
  return generateConceptQuestion(context);
}

function programmingQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 1) {
    const scenarios = [
      { use: "a person’s age in whole years", correct: "Integer", candidates: ["Real", "String", "Boolean", "Character"] },
      { use: "a product price such as 4.99", correct: "Real", candidates: ["Integer", "Boolean", "Character", "String"] },
      { use: "whether a user is logged in", correct: "Boolean", candidates: ["Integer", "Real", "String", "Character"] },
      { use: "a person’s full name", correct: "String", candidates: ["Character", "Integer", "Boolean", "Real"] },
      { use: "one initial such as K", correct: "Character", candidates: ["String", "Integer", "Boolean", "Real"] },
    ];
    const scenario = pick(context.rng, scenarios);
    return multipleChoice(
      context,
      `data-type-${scenario.correct}`,
      `Which data type is most suitable for storing ${scenario.use}?`,
      scenario.correct,
      scenario.candidates,
      `${scenario.correct} is the most suitable data type for ${scenario.use}.`,
      ["Think about whether the value is a whole number, decimal, text, one character or true/false."]
    );
  }
  if (objective === 2) {
    const start = randomInt(context.rng, 1, 9);
    const increment = randomInt(context.rng, 1, 6);
    const answer = start + increment;
    return numericByRequestedType(
      context,
      `assignment-${start}-${increment}`,
      `A variable x starts at ${start}. The statement x ← x + ${increment} is executed once. What is the new value of x?`,
      answer,
      [start, increment, start * increment, answer + 1, Math.max(0, answer - 1), start + increment + 2],
      `The expression on the right is evaluated first: ${start} + ${increment} = ${answer}. The result is then assigned to x.`,
      ["Assignment stores a new value; it does not test equality."],
      { digits: 0 }
    );
  }
  if (objective === 4) {
    const functionCase = context.rng() < 0.5;
    return multipleChoice(
      context,
      functionCase ? "function-choice" : "procedure-choice",
      functionCase
        ? "Which program component should calculate a value and return it to the caller?"
        : "Which program component is most suitable for performing an action without returning a value?",
      functionCase ? "Function" : "Procedure",
      [functionCase ? "Procedure" : "Function", "Variable", "Constant", "Loop"],
      functionCase
        ? "A function performs a task and returns a value."
        : "A procedure performs an action but does not return a value.",
      ["Functions return values; procedures perform actions."]
    );
  }
  return generateConceptQuestion(context);
}

function logicQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  const a = context.rng() < 0.5;
  const b = context.rng() < 0.5;
  if (objective === 0) {
    return booleanAnswer(
      context,
      `not-${a}`,
      `Evaluate NOT ${a ? "TRUE" : "FALSE"}.`,
      !a,
      `NOT reverses the input, so NOT ${a ? "TRUE" : "FALSE"} is ${!a ? "TRUE" : "FALSE"}.`,
      "NOT changes TRUE to FALSE and FALSE to TRUE."
    );
  }
  if (objective === 1 || objective === 2) {
    const and = objective === 1;
    const answer = and ? a && b : a || b;
    return booleanAnswer(
      context,
      `${and ? "and" : "or"}-${a}-${b}`,
      `Evaluate ${a ? "TRUE" : "FALSE"} ${and ? "AND" : "OR"} ${b ? "TRUE" : "FALSE"}.`,
      answer,
      and
        ? `AND is true only when both inputs are true. Here the result is ${answer ? "TRUE" : "FALSE"}.`
        : `OR is true when at least one input is true. Here the result is ${answer ? "TRUE" : "FALSE"}.`,
      and ? "Both inputs must be TRUE for AND." : "At least one input must be TRUE for OR."
    );
  }
  if (objective === 3) {
    const inputs = randomInt(context.rng, 2, Math.min(6, 2 + context.difficulty));
    const answer = 2 ** inputs;
    return numericByRequestedType(
      context,
      `truth-rows-${inputs}`,
      `How many rows are needed for a truth table with ${inputs} Boolean inputs?`,
      answer,
      [inputs * 2, 2 ** (inputs - 1), 2 ** (inputs + 1), answer - 1, answer + 1, inputs ** 2],
      `Each input doubles the number of combinations, so ${inputs} inputs need 2^${inputs} = ${answer} rows.`,
      ["Two inputs need 4 rows; three inputs need 8 rows."],
      { digits: 0 }
    );
  }
  return generateConceptQuestion(context);
}

export function generateComputerScienceQuestion(context: GenerationContext): AssessmentQuestion | null {
  if (context.topic.id === "cs-data") return dataQuestion(context);
  if (context.topic.id === "cs-algorithms") return algorithmsQuestion(context);
  if (context.topic.id === "cs-programming") return programmingQuestion(context);
  if (context.topic.id === "cs-logic") return logicQuestion(context);
  return null;
}
