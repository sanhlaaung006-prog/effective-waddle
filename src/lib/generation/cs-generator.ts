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
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("cs-data.binary-place-value", "cs-data.binary-conversion")) {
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
  if (is("cs-data.hexadecimal")) {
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
  if (is("cs-data.character-encoding")) {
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
  if (!is("cs-data.media-storage")) throw new Error(`No data generator registered for ${context.skill.id}`);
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
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("cs-algorithms.algorithmic-thinking")) {
    return multipleChoice(
      context,
      "precise-algorithm",
      "Which instruction is precise enough to be part of an algorithm?",
      "Add 5 to the score, then store the result as score",
      ["Make the score better", "Do the usual thing with the score", "Repeat until it looks right", "Add some points somehow"],
      "An algorithm needs finite, unambiguous steps with a defined effect.",
      ["Choose the instruction whose action and result are both exact."]
    );
  }
  if (is("cs-algorithms.decomposition")) {
    return multipleChoice(
      context,
      "decomposition",
      "A game needs input, movement, collision checks and scoring. Which decomposition is most useful?",
      "Design and test separate input, movement, collision and scoring modules",
      ["Write every feature in one repeated block", "Split the code into equal-sized lines", "Remove testing until every module is combined", "Use one variable for all four tasks"],
      "Decomposition separates meaningful responsibilities that can be designed and tested independently.",
      ["Look for sub-problems with distinct responsibilities."]
    );
  }
  if (is("cs-algorithms.selection-iteration")) {
    const needsLoop = context.rng() < 0.5;
    return multipleChoice(
      context,
      needsLoop ? "iteration-choice" : "selection-choice",
      needsLoop
        ? "Which construct repeats a block while a condition remains true?"
        : "Which construct chooses between two paths when a condition is true or false?",
      needsLoop ? "Iteration (a loop)" : "Selection (IF / ELSE)",
      needsLoop ? ["Selection", "A constant", "A file header", "A data type"] : ["Iteration", "A procedure name", "An array index", "A comment"],
      needsLoop ? "Iteration repeats instructions." : "Selection chooses a path from a condition.",
      [needsLoop ? "The key word is repeats." : "The key word is chooses."]
    );
  }
  if (is("cs-algorithms.trace-tables")) {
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
  if (is("cs-algorithms.search-algorithms")) {
    const compare = context.rng() < 0.5;
    if (compare) {
      return multipleChoice(
        context,
        "search-comparison",
        "Which statement correctly compares linear and binary search?",
        "Linear search can inspect every item; binary search needs sorted data and discards half each step",
        ["Both require sorted data and always take one step", "Linear search always discards half of the data", "Binary search checks every item from the start", "Linear search is always faster for a very large sorted list"],
        "Linear search works sequentially on any list; binary search exploits sorted order to halve the remaining search space.",
        ["Match each algorithm to its data requirement and search pattern."]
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
  throw new Error(`No algorithms generator registered for ${context.skill.id}`);
}

function programmingQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("cs-programming.variables-types")) {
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
  if (is("cs-programming.assignment-comparison")) {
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
  if (is("cs-programming.input-validation")) {
    return multipleChoice(
      context,
      "input-validation",
      "A program needs an age from 0 to 120 inclusive. Which check is strongest before using the input?",
      "Confirm it is an integer and within the inclusive range 0 to 120",
      ["Check only that something was typed", "Accept any text and convert it later", "Check only that it is greater than zero", "Check that it has exactly three digits"],
      "Validation needs the correct type and every required range boundary.",
      ["Look for both a type check and a range check."]
    );
  }
  if (is("cs-programming.operators-expressions")) {
    const a = randomInt(context.rng, 2, 8);
    const b = randomInt(context.rng, 2, 8);
    const c = randomInt(context.rng, 1, 5);
    const answer = a + b * c;
    return numericByRequestedType(
      context,
      `operator-precedence-${a}-${b}-${c}`,
      `Evaluate ${a} + ${b} * ${c} using standard operator precedence.`,
      answer,
      [(a + b) * c, a * b + c, a + b + c, answer + c, Math.max(1, answer - b)],
      `Multiplication happens before addition: ${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${answer}.`,
      ["Use multiplication before addition unless brackets change the order."],
      { digits: 0 }
    );
  }
  if (is("cs-programming.subroutines")) {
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
  throw new Error(`No programming generator registered for ${context.skill.id}`);
}

function logicQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  const a = context.rng() < 0.5;
  const b = context.rng() < 0.5;
  if (is("cs-logic.not-operation")) {
    return booleanAnswer(
      context,
      `not-${a}`,
      `Evaluate NOT ${a ? "TRUE" : "FALSE"}.`,
      !a,
      `NOT reverses the input, so NOT ${a ? "TRUE" : "FALSE"} is ${!a ? "TRUE" : "FALSE"}.`,
      "NOT changes TRUE to FALSE and FALSE to TRUE."
    );
  }
  if (is("cs-logic.and-operation", "cs-logic.or-operation")) {
    const and = is("cs-logic.and-operation");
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
  if (is("cs-logic.truth-tables")) {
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
  if (is("cs-logic.combined-logic")) {
    const a = context.rng() < 0.5;
    const b = context.rng() < 0.5;
    const c = context.rng() < 0.5;
    const answer = !a && (b || c);
    return booleanAnswer(
      context,
      `combined-${a}-${b}-${c}`,
      `Evaluate NOT ${a ? "TRUE" : "FALSE"} AND (${b ? "TRUE" : "FALSE"} OR ${c ? "TRUE" : "FALSE"}).`,
      answer,
      `Evaluate the bracket first, then apply NOT and AND: NOT ${a ? "TRUE" : "FALSE"} AND (${b || c ? "TRUE" : "FALSE"}) = ${answer ? "TRUE" : "FALSE"}.`,
      "Brackets first, then NOT, then AND."
    );
  }
  throw new Error(`No logic generator registered for ${context.skill.id}`);
}

function systemsQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string; hint: string }> = {
    "cs-systems.hardware-software": {
      prompt: "Which item is system software rather than application software?",
      correct: "An operating system that manages hardware and files",
      distractors: ["A spreadsheet used to model a budget", "A game controlled by the learner", "A browser used to read web pages"],
      why: "System software manages the computer platform; applications perform user-facing tasks.",
      hint: "Choose the software that manages the computer itself.",
    },
    "cs-systems.cpu-components": {
      prompt: "Which CPU component performs arithmetic and logical operations?",
      correct: "Arithmetic logic unit (ALU)",
      distractors: ["Control unit", "Register", "Secondary storage"],
      why: "The ALU performs arithmetic and logical operations; the control unit coordinates and registers hold small amounts of working data.",
      hint: "The name arithmetic logic unit is the strongest clue.",
    },
    "cs-systems.fetch-decode-execute": {
      prompt: "What is the correct order of the instruction cycle?",
      correct: "Fetch → Decode → Execute",
      distractors: ["Decode → Fetch → Execute", "Execute → Decode → Fetch", "Fetch → Execute → Decode"],
      why: "The CPU fetches an instruction, decodes it, then executes it before the cycle repeats.",
      hint: "The instruction must be retrieved before it can be interpreted or run.",
    },
    "cs-systems.memory-hierarchy": {
      prompt: "Which statement about the memory hierarchy is correct?",
      correct: "Cache is faster and smaller than secondary storage, while RAM is normally volatile",
      distractors: ["Secondary storage is always faster than cache", "RAM always retains its contents without power", "Cache and secondary storage have identical capacity and speed"],
      why: "The hierarchy trades speed, capacity and persistence across cache, RAM and secondary storage.",
      hint: "Compare speed, size and whether power is required.",
    },
    "cs-systems.networks-security": {
      prompt: "Which pairing gives the most appropriate safeguard for a phishing attempt?",
      correct: "Verify the sender through a trusted route before following a link",
      distractors: ["Disable every security update", "Share the password with the message sender", "Open the link to see whether it is safe"],
      why: "Independent verification reduces the risk of trusting a fraudulent message.",
      hint: "Use a separate trusted channel rather than links or details in the message.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No systems generator registered for ${context.skill.id}`);
  return multipleChoice(context, `systems-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, [scenario.hint]);
}

const CS_PREFIX_GENERATORS: [string, (context: GenerationContext) => AssessmentQuestion][] = [
  ["cs-data.", dataQuestion],
  ["cs-algorithms.", algorithmsQuestion],
  ["cs-programming.", programmingQuestion],
  ["cs-logic.", logicQuestion],
  ["cs-systems.", systemsQuestion],
];

const CS_SKILL_PREFIXES = CS_PREFIX_GENERATORS.map(([prefix]) => prefix);

export function canGenerateComputerScienceSkill(skillId: string): boolean {
  return CS_SKILL_PREFIXES.some((prefix) => skillId.startsWith(prefix));
}

/** Stable-skill registration for the Computer Science specialist generators. */
export function generateComputerScienceQuestion(context: GenerationContext): AssessmentQuestion | null {
  const registration = CS_PREFIX_GENERATORS.find(([prefix]) => context.skill.id.startsWith(prefix));
  return registration ? registration[1](context) : null;
}
