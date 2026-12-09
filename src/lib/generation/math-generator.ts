import type { AssessmentQuestion } from "../../data/curriculum-registry";
import { generateConceptQuestion } from "./concept-generator";
import {
  fractionLabel,
  multipleChoice,
  numericByRequestedType,
  pick,
  randomInt,
  round,
  shortTextQuestion,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";

function percentOf(context: GenerationContext) {
  const percent = pick(context.rng, [5, 10, 12.5, 15, 20, 25, 30, 40, 50, 60, 75]);
  const base = randomInt(context.rng, 4, 20 + context.difficulty * 8) * 5;
  const answer = round(percent * base / 100, 3);
  const candidates = [answer, round(answer * 1.1, 3), round(answer * 0.9, 3), round(base * (100 - percent) / 100, 3), round(answer + percent, 3), round(Math.abs(answer - base / 10), 3)];
  return numericByRequestedType(
    context,
    `percent-of-${percent}-${base}`,
    `What is ${percent}% of ${base}?`,
    answer,
    candidates,
    `${percent}% = ${percent / 100}. Multiply ${base} by ${percent / 100} to get ${answer}.`,
    ["Convert the percentage to a decimal, then multiply."],
    { digits: 3, tolerance: 0.001 }
  );
}

function percentChange(context: GenerationContext) {
  const decrease = context.rng() < 0.4;
  const original = randomInt(context.rng, 3, 20) * 20;
  const percent = pick(context.rng, [5, 10, 20, 25, 50]);
  const change = original * percent / 100;
  const next = decrease ? original - change : original + change;
  const candidates = [percent, round(change / next * 100, 2), round(change, 2), round(percent * 1.5, 2), round(percent / 2, 2), round(percent + 10, 2)];
  return numericByRequestedType(
    context,
    `percent-change-${original}-${next}`,
    `A value ${decrease ? "falls" : "rises"} from ${original} to ${next}. What is the percentage ${decrease ? "decrease" : "increase"}?`,
    percent,
    candidates,
    `The change is ${change}. Divide by the original value ${original}, then multiply by 100: ${change}/${original} × 100 = ${percent}%.`,
    ["Always divide by the original value, not the new value."],
    { unit: "%", digits: 2 }
  );
}

function numberQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("m-numbers.order-of-operations")) {
      const a = randomInt(context.rng, 2, 9 + context.difficulty);
      const b = randomInt(context.rng, 2, 9);
      const c = randomInt(context.rng, 2, 6 + context.difficulty);
      const bracketed = context.difficulty >= 3;
      const answer = bracketed ? (a + b) * c : a + b * c;
      const expression = bracketed ? `(${a} + ${b}) × ${c}` : `${a} + ${b} × ${c}`;
      return numericByRequestedType(
        context,
        `bidmas-${a}-${b}-${c}-${bracketed}`,
        `Evaluate ${expression}.`,
        answer,
        [bracketed ? a + b * c : (a + b) * c, a * b + c, answer + c, answer - b, a + b + c, answer + 10],
        bracketed ? `Brackets first: ${a} + ${b} = ${a + b}. Then multiply by ${c} to get ${answer}.` : `Multiplication comes first: ${b} × ${c} = ${b * c}. Then add ${a} to get ${answer}.`,
        ["Use BIDMAS: brackets, indices, division/multiplication, then addition/subtraction."]
      );
  }
  if (is("m-numbers.percentage-change")) return percentChange(context);
  if (is("m-numbers.fraction-decimal-conversion")) {
      const denominator = pick(context.rng, [2, 4, 5, 8, 10, 20]);
      const numerator = randomInt(context.rng, 1, denominator - 1);
      const answer = round(numerator / denominator, 4);
      const label = fractionLabel(numerator, denominator);
      return numericByRequestedType(
        context,
        `fraction-decimal-${numerator}-${denominator}`,
        `Write ${label} as a decimal.`,
        answer,
        [round(answer + 0.1, 4), round(Math.abs(answer - 0.1), 4), round(numerator / (denominator + 1), 4), round(answer * 2, 4), round(answer / 2, 4), round(1 - answer, 4)],
        `Divide ${numerator} by ${denominator}: ${label} = ${answer}.`,
        ["The numerator is divided by the denominator."],
        { digits: 4, tolerance: 0.0001 }
      );
  }
  if (is("m-numbers.ratio-sharing")) {
      const first = randomInt(context.rng, 1, 5 + context.difficulty);
      const second = randomInt(context.rng, first + 1, first + 5);
      const unit = randomInt(context.rng, 4, 20) * (context.difficulty >= 4 ? 5 : 1);
      const total = (first + second) * unit;
      const larger = second * unit;
      return numericByRequestedType(
        context,
        `ratio-${first}-${second}-${unit}`,
        `Share ${total} in the ratio ${first} : ${second}. What is the larger share?`,
        larger,
        [first * unit, total - larger, (first + second) * (unit + 1), larger + unit, Math.abs(second - first) * unit, larger - unit],
        `There are ${first + second} parts. One part is ${total} ÷ ${first + second} = ${unit}, so the larger share is ${second} × ${unit} = ${larger}.`,
        ["Add the ratio parts first, then find the value of one part."]
      );
  }
  if (is("m-numbers.standard-form")) {
    const exponent = pick(context.rng, [-6, -5, -4, -3, 3, 4, 5, 6]);
    const coefficient = round(randomInt(context.rng, 11, 99) / 10, 1);
    const value = `${coefficient} × 10^${exponent}`;
    return numericByRequestedType(
      context,
      `standard-form-${coefficient}-${exponent}`,
      `${value} is in standard form. What power of 10 is used?`,
      exponent,
      [Math.abs(exponent), exponent + 1, exponent - 1, -exponent, exponent + 2, exponent - 2],
      `Standard form is a × 10ⁿ, so the power of 10 in ${value} is ${exponent}.`,
      ["Read the number after the 10."],
      { digits: 0 }
    );
  }

  if (is("g-fractions.fraction-operations", "g-fractions.fraction-applications")) {
    const denominator = pick(context.rng, [3, 4, 5, 6, 8, 10, 12]);
    const first = randomInt(context.rng, 1, denominator - 1);
    const second = randomInt(context.rng, 1, denominator - 1);
    const operation = is("g-fractions.fraction-applications") || context.rng() < 0.5 ? "multiply" : "add";
    if (operation === "multiply") {
      const otherDenominator = pick(context.rng, [2, 3, 4, 5, 6]);
      const otherNumerator = randomInt(context.rng, 1, otherDenominator - 1);
      const answer = round((first * otherNumerator) / (denominator * otherDenominator), 4);
      return numericByRequestedType(
        context,
        `fraction-multiply-${first}-${denominator}-${otherNumerator}-${otherDenominator}`,
        `Calculate ${first}/${denominator} × ${otherNumerator}/${otherDenominator}. Give your answer as a decimal.`,
        answer,
        [round(answer + 0.1, 4), round(Math.abs(answer - 0.1), 4), round((first + otherNumerator) / (denominator + otherDenominator), 4), round(answer * 2, 4), round(1 - answer, 4), round(answer / 2, 4)],
        `Multiply the numerators and denominators: ${first * otherNumerator}/${denominator * otherDenominator} = ${answer}.`,
        ["Multiply straight across, then divide to convert the fraction to a decimal."],
        { digits: 4, tolerance: 0.0001 }
      );
    }
    const subtract = context.rng() < 0.5;
    const top = subtract ? Math.abs(first - second) : first + second;
    const answer = round(top / denominator, 4);
    return numericByRequestedType(
      context,
      `fraction-${subtract ? "subtract" : "add"}-${first}-${second}-${denominator}`,
      `Calculate ${subtract ? `${Math.max(first, second)}/${denominator} − ${Math.min(first, second)}/${denominator}` : `${first}/${denominator} + ${second}/${denominator}`}. Give your answer as a decimal.`,
      answer,
      [round(answer + 0.1, 4), round(Math.abs(answer - 0.1), 4), round(first + second, 4), round(top / (denominator * 2), 4), round(1 - answer, 4), round(answer * 2, 4)],
      `The denominators are the same, so ${subtract ? "subtract" : "add"} the numerators: ${top}/${denominator} = ${answer}.`,
      ["Keep the common denominator and operate on the numerators."],
      { digits: 4, tolerance: 0.0001 }
    );
  }
  if (is("g-fractions.percent-of")) return percentOf(context);
  if (is("g-fractions.percentage-change")) return percentChange(context);
  if (is("g-fractions.unit-rate")) {
  const quantity = randomInt(context.rng, 2, 8 + context.difficulty);
  const cost = randomInt(context.rng, 3, 15) * quantity;
  const answer = cost / quantity;
  return numericByRequestedType(
    context,
    `unit-rate-${cost}-${quantity}`,
    `${quantity} identical notebooks cost $${cost}. What is the cost per notebook?`,
    answer,
    [cost * quantity, answer + 1, Math.max(1, answer - 1), answer * 2, cost - quantity, answer + 2],
    `Divide the total cost by the number of notebooks: $${cost} ÷ ${quantity} = $${answer}.`,
    ["A unit rate means the value for one item."],
    { digits: 2 }
  );
  }
  throw new Error(`No number generator registered for ${context.skill.id}`);
}

function algebraQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("g-algebra.translating-expressions")) {
    const multiplier = randomInt(context.rng, 2, 6);
    const add = randomInt(context.rng, 1, 9);
    const correct = `${multiplier}x + ${add}`;
    return multipleChoice(
      context,
      `translate-${multiplier}-${add}`,
      `Which expression means “${multiplier === 2 ? "twice" : `${multiplier} times`} a number, plus ${add}”?`,
      correct,
      [`${multiplier}x − ${add}`, `${multiplier}(x + ${add})`, `x + ${multiplier + add}`, `${multiplier + add}x`, `${multiplier}x + ${multiplier + add}`],
      `“Times a number” gives ${multiplier}x, and “plus ${add}” adds ${add}.`,
      ["Translate each phrase before combining them."],
      undefined,
      1
    );
  }
  if (is("m-algebra.like-terms")) {
    const a = randomInt(context.rng, 2, 9);
    const b = randomInt(context.rng, 2, 9);
    const sum = a + b;
    if (context.type === "short-text") {
      return shortTextQuestion(
        context,
        `like-terms-${a}-${b}`,
        `Simplify ${a}x + ${b}x. Write your answer without spaces.`,
        [`${sum}x`],
        `Add the coefficients: ${a} + ${b} = ${sum}, giving ${sum}x.`,
        ["Only add the coefficients; the letter stays the same."]
      );
    }
    return multipleChoice(
      context,
      `like-terms-${a}-${b}`,
      `Simplify ${a}x + ${b}x.`,
      `${sum}x`,
      [`${a * b}x`, `${sum}x²`, `${a - b}x`, `${sum + 1}x`, `${a}x${b}x`],
      `Add the coefficients: ${a} + ${b} = ${sum}, giving ${sum}x.`,
      ["Only add the coefficients; the letter stays the same."]
    );
  }
  if (is("m-algebra.expanding-brackets")) {
    const a = randomInt(context.rng, 2, 8);
    const b = randomInt(context.rng, 2, 9);
    const correct = `${a}x² + ${a * b}x`;
    return multipleChoice(
      context,
      `expand-${a}-${b}`,
      `Expand ${a}x(x + ${b}).`,
      correct,
      [`${a}x² + ${b}x`, `${a + b}x²`, `${a}x² + ${a + b}x`, `${a}x + ${a * b}`, `${a * b}x² + ${a}x`],
      `Multiply both terms inside the bracket by ${a}x: ${a}x × x + ${a}x × ${b}.`,
      ["Multiply every term inside the bracket by the term outside."]
    );
  }
  if (is("m-algebra.linear-equations", "g-algebra.linear-equations")) {
    const a = randomInt(context.rng, 2, 9 + context.difficulty);
    const x = randomInt(context.rng, 2, 10 + context.difficulty);
    const b = randomInt(context.rng, 1, 12);
    const c = a * x + b;
    return numericByRequestedType(
      context,
      `solve-${a}-${b}-${c}`,
      `Solve ${a}x + ${b} = ${c}.`,
      x,
      [x + 1, x - 1, round((c + b) / a, 2), round(c / a, 2), a + b, c - x],
      `Subtract ${b} from both sides to get ${a}x = ${a * x}. Divide by ${a}, so x = ${x}.`,
      ["Undo the addition first, then undo the multiplication."],
      { digits: 2 }
    );
  }
  if (is("m-algebra.laws-of-indices")) {
    const first = randomInt(context.rng, 2, 6);
    const second = randomInt(context.rng, 2, 6);
    const answer = first + second;
    return numericByRequestedType(
      context,
      `indices-${first}-${second}`,
      `Simplify x^${first} × x^${second}. What is the resulting power of x?`,
      answer,
      [first * second, answer + 1, Math.abs(first - second), answer + 2, first + second + 3, first * second + 1],
      `When multiplying powers with the same base, add the indices: ${first} + ${second} = ${answer}.`,
      ["The base stays as x; add the powers."],
      { digits: 0 }
    );
  }
  if (is("m-algebra.double-brackets")) {
    const a = randomInt(context.rng, 1, 6);
    const b = randomInt(context.rng, 1, 6);
    const sum = a + b;
    const product = a * b;
    const correct = `x² + ${sum}x + ${product}`;
    return multipleChoice(
      context,
      `double-bracket-${a}-${b}`,
      `Expand (x + ${a})(x + ${b}).`,
      correct,
      [`x² + ${product}x + ${sum}`, `x² + ${sum}x − ${product}`, `x² + ${a + b + 1}x + ${product}`, `2x² + ${sum}x + ${product}`, `x² + ${sum}x + ${product + 1}`],
      `The middle term uses ${a} + ${b} = ${sum}; the constant uses ${a} × ${b} = ${product}.`,
      ["Multiply first, outer, inner and last."]
    );
  }
  if (is("g-algebra.substitution")) {
    const m = randomInt(context.rng, 2, 7);
    const b = randomInt(context.rng, -5, 8);
    const x = randomInt(context.rng, 1, 8);
    const answer = m * x + b;
    return numericByRequestedType(
      context,
      `line-evaluate-${m}-${b}-${x}`,
      `For y = ${m}x ${b < 0 ? `− ${Math.abs(b)}` : `+ ${b}`}, what is y when x = ${x}?`,
      answer,
      [m * x - b, m + x + b, answer + m, answer - m, m * (x + b), answer + 2],
      `Substitute x = ${x}: y = ${m} × ${x} ${b < 0 ? `− ${Math.abs(b)}` : `+ ${b}`} = ${answer}.`,
      ["Replace x with the given value, then follow order of operations."],
      { digits: 0 }
    );
  }
  if (is("g-algebra.slope")) {
    const x1 = randomInt(context.rng, -4, 4);
    const y1 = randomInt(context.rng, -4, 6);
    const run = randomInt(context.rng, 1, 6);
    const rise = randomInt(context.rng, -8, 10);
    const x2 = x1 + run;
    const y2 = y1 + rise;
    const answer = round(rise / run, 3);
    return numericByRequestedType(
      context,
      `slope-${x1}-${y1}-${x2}-${y2}`,
      `A line passes through (${x1}, ${y1}) and (${x2}, ${y2}). What is its slope?`,
      answer,
      [round(run / (rise || 1), 3), rise, run, answer + 1, answer - 1, round((y2 - y1) / (x1 - x2), 3)],
      `Slope = rise ÷ run = (${y2} − ${y1}) ÷ (${x2} − ${x1}) = ${rise}/${run} = ${answer}.`,
      ["Change in y goes on top; change in x goes on the bottom."],
      { digits: 3, tolerance: 0.001 }
    );
  }
  if (!is("g-algebra.linear-relationships")) throw new Error(`No algebra generator registered for ${context.skill.id}`);
  const statement = pick(context.rng, [
    { text: "A horizontal line has a slope of 0.", answer: true, why: "There is no vertical rise, so rise ÷ run = 0." },
    { text: "A vertical line has a slope of 0.", answer: false, why: "A vertical line has no horizontal run, so its slope is undefined." },
    { text: "A negative slope falls from left to right.", answer: true, why: "As x increases, y decreases, giving a negative rise." },
  ]);
  if (context.type === "true-false") {
    return trueFalseQuestion(context, "slope-concept", `True or false: ${statement.text}`, statement.answer, statement.why, ["Slope is rise divided by run."]);
  }
  return generateConceptQuestion(context);
}

function pythagoreanQuestion(context: GenerationContext): AssessmentQuestion {
  const triples = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [7, 24, 25]];
  const [a, b, c] = pick(context.rng, triples);
  const scale = randomInt(context.rng, 1, context.difficulty >= 4 ? 3 : 1);
  return numericByRequestedType(
    context,
    `pythagoras-${a}-${b}-${scale}`,
    `A right-angled triangle has perpendicular sides ${a * scale} cm and ${b * scale} cm. How long is the hypotenuse?`,
    c * scale,
    [(a + b) * scale, c * scale + scale, (a + b + 1) * scale, c * scale + 2, Math.abs(b - a) * scale, c * scale + 5],
    `a² + b² = c². Here c² = ${a * scale}² + ${b * scale}² = ${(c * scale) ** 2}, so c = ${c * scale} cm.`,
    ["The hypotenuse is opposite the right angle and is the longest side."],
    { unit: "cm", digits: 0 }
  );
}

function geometryQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("m-geometry.polygon-angles")) {
      const sides = randomInt(context.rng, 5, 6 + context.difficulty);
      const answer = (sides - 2) * 180;
      return numericByRequestedType(
        context,
        `polygon-${sides}`,
        `What is the sum of the interior angles of a ${sides}-sided polygon?`,
        answer,
        [sides * 180, (sides - 1) * 180, answer + 180, answer - 180, 360, answer + 360],
        `Use (n − 2) × 180°: (${sides} − 2) × 180° = ${answer}°.`,
        ["Subtract 2 from the number of sides, then multiply by 180."],
        { unit: "°", acceptedUnits: ["degrees"], digits: 0 }
      );
  }
  if (is("m-geometry.pythagoras")) return pythagoreanQuestion(context);
  if (is("m-geometry.circle-measure")) {
      const radius = randomInt(context.rng, 2, 8 + context.difficulty);
      const area = context.rng() < 0.5;
      const answer = round((area ? Math.PI : 2 * Math.PI) * (area ? radius ** 2 : radius), 2);
      return numericByRequestedType(
        context,
        `circle-${area ? "area" : "circumference"}-${radius}`,
        `Using π ≈ 3.14, find the ${area ? "area" : "circumference"} of a circle with radius ${radius} cm. Give your answer to 2 decimal places.`,
        answer,
        [round((area ? 2 * 3.14 * radius : 3.14 * radius ** 2), 2), round(answer + 3.14, 2), round(answer - 3.14, 2), round(answer * 2, 2), round(answer / 2, 2), round(answer + radius, 2)],
        area ? `Area = πr² = 3.14 × ${radius}² = ${answer} cm².` : `Circumference = 2πr = 2 × 3.14 × ${radius} = ${answer} cm.`,
        [area ? "Square the radius before multiplying by π." : "Multiply the diameter by π."],
        { unit: area ? "cm²" : "cm", acceptedUnits: [area ? "cm^2" : "centimetres"], tolerance: 0.02, digits: 2 }
      );
  }
  if (is("m-geometry.similar-shapes")) {
      const scale = randomInt(context.rng, 2, 4 + context.difficulty);
      const length = randomInt(context.rng, 3, 12);
      const area = context.rng() < 0.5;
      const answer = area ? scale ** 2 : scale * length;
      return numericByRequestedType(
        context,
        `similar-${area ? "area" : "length"}-${scale}-${length}`,
        area
          ? `Two similar shapes have length scale factor ${scale}. What is their area scale factor?`
          : `Two similar shapes have length scale factor ${scale}. A side of ${length} cm on the smaller shape corresponds to what length on the larger shape?`,
        answer,
        [area ? scale : scale + length, scale ** 2 + scale, answer + scale, answer - scale, area ? scale ** 3 : length, answer * 2],
        area ? `Area scale factor = k² = ${scale}² = ${answer}.` : `Multiply the corresponding length by ${scale}: ${length} × ${scale} = ${answer} cm.`,
        ["Lengths scale by k, areas by k², and volumes by k³."],
        { unit: area ? undefined : "cm", digits: 0 }
      );
  }
  if (is("m-geometry.triangle-angles")) {
    const first = randomInt(context.rng, 35, 80);
    const second = randomInt(context.rng, 30, 180 - first - 20);
    const answer = 180 - first - second;
    return numericByRequestedType(
      context,
      `triangle-angle-${first}-${second}`,
      `Two angles in a triangle are ${first}° and ${second}°. Find the third angle.`,
      answer,
      [180 - first, 180 - second, first + second, answer + 10, answer - 10, 360 - first - second],
      `Triangle angles sum to 180°: 180 − ${first} − ${second} = ${answer}°.`,
      ["Add the two known angles, then subtract from 180."],
      { unit: "°", acceptedUnits: ["degrees"], digits: 0 }
    );
  }

  if (is("g-geometry.area-perimeter")) {
    const length = randomInt(context.rng, 4, 15 + context.difficulty);
    const width = randomInt(context.rng, 3, 12 + context.difficulty);
    const triangle = context.rng() < 0.45;
    const answer = triangle ? round(length * width / 2, 2) : length * width;
    return numericByRequestedType(
      context,
      `${triangle ? "triangle" : "rectangle"}-area-${length}-${width}`,
      triangle
        ? `A triangle has base ${length} cm and perpendicular height ${width} cm. Find its area.`
        : `A rectangle is ${length} cm by ${width} cm. Find its area.`,
      answer,
      [length * width, length + width, 2 * (length + width), answer + length, answer - width, length * (width + 1)],
      triangle ? `Triangle area = ½ × ${length} × ${width} = ${answer} cm².` : `Rectangle area = ${length} × ${width} = ${answer} cm².`,
      [triangle ? "For a triangle, multiply base by height then halve it." : "Multiply length by width."],
      { unit: "cm²", acceptedUnits: ["cm^2"], digits: 2 }
    );
  }
  if (is("g-geometry.volume")) {
    const radius = randomInt(context.rng, 2, 8 + context.difficulty);
    const height = randomInt(context.rng, 4, 12);
    const cylinder = context.rng() < 0.55;
    if (cylinder) {
      const answer = round(3.14 * radius ** 2 * height, 2);
      return numericByRequestedType(
        context,
        `cylinder-${radius}-${height}`,
        `Using π ≈ 3.14, find the volume of a cylinder with radius ${radius} cm and height ${height} cm.`,
        answer,
        [round(3.14 * radius * height, 2), round(2 * 3.14 * radius * height, 2), round(answer + 31.4, 2), round(answer - 31.4, 2), round(answer * 2, 2), round(3.14 * radius ** 2 + height, 2)],
        `Cylinder volume = πr²h = 3.14 × ${radius}² × ${height} = ${answer} cm³.`,
        ["Find the circular base area first, then multiply by height."],
        { unit: "cm³", acceptedUnits: ["cm^3"], tolerance: 0.02, digits: 2 }
      );
    }
    const width = randomInt(context.rng, 3, 10);
    const answer = radius * width * height;
    return numericByRequestedType(
      context,
      `box-volume-${radius}-${width}-${height}`,
      `A box measures ${radius} cm by ${width} cm by ${height} cm. Find its volume.`,
      answer,
      [2 * (radius * width + width * height + radius * height), radius * width + height, answer + radius * width, answer - height, answer * 2, radius + width + height],
      `Volume = length × width × height = ${radius} × ${width} × ${height} = ${answer} cm³.`,
      ["Multiply all three dimensions together."],
      { unit: "cm³", acceptedUnits: ["cm^3"], digits: 0 }
    );
  }
  if (is("g-geometry.pythagoras")) return pythagoreanQuestion(context);
  if (is("g-geometry.angles")) return angleRelationshipQuestion(context);
  if (is("g-geometry.coordinate-geometry")) return coordinateGeometryQuestion(context);
  throw new Error(`No geometry generator registered for ${context.skill.id}`);
}

function angleRelationshipQuestion(context: GenerationContext): AssessmentQuestion {
  const kind = pick(context.rng, ["complementary", "supplementary", "triangle"] as const);
  const first = randomInt(context.rng, 20, kind === "triangle" ? 80 : 65);
  const second = kind === "triangle" ? randomInt(context.rng, 20, 140 - first) : 0;
  const total = kind === "complementary" ? 90 : 180;
  const answer = kind === "triangle" ? 180 - first - second : total - first;
  const prompt = kind === "complementary"
    ? `Two angles are complementary. One is ${first}°. What is the other?`
    : kind === "supplementary"
      ? `Two angles form a straight line. One is ${first}°. What is the other?`
      : `Two angles in a triangle are ${first}° and ${second}°. Find the third angle.`;
  return numericByRequestedType(
    context,
    `angles-${kind}-${first}-${second}`,
    prompt,
    answer,
    [total - answer, first + second, answer + 10, Math.max(1, answer - 10), kind === "triangle" ? 360 - first - second : 180 - first],
    kind === "complementary"
      ? `Complementary angles sum to 90°, so 90 − ${first} = ${answer}°.`
      : kind === "supplementary"
        ? `Angles on a straight line sum to 180°, so 180 − ${first} = ${answer}°.`
        : `Triangle angles sum to 180°, so 180 − ${first} − ${second} = ${answer}°.`,
    [kind === "complementary" ? "Complementary angles sum to 90°." : "Angles on a straight line or inside a triangle sum to 180°."],
    { unit: "°", acceptedUnits: ["degrees"], digits: 0 }
  );
}

function coordinateGeometryQuestion(context: GenerationContext): AssessmentQuestion {
  const [a, b, c] = pick(context.rng, [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17]]);
  const x1 = randomInt(context.rng, -6, 4);
  const y1 = randomInt(context.rng, -5, 5);
  const x2 = x1 + a;
  const y2 = y1 + b;
  return numericByRequestedType(
    context,
    `coordinate-distance-${x1}-${y1}-${x2}-${y2}`,
    `A point moves from (${x1}, ${y1}) to (${x2}, ${y2}) on a coordinate grid. What is the straight-line distance?`,
    c,
    [a + b, Math.abs(a - b), c + 1, c + 2, a * b, Math.max(1, c - 1)],
    `The horizontal and vertical displacements are ${a} and ${b}. Distance = √(${a}² + ${b}²) = ${c}.`,
    ["Form a right triangle from the horizontal and vertical changes."],
    { digits: 0 }
  );

}

function trigQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("m-trig.trigonometric-ratios")) {
    const ratio = pick(context.rng, [
      { name: "sin θ", correct: "Opposite ÷ Hypotenuse", candidates: ["Adjacent ÷ Hypotenuse", "Opposite ÷ Adjacent", "Hypotenuse ÷ Opposite"] },
      { name: "cos θ", correct: "Adjacent ÷ Hypotenuse", candidates: ["Opposite ÷ Hypotenuse", "Opposite ÷ Adjacent", "Hypotenuse ÷ Adjacent"] },
      { name: "tan θ", correct: "Opposite ÷ Adjacent", candidates: ["Adjacent ÷ Hypotenuse", "Opposite ÷ Hypotenuse", "Adjacent ÷ Opposite"] },
    ]);
    return multipleChoice(
      context,
      `ratio-${ratio.name}`,
      `Which ratio defines ${ratio.name}?`,
      ratio.correct,
      ratio.candidates,
      `${ratio.name} = ${ratio.correct}. Use SOHCAHTOA to choose the correct sides.`,
      ["SOH: sine = opposite/hypotenuse; CAH: cosine = adjacent/hypotenuse; TOA: tangent = opposite/adjacent."]
    );
  }
  if (is("m-trig.side-selection")) return sideSelectionQuestion(context);
  if (is("m-trig.finding-sides")) {
    const angle = pick(context.rng, [30, 45, 60]);
    const ratio = pick(context.rng, ["sin", "cos", "tan"] as const);
    const known = randomInt(context.rng, 5, 12 + context.difficulty);
    const radians = angle * Math.PI / 180;
    const factor = ratio === "sin" ? Math.sin(radians) : ratio === "cos" ? Math.cos(radians) : Math.tan(radians);
    const answer = round(known * factor, 2);
    const knownSide = ratio === "tan" ? "adjacent" : "hypotenuse";
    const wantedSide = ratio === "cos" ? "adjacent" : "opposite";
    return numericByRequestedType(
      context,
      `trig-side-${ratio}-${angle}-${known}`,
      `In a right-angled triangle, θ = ${angle}° and the ${knownSide} is ${known} cm. Find the ${wantedSide} side. Give your answer to 2 decimal places.`,
      answer,
      [round(known / factor, 2), round(known * (ratio === "sin" ? Math.cos(radians) : Math.sin(radians)), 2), round(answer + 1, 2), round(Math.abs(answer - 1), 2), round(known, 2), round(answer * 2, 2)],
      `${ratio}(${angle}°) = ${wantedSide} ÷ ${knownSide}. Rearrange to get ${wantedSide} = ${known} × ${ratio}(${angle}°) ≈ ${answer} cm.`,
      ["Choose the ratio that contains the side you know and the side you need."],
      { unit: "cm", tolerance: 0.03, digits: 2 }
    );
  }
  if (is("m-trig.finding-angles")) {
    const triples = [
      { opposite: 3, adjacent: 4, angle: 36.87 },
      { opposite: 4, adjacent: 3, angle: 53.13 },
      { opposite: 5, adjacent: 12, angle: 22.62 },
      { opposite: 12, adjacent: 5, angle: 67.38 },
      { opposite: 1, adjacent: 1, angle: 45 },
      { opposite: 1, adjacent: 2, angle: 26.57 },
      { opposite: 2, adjacent: 1, angle: 63.43 },
      { opposite: 1, adjacent: 3, angle: 18.43 },
      { opposite: 3, adjacent: 1, angle: 71.57 },
    ];
    const triple = pick(context.rng, triples);
    const scale = randomInt(context.rng, 1, context.difficulty >= 4 ? 3 : 1);
    const adjacent = triple.adjacent * scale;
    const opposite = triple.opposite * scale;
    const answer = round(triple.angle, 2);
    return numericByRequestedType(
      context,
      `trig-angle-${triple.opposite}-${triple.adjacent}`,
      `In a right-angled triangle, the side opposite θ is ${opposite} cm and the side adjacent to θ is ${adjacent} cm. Find θ to 2 decimal places.`,
      answer,
      [round(90 - answer, 2), round(answer + 10, 2), round(Math.abs(answer - 10), 2), 45, 60, 30],
      `tan θ = opposite ÷ adjacent = ${round(opposite / adjacent, 4)}. Use tan⁻¹ to get θ ≈ ${answer}°.`,
      ["Use inverse tangent after dividing opposite by adjacent."],
      { unit: "°", acceptedUnits: ["degrees"], tolerance: 0.05, digits: 2 }
    );
  }
  if (is("m-trig.calculator-mode")) {
    const statements = [
      { text: "A calculator set to radians will still display degree-based trigonometric answers correctly without conversion.", answer: false, why: "Radian mode measures angles in radians, so degree calculations require degree mode or conversion." },
      { text: "Before using sin, cos or tan for a degree question, check that the calculator is in degree mode.", answer: true, why: "Degree mode keeps the entered angle and the inverse-trigonometric result in degrees." },
      { text: "An inverse trigonometric function can return an angle in degrees when the calculator is in degree mode.", answer: true, why: "Degree mode affects the angle unit used for input and output." },
    ];
    const statement = pick(context.rng, statements);
    return trueFalseQuestion(context, "calculator-mode", `True or false: ${statement.text}`, statement.answer, statement.why, ["Check the angle unit before calculating."]);
  }
  throw new Error(`No trigonometry generator registered for ${context.skill.id}`);
}

function sideSelectionQuestion(context: GenerationContext): AssessmentQuestion {
  const scenario = pick(context.rng, [
    { known: "adjacent", needed: "hypotenuse", correct: "cos θ = adjacent ÷ hypotenuse", options: ["sin θ = opposite ÷ hypotenuse", "tan θ = opposite ÷ adjacent", "cos θ = adjacent ÷ hypotenuse", "sin θ = adjacent ÷ opposite"] },
    { known: "opposite", needed: "adjacent", correct: "tan θ = opposite ÷ adjacent", options: ["cos θ = adjacent ÷ hypotenuse", "tan θ = opposite ÷ adjacent", "sin θ = opposite ÷ hypotenuse", "tan θ = adjacent ÷ opposite"] },
    { known: "opposite", needed: "hypotenuse", correct: "sin θ = opposite ÷ hypotenuse", options: ["cos θ = opposite ÷ hypotenuse", "sin θ = opposite ÷ hypotenuse", "tan θ = opposite ÷ adjacent", "cos θ = adjacent ÷ hypotenuse"] },
  ]);
  return multipleChoice(
    context,
    `select-ratio-${scenario.known}-${scenario.needed}`,
    `A right triangle has a known ${scenario.known} side and you need the ${scenario.needed}. Which ratio should you use?`,
    scenario.correct,
    scenario.options.filter((option) => option !== scenario.correct),
    `${scenario.correct} contains both the ${scenario.known} and ${scenario.needed} sides.`,
    ["Label opposite, adjacent and hypotenuse relative to the chosen angle first."]
  );
}

function statsQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("m-stats.averages")) {
    const count = context.difficulty >= 3 ? 6 : 5;
    const values = Array.from({ length: count }, () => randomInt(context.rng, 2, 12 + context.difficulty * 2));
    const askMedian = context.rng() < 0.45;
    if (askMedian) {
      const sorted = [...values].sort((a, b) => a - b);
      const answer = count % 2 ? sorted[Math.floor(count / 2)] : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
      return numericByRequestedType(
        context,
        `median-${values.join("-")}`,
        `Find the median of ${values.join(", ")}.`,
        answer,
        [Math.max(...values), Math.min(...values), sorted[Math.floor(count / 2)], round(values.reduce((a, b) => a + b, 0) / count, 2), answer + 1, answer - 1],
        `Order the values first: ${sorted.join(", ")}. The median is ${answer}.`,
        ["The median is the middle value after ordering; average the middle pair for an even count."],
        { digits: 1 }
      );
    }
    const finalValues = Array.from({ length: count }, () => randomInt(context.rng, 2, 12 + context.difficulty * 2));
    const total = finalValues.reduce((sum, value) => sum + value, 0);
    const answer = round(total / count, 2);
    return numericByRequestedType(
      context,
      `mean-${finalValues.join("-")}`,
      `Find the mean of ${finalValues.join(", ")}. Give your answer to 2 decimal places if needed.`,
      answer,
      [round(answer + 1, 2), round(answer - 1, 2), total, Math.max(...finalValues), Math.min(...finalValues), round(answer + 2, 2)],
      `The total is ${total}. Divide by ${count} values to get a mean of ${answer}.`,
      ["Add all the values, then divide by how many there are."],
      { digits: 2, tolerance: 0.001 }
    );
  }
  if (is("m-stats.range")) {
    const values = Array.from({ length: 5 }, () => randomInt(context.rng, 2, 20 + context.difficulty * 3));
    const answer = Math.max(...values) - Math.min(...values);
    return numericByRequestedType(
      context,
      `range-${values.join("-")}`,
      `Find the range of ${values.join(", ")}.`,
      answer,
      [Math.max(...values), Math.min(...values), answer + 1, Math.max(1, answer - 1), Math.round(values.reduce((a, b) => a + b, 0) / values.length), answer + 2],
      `Range = largest − smallest = ${Math.max(...values)} − ${Math.min(...values)} = ${answer}.`,
      ["Subtract the smallest value from the largest."],
      { digits: 0 }
    );
  }
  if (is("m-stats.single-event-probability", "g-data.probability")) {
    const total = randomInt(context.rng, 6, 12 + context.difficulty * 2);
    const favourable = randomInt(context.rng, 1, total - 1);
    const answer = round(favourable / total, 4);
    return numericByRequestedType(
      context,
      `probability-${favourable}-${total}`,
      `A bag contains ${favourable} red counters and ${total - favourable} blue counters. One counter is chosen at random. What is the probability of red? Give a decimal.`,
      answer,
      [round((total - favourable) / total, 4), round(favourable / (total - favourable), 4), round(answer + 0.1, 4), round(Math.abs(answer - 0.1), 4), round(answer * 2, 4), 1],
      `Probability = favourable ÷ total = ${favourable}/${total} = ${answer}.`,
      ["Divide the number of favourable outcomes by the total number of outcomes."],
      { digits: 4, tolerance: 0.0001 }
    );
  }
  if (is("m-stats.complementary-events")) {
    const total = randomInt(context.rng, 5, 12 + context.difficulty);
    const favourable = randomInt(context.rng, 1, total - 1);
    const answer = round(1 - favourable / total, 4);
    return numericByRequestedType(
      context,
      `complement-${favourable}-${total}`,
      `The probability of an event happening is ${favourable}/${total}. What is the probability that it does not happen? Give a decimal.`,
      answer,
      [round(favourable / total, 4), round(answer + 0.1, 4), round(Math.abs(answer - 0.1), 4), 1, round(answer * 2, 4), round(answer / 2, 4)],
      `Probabilities sum to 1, so P(not happening) = 1 − ${favourable}/${total} = ${answer}.`,
      ["Subtract the given probability from 1."],
      { digits: 4, tolerance: 0.0001 }
    );
  }
  if (is("m-stats.independent-events", "g-data.combined-probability")) {
    const first = pick(context.rng, [2, 3, 4, 6]);
    const second = pick(context.rng, [2, 3, 4, 6]);
    const answer = round(1 / (first * second), 4);
    return numericByRequestedType(
      context,
      `independent-${first}-${second}`,
      `Two independent events have probabilities 1/${first} and 1/${second}. What is the probability that both happen? Give a decimal.`,
      answer,
      [round(1 / first + 1 / second, 4), round(1 / (first + second), 4), round(answer * 2, 4), round(answer + 0.1, 4), round(1 / first, 4), round(1 / second, 4)],
      `For independent events, multiply: 1/${first} × 1/${second} = 1/${first * second} ≈ ${answer}.`,
      ["Multiply probabilities for independent events."],
      { digits: 4, tolerance: 0.0001 }
    );
  }
  if (is("g-data.statistical-reasoning")) return statisticalReasoningQuestion(context);
  if (is("g-data.data-displays")) {
    const angle = pick(context.rng, [30, 45, 60, 90, 120, 180]);
  const total = randomInt(context.rng, 4, 18) * 12;
  const answer = round(total * angle / 360, 2);
  return numericByRequestedType(
    context,
    `pie-${angle}-${total}`,
    `A pie chart has a sector of ${angle}°. The total represented is ${total}. What value does this sector represent?`,
    answer,
    [round(total * (360 - angle) / 360, 2), round(total / angle, 2), round(answer + angle, 2), round(answer * 2, 2), round(total / 2, 2), round(answer / 2, 2)],
    `The sector is ${angle}/360 of the total: ${total} × ${angle}/360 = ${answer}.`,
    ["A full pie chart represents 360°."],
    { digits: 2 }
  );
  }
  if (is("g-data.data-interpretation")) {
    const categories = ["North", "South", "East", "West"];
    const values = categories.map(() => randomInt(context.rng, 8, 40));
    const first = pick(context.rng, [0, 1, 2, 3]);
    const second = (first + 1 + randomInt(context.rng, 0, 2)) % 4;
    const answer = Math.abs(values[first] - values[second]);
    return numericByRequestedType(
      context,
      `data-interpretation-${values.join("-")}-${first}-${second}`,
      `A table records sales: ${categories.map((category, index) => `${category} = ${values[index]}`).join(", ")}. How many more or fewer sales were recorded for ${categories[first]} than ${categories[second]}?`,
      answer,
      [values[first] + values[second], values[first], values[second], answer + 1, Math.max(0, answer - 1), answer + 2],
      `Read the two values from the same scale and subtract: |${values[first]} − ${values[second]}| = ${answer}.`,
      ["Compare the two named categories, not the total."],
      { digits: 0 }
    );
  }
  throw new Error(`No statistics generator registered for ${context.skill.id}`);
}

function statisticalReasoningQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios = [
    {
      prompt: "A sample of 30 students at one school has a mean study time of 45 minutes. Which conclusion is justified?",
      correct: "The sampled students have a mean of 45 minutes; a wider claim needs representative evidence.",
      distractors: ["Every student in the country studies exactly 45 minutes.", "The sample proves all students study more than 30 minutes.", "The mean must equal every individual's study time."],
      why: "A sample statistic describes the sample; wider conclusions need representative sampling and attention to variation.",
    },
    {
      prompt: "Two data sets both have a mean of 10, but set A is tightly clustered and set B is widely spread. What does this show?",
      correct: "The same centre can hide different amounts of variation.",
      distractors: ["Both sets must contain identical values.", "The range of both sets must be zero.", "Set B must have the larger mean."],
      why: "An average describes centre, not spread; range or another measure of variation is also needed.",
    },
  ];
  const scenario = pick(context.rng, scenarios);
  return multipleChoice(
    context,
    `statistical-reasoning-${scenarios.indexOf(scenario)}`,
    scenario.prompt,
    scenario.correct,
    scenario.distractors,
    scenario.why,
    ["Do not claim more than the sample and the measure of centre support."]
  );
}

const MATH_SKILL_PREFIXES = ["m-numbers.", "g-fractions.", "m-algebra.", "g-algebra.", "m-geometry.", "g-geometry.", "m-trig.", "m-stats.", "g-data."];

/**
 * Registers the specialist mathematics generators by stable skill ID.
 * Topic IDs locate presentation resources only; they never select a template.
 */
export function canGenerateMathSkill(skillId: string): boolean {
  return MATH_SKILL_PREFIXES.some((prefix) => skillId.startsWith(prefix));
}

export function generateMathQuestion(context: GenerationContext): AssessmentQuestion | null {
  const skillId = context.skill.id;
  if (!MATH_SKILL_PREFIXES.some((prefix) => skillId.startsWith(prefix))) return null;
  if (skillId.startsWith("m-numbers.") || skillId.startsWith("g-fractions.")) return numberQuestion(context);
  if (skillId.startsWith("m-algebra.") || skillId.startsWith("g-algebra.")) return algebraQuestion(context);
  if (skillId.startsWith("m-geometry.") || skillId.startsWith("g-geometry.")) return geometryQuestion(context);
  if (skillId.startsWith("m-trig.")) return trigQuestion(context);
  if (skillId.startsWith("m-stats.") || skillId.startsWith("g-data.")) return statsQuestion(context);
  return null;
}
