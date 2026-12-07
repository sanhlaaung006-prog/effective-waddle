import type { AssessmentQuestion } from "../../data/curriculum-registry";
import { generateConceptQuestion } from "./concept-generator";
import {
  multipleChoice,
  numericByRequestedType,
  pick,
  randomInt,
  round,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";

function motionQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 0) {
    const speed = randomInt(context.rng, 2, 12 + context.difficulty * 3);
    const time = randomInt(context.rng, 2, 12 + context.difficulty);
    const distance = speed * time;
    const ask = pick(context.rng, ["distance", "speed", "time"] as const);
    if (ask === "distance") {
      return numericByRequestedType(
        context,
        `speed-distance-${speed}-${time}`,
        `A cyclist travels at a steady ${speed} m/s for ${time} s. How far do they travel?`,
        distance,
        [speed + time, time * (speed + 1), distance + speed, distance - time, distance * 2, Math.max(1, distance - speed)],
        `Distance = speed × time = ${speed} × ${time} = ${distance} m.`,
        ["Speed = distance ÷ time, so distance = speed × time."],
        { unit: "m", digits: 0 }
      );
    }
    if (ask === "speed") {
      return numericByRequestedType(
        context,
        `speed-rate-${distance}-${time}`,
        `A runner covers ${distance} m in ${time} s. What is their average speed?`,
        speed,
        [distance * time, distance - time, speed + 1, Math.max(1, speed - 1), time, speed * 2],
        `Average speed = total distance ÷ total time = ${distance} ÷ ${time} = ${speed} m/s.`,
        ["Divide the total distance by the total time."],
        { unit: "m/s", digits: 0 }
      );
    }
    return numericByRequestedType(
      context,
      `speed-time-${distance}-${speed}`,
      `How long does it take to travel ${distance} m at a steady ${speed} m/s?`,
      time,
      [distance * speed, distance - speed, time + 1, Math.max(1, time - 1), speed, time * 2],
      `Time = distance ÷ speed = ${distance} ÷ ${speed} = ${time} s.`,
      ["Rearrange speed = distance ÷ time to time = distance ÷ speed."],
      { unit: "s", acceptedUnits: ["seconds"], digits: 0 }
    );
  }
  if (objective === 1) {
    const initial = randomInt(context.rng, 0, 12);
    const change = randomInt(context.rng, 2, 16);
    const final = context.rng() < 0.25 ? Math.max(0, initial - change) : initial + change;
    const time = randomInt(context.rng, 2, 10);
    const answer = round((final - initial) / time, 2);
    return numericByRequestedType(
      context,
      `acceleration-${initial}-${final}-${time}`,
      `A vehicle changes velocity from ${initial} m/s to ${final} m/s in ${time} s. What is its acceleration?`,
      answer,
      [round((initial - final) / time, 2), round(final / time, 2), round(initial / time, 2), round(answer + 1, 2), round(answer - 1, 2), final - initial],
      `Acceleration = (final velocity − initial velocity) ÷ time = (${final} − ${initial}) ÷ ${time} = ${answer} m/s².`,
      ["Subtract the initial velocity from the final velocity, then divide by time."],
      { unit: "m/s²", acceptedUnits: ["m/s^2"], tolerance: 0.01, digits: 2 }
    );
  }
  if (objective === 2) {
    const first = randomInt(context.rng, 5, 30 + context.difficulty * 5);
    const second = randomInt(context.rng, 5, 30 + context.difficulty * 5);
    const opposite = context.rng() < 0.6;
    const answer = opposite ? Math.abs(first - second) : first + second;
    return numericByRequestedType(
      context,
      `resultant-${first}-${second}-${opposite}`,
      `Two forces of ${first} N and ${second} N act ${opposite ? "in opposite directions" : "in the same direction"} on an object. What is the resultant force?`,
      answer,
      [first + second, Math.abs(first - second), Math.max(first, second), first * second, answer + 5, Math.max(0, answer - 5)],
      opposite
        ? `Opposite forces subtract: |${first} − ${second}| = ${answer} N.`
        : `Forces in the same direction add: ${first} + ${second} = ${answer} N.`,
      ["Forces in the same direction add; opposite forces subtract."],
      { unit: "N", acceptedUnits: ["newtons"], digits: 0 }
    );
  }
  if (objective === 3) {
    const mass = randomInt(context.rng, 2, 12 + context.difficulty * 2);
    const acceleration = randomInt(context.rng, 2, 9 + context.difficulty);
    const force = mass * acceleration;
    const ask = pick(context.rng, ["force", "mass", "acceleration"] as const);
    if (ask === "force") {
      return numericByRequestedType(
        context,
        `newton-force-${mass}-${acceleration}`,
        `A resultant force acts on a ${mass} kg mass, producing an acceleration of ${acceleration} m/s². Find the force.`,
        force,
        [mass + acceleration, force + mass, force - acceleration, force * 2, Math.round(force / 2), acceleration],
        `F = ma = ${mass} × ${acceleration} = ${force} N.`,
        ["Force equals mass multiplied by acceleration."],
        { unit: "N", acceptedUnits: ["newtons"], digits: 0 }
      );
    }
    if (ask === "mass") {
      return numericByRequestedType(
        context,
        `newton-mass-${force}-${acceleration}`,
        `A ${force} N resultant force gives an object an acceleration of ${acceleration} m/s². Find its mass.`,
        mass,
        [force * acceleration, force - acceleration, mass + 1, Math.max(1, mass - 1), force + mass, acceleration],
        `Rearrange F = ma to m = F ÷ a = ${force} ÷ ${acceleration} = ${mass} kg.`,
        ["Mass = force ÷ acceleration."],
        { unit: "kg", digits: 0 }
      );
    }
    return numericByRequestedType(
      context,
      `newton-acceleration-${force}-${mass}`,
      `A ${force} N resultant force acts on a ${mass} kg object. Find its acceleration.`,
      acceleration,
      [force * mass, force - mass, acceleration + 1, Math.max(1, acceleration - 1), force + mass, mass],
      `Rearrange F = ma to a = F ÷ m = ${force} ÷ ${mass} = ${acceleration} m/s².`,
      ["Acceleration = force ÷ mass."],
      { unit: "m/s²", acceptedUnits: ["m/s^2"], digits: 0 }
    );
  }
  return generateConceptQuestion(context);
}

function energyQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 0) {
    const mass = randomInt(context.rng, 2, 12) * 2;
    const velocity = randomInt(context.rng, 2, 8 + context.difficulty);
    const answer = mass * velocity ** 2 / 2;
    return numericByRequestedType(
      context,
      `ke-${mass}-${velocity}`,
      `Calculate the kinetic energy of a ${mass} kg object moving at ${velocity} m/s.`,
      answer,
      [mass * velocity, mass * velocity ** 2, answer * 2, answer + mass, answer - velocity, mass + velocity],
      `KE = ½mv² = 0.5 × ${mass} × ${velocity}² = ${answer} J.`,
      ["Square the speed before multiplying by half the mass."],
      { unit: "J", acceptedUnits: ["joules"], digits: 0 }
    );
  }
  if (objective === 1) {
    const mass = randomInt(context.rng, 2, 15 + context.difficulty);
    const height = randomInt(context.rng, 2, 12 + context.difficulty);
    const answer = mass * 10 * height;
    return numericByRequestedType(
      context,
      `gpe-${mass}-${height}`,
      `Using g = 10 N/kg, calculate the gravitational potential energy of a ${mass} kg object raised ${height} m.`,
      answer,
      [mass * height, mass + 10 + height, answer / 10, answer * 2, answer + mass, answer - height],
      `GPE = mgh = ${mass} × 10 × ${height} = ${answer} J.`,
      ["Multiply mass, gravitational field strength and height."],
      { unit: "J", acceptedUnits: ["joules"], digits: 0 }
    );
  }
  if (objective === 2) {
    const total = randomInt(context.rng, 4, 20) * 50;
    const efficiency = pick(context.rng, [20, 25, 40, 50, 60, 75, 80]);
    const useful = total * efficiency / 100;
    return numericByRequestedType(
      context,
      `efficiency-${useful}-${total}`,
      `A machine receives ${total} J and usefully transfers ${useful} J. What is its efficiency?`,
      efficiency,
      [round(useful / total, 2), 100 - efficiency, round(total / useful * 100, 2), efficiency + 10, Math.max(5, efficiency - 10), efficiency * 2],
      `Efficiency = useful output ÷ total input × 100 = ${useful}/${total} × 100 = ${efficiency}%.`,
      ["Divide useful energy by total energy, then multiply by 100."],
      { unit: "%", digits: 0 }
    );
  }
  if (objective === 3) {
    const voltage = pick(context.rng, [6, 9, 12, 24, 230]);
    const current = pick(context.rng, [0.5, 1, 2, 3, 4, 5]);
    const power = voltage * current;
    return numericByRequestedType(
      context,
      `power-${voltage}-${current}`,
      `An electrical device operates at ${voltage} V with a current of ${current} A. What is its power?`,
      power,
      [voltage + current, round(voltage / current, 2), round(current / voltage, 2), power + voltage, power * 2, Math.max(1, power - current)],
      `P = V × I = ${voltage} × ${current} = ${power} W.`,
      ["Electrical power equals voltage multiplied by current."],
      { unit: "W", acceptedUnits: ["watts"], digits: 2 }
    );
  }
  return generateConceptQuestion(context);
}

function electricityQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 0) {
    const current = pick(context.rng, [0.5, 1, 2, 3, 4]);
    const resistance = pick(context.rng, [2, 4, 5, 10, 20, 50]);
    const voltage = current * resistance;
    const ask = pick(context.rng, ["voltage", "current", "resistance"] as const);
    if (ask === "voltage") {
      return numericByRequestedType(
        context,
        `ohm-v-${current}-${resistance}`,
        `A current of ${current} A flows through a ${resistance} Ω resistor. What is the voltage across it?`,
        voltage,
        [current + resistance, round(current / resistance, 3), resistance / current, voltage + current, voltage * 2, Math.max(1, voltage - resistance)],
        `V = I × R = ${current} × ${resistance} = ${voltage} V.`,
        ["Voltage equals current multiplied by resistance."],
        { unit: "V", acceptedUnits: ["volts"], digits: 2 }
      );
    }
    if (ask === "current") {
      return numericByRequestedType(
        context,
        `ohm-i-${voltage}-${resistance}`,
        `A ${voltage} V supply is connected across a ${resistance} Ω resistor. What current flows?`,
        current,
        [voltage * resistance, voltage + resistance, current + 1, Math.max(0.1, current - 0.5), current * 2, resistance],
        `I = V ÷ R = ${voltage} ÷ ${resistance} = ${current} A.`,
        ["Current equals voltage divided by resistance."],
        { unit: "A", acceptedUnits: ["amps"], tolerance: 0.001, digits: 2 }
      );
    }
    return numericByRequestedType(
      context,
      `ohm-r-${voltage}-${current}`,
      `A ${voltage} V supply drives a current of ${current} A through a resistor. Find its resistance.`,
      resistance,
      [voltage * current, voltage + current, resistance + 2, Math.max(1, resistance - 2), resistance * 2, current],
      `R = V ÷ I = ${voltage} ÷ ${current} = ${resistance} Ω.`,
      ["Resistance equals voltage divided by current."],
      { unit: "Ω", acceptedUnits: ["ohms"], digits: 2 }
    );
  }
  if (objective === 3) {
    const current = pick(context.rng, [0.5, 1, 2, 3, 5]);
    const seconds = pick(context.rng, [10, 20, 30, 60, 120]);
    const answer = current * seconds;
    return numericByRequestedType(
      context,
      `charge-${current}-${seconds}`,
      `A current of ${current} A flows for ${seconds} s. How much charge passes?`,
      answer,
      [current + seconds, round(current / seconds, 3), round(seconds / current, 2), answer * 2, answer + current, answer - seconds],
      `Q = I × t = ${current} × ${seconds} = ${answer} C.`,
      ["Charge equals current multiplied by time."],
      { unit: "C", acceptedUnits: ["coulombs"], digits: 2 }
    );
  }
  return generateConceptQuestion(context);
}

function wavesQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.objective.order !== 0) return generateConceptQuestion(context);
  const frequency = pick(context.rng, [2, 5, 10, 20, 50, 100]);
  const wavelength = pick(context.rng, [0.5, 1, 2, 3, 4, 5]);
  const speed = frequency * wavelength;
  const ask = pick(context.rng, ["speed", "frequency", "wavelength"] as const);
  if (ask === "speed") {
    return numericByRequestedType(
      context,
      `wave-speed-${frequency}-${wavelength}`,
      `A wave has frequency ${frequency} Hz and wavelength ${wavelength} m. Find its speed.`,
      speed,
      [round(frequency / wavelength, 3), round(wavelength / frequency, 3), frequency + wavelength, speed * 2, speed + frequency, Math.max(1, speed - wavelength)],
      `v = f × λ = ${frequency} × ${wavelength} = ${speed} m/s.`,
      ["Wave speed equals frequency multiplied by wavelength."],
      { unit: "m/s", digits: 2 }
    );
  }
  if (ask === "frequency") {
    return numericByRequestedType(
      context,
      `wave-frequency-${speed}-${wavelength}`,
      `A wave travels at ${speed} m/s with wavelength ${wavelength} m. Find its frequency.`,
      frequency,
      [speed * wavelength, speed + wavelength, frequency * 2, frequency + 1, Math.max(1, frequency - 1), wavelength],
      `f = v ÷ λ = ${speed} ÷ ${wavelength} = ${frequency} Hz.`,
      ["Frequency equals wave speed divided by wavelength."],
      { unit: "Hz", digits: 2 }
    );
  }
  return numericByRequestedType(
    context,
    `wave-wavelength-${speed}-${frequency}`,
    `A wave travels at ${speed} m/s with frequency ${frequency} Hz. Find its wavelength.`,
    wavelength,
    [speed * frequency, speed + frequency, wavelength * 2, wavelength + 1, Math.max(0.5, wavelength - 0.5), frequency],
    `λ = v ÷ f = ${speed} ÷ ${frequency} = ${wavelength} m.`,
    ["Wavelength equals wave speed divided by frequency."],
    { unit: "m", digits: 2 }
  );
}

function atomsQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 1 || objective === 2) {
    const protons = randomInt(context.rng, 3, 20);
    const neutrons = randomInt(context.rng, 3, 24);
    const mass = protons + neutrons;
    if (objective === 2 && context.rng() < 0.5) {
      const otherNeutrons = neutrons + pick(context.rng, [-2, -1, 1, 2]);
      return numericByRequestedType(
        context,
        `isotope-${protons}-${otherNeutrons}`,
        `An atom has ${protons} protons and ${otherNeutrons} neutrons. What is its mass number?`,
        protons + otherNeutrons,
        [Math.abs(protons - otherNeutrons), protons + otherNeutrons + 1, protons, otherNeutrons, protons + otherNeutrons + 2, protons * 2 + otherNeutrons],
        `Mass number = protons + neutrons = ${protons} + ${otherNeutrons} = ${protons + otherNeutrons}.`,
        ["Isotopes have the same protons but different neutrons."],
        { digits: 0 }
      );
    }
    return numericByRequestedType(
      context,
      `neutrons-${mass}-${protons}`,
      `An atom has mass number ${mass} and atomic number ${protons}. How many neutrons does it contain?`,
      neutrons,
      [mass + protons, mass, protons, neutrons + 1, Math.max(0, neutrons - 1), neutrons + 2],
      `Neutrons = mass number − atomic number = ${mass} − ${protons} = ${neutrons}.`,
      ["The atomic number is the number of protons; the rest of the mass number is neutrons."],
      { digits: 0 }
    );
  }
  if (objective === 3) {
    const atomicNumber = randomInt(context.rng, 3, 20);
    const arrangement = atomicNumber <= 2
      ? String(atomicNumber)
      : atomicNumber <= 10
        ? `2,${atomicNumber - 2}`
        : `2,8,${atomicNumber - 10}`;
    return multipleChoice(
      context,
      `electron-arrangement-${atomicNumber}`,
      `Which electron arrangement matches an atom with atomic number ${atomicNumber}?`,
      arrangement,
      [`2,${Math.max(1, atomicNumber - 2)}`, `8,${Math.max(1, atomicNumber - 8)}`, `${atomicNumber}`, `2,8,${atomicNumber}`, `2,${atomicNumber}`],
      `Electrons fill the first shell with up to 2, then the next with up to 8. The arrangement is ${arrangement}.`,
      ["Fill shells in the order 2, then 8, then 8."]
    );
  }
  return generateConceptQuestion(context);
}

function acidsQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 0) {
    const ph = randomInt(context.rng, 0, 14);
    const answer = ph < 7 ? "Acidic" : ph === 7 ? "Neutral" : "Alkaline";
    return multipleChoice(
      context,
      `ph-${ph}`,
      `A solution has pH ${ph}. How should it be classified?`,
      answer,
      ["Acidic", "Neutral", "Alkaline", "A metal"],
      `pH below 7 is acidic, pH 7 is neutral, and pH above 7 is alkaline. pH ${ph} is ${answer.toLowerCase()}.`,
      ["Compare the pH value with 7."]
    );
  }
  if (objective === 1) {
    const pairs = [
      { acid: "hydrochloric acid", base: "sodium hydroxide", salt: "sodium chloride" },
      { acid: "nitric acid", base: "potassium hydroxide", salt: "potassium nitrate" },
      { acid: "sulfuric acid", base: "copper oxide", salt: "copper sulfate" },
    ];
    const pair = pick(context.rng, pairs);
    return multipleChoice(
      context,
      `neutralisation-${pair.salt}`,
      `${pair.acid} reacts with ${pair.base}. Which salt is formed?`,
      pair.salt,
      pairs.filter((item) => item.salt !== pair.salt).map((item) => item.salt).concat(["sodium sulfate", "potassium chloride"]),
      `Neutralisation forms ${pair.salt} and water.`,
      ["Acid + base → salt + water."]
    );
  }
  if (objective === 3) {
    const metals = ["potassium", "sodium", "magnesium", "zinc", "iron", "copper", "silver"];
    const moreIndex = randomInt(context.rng, 0, metals.length - 3);
    const lessIndex = randomInt(context.rng, moreIndex + 1, metals.length - 1);
    const more = metals[moreIndex];
    const less = metals[lessIndex];
    return multipleChoice(
      context,
      `reactivity-${more}-${less}`,
      `${more} is added to a solution containing ${less} ions. What is expected?`,
      `${more} displaces ${less}`,
      [`${less} displaces ${more}`, "No reaction occurs", "Both metals dissolve completely", "A salt and oxygen are produced"],
      `${more} is more reactive than ${less}, so it can displace ${less} from the compound.`,
      ["A more reactive metal displaces a less reactive metal from its compound."]
    );
  }
  return generateConceptQuestion(context);
}

function organicQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 1) {
    const carbons = randomInt(context.rng, 1, 8 + context.difficulty);
    const hydrogens = 2 * carbons + 2;
    return numericByRequestedType(
      context,
      `alkane-${carbons}`,
      `An alkane contains ${carbons} carbon atom${carbons === 1 ? "" : "s"}. How many hydrogen atoms does one molecule contain?`,
      hydrogens,
      [2 * carbons, 2 * carbons + 1, 2 * carbons + 4, carbons + 2, hydrogens + 2, Math.max(2, hydrogens - 2)],
      `Alkanes follow CₙH₂ₙ₊₂. With n = ${carbons}, H = 2 × ${carbons} + 2 = ${hydrogens}.`,
      ["Use the alkane formula CₙH₂ₙ₊₂."],
      { digits: 0 }
    );
  }
  if (objective === 2) {
    return multipleChoice(
      context,
      "complete-combustion",
      "Which products are formed by the complete combustion of a hydrocarbon in oxygen?",
      "Carbon dioxide and water",
      ["Carbon monoxide and water", "Carbon and hydrogen", "Oxygen and glucose", "Carbon dioxide only"],
      "Complete combustion produces carbon dioxide and water.",
      ["Complete combustion has enough oxygen to fully oxidise the carbon and hydrogen."]
    );
  }
  return generateConceptQuestion(context);
}

function methodQuestion(context: GenerationContext): AssessmentQuestion {
  const objective = context.objective.order;
  if (objective === 0) {
    const experiments = [
      { changed: "amount of fertiliser", measured: "plant height", controlled: "type of plant" },
      { changed: "temperature", measured: "time to dissolve", controlled: "volume of water" },
      { changed: "mass of a toy car", measured: "distance travelled", controlled: "ramp angle" },
      { changed: "light intensity", measured: "number of bubbles", controlled: "type of pondweed" },
    ];
    const experiment = pick(context.rng, experiments);
    const askIndependent = context.rng() < 0.5;
    return multipleChoice(
      context,
      `variables-${askIndependent ? "independent" : "dependent"}-${experiment.changed}`,
      `An experiment changes ${experiment.changed}, measures ${experiment.measured}, and keeps ${experiment.controlled} constant. Which is the ${askIndependent ? "independent" : "dependent"} variable?`,
      askIndependent ? experiment.changed : experiment.measured,
      [experiment.changed, experiment.measured, experiment.controlled, "the final conclusion"],
      `The independent variable is changed (${experiment.changed}); the dependent variable is measured (${experiment.measured}).`,
      ["Independent = changed; dependent = measured."]
    );
  }
  if (objective === 1) {
    const testable = context.rng() < 0.5;
    const statement = testable
      ? "If a plant receives more light, then its growth will increase because light drives photosynthesis."
      : "This plant is the best plant in the world.";
    return trueFalseQuestion(
      context,
      `hypothesis-${testable}`,
      `True or false: this is a testable hypothesis: “${statement}”`,
      testable,
      testable
        ? "It makes a measurable prediction and gives a reason that can be investigated."
        : "It is an opinion rather than a measurable prediction that can be tested.",
      ["A testable hypothesis is a measurable prediction, not an opinion."]
    );
  }
  if (objective === 3) {
    const scenarios = [
      { purpose: "compare plant growth across four different fertilisers", correct: "Bar chart", candidates: ["Line graph", "Pie chart", "Scatter diagram"] },
      { purpose: "show temperature change over 24 hours", correct: "Line graph", candidates: ["Bar chart", "Pie chart", "Pictogram"] },
      { purpose: "show percentages of a total budget", correct: "Pie chart", candidates: ["Line graph", "Bar chart", "Trace table"] },
    ];
    const scenario = pick(context.rng, scenarios);
    return multipleChoice(
      context,
      `graph-${scenario.correct}`,
      `Which display is most suitable to ${scenario.purpose}?`,
      scenario.correct,
      scenario.candidates,
      `${scenario.correct} is the most suitable display for this purpose.`,
      ["Line graphs show change over time; bar charts compare categories; pie charts show parts of a whole."]
    );
  }
  return generateConceptQuestion(context);
}

export function generateScienceQuestion(context: GenerationContext): AssessmentQuestion | null {
  if (context.topic.id === "p-motion") return motionQuestion(context);
  if (context.topic.id === "p-energy") return energyQuestion(context);
  if (context.topic.id === "p-electricity") return electricityQuestion(context);
  if (context.topic.id === "p-waves") return wavesQuestion(context);
  if (context.topic.id === "c-atoms") return atomsQuestion(context);
  if (context.topic.id === "c-acids") return acidsQuestion(context);
  if (context.topic.id === "c-organic") return organicQuestion(context);
  if (context.topic.id === "gs-method") return methodQuestion(context);
  if (context.topic.id === "gs-physical") {
    if (context.objective.order === 0) {
      const synthetic = { ...context, objective: { ...context.objective, order: 3 } };
      return motionQuestion(synthetic);
    }
    if (context.objective.order === 1) {
      const synthetic = { ...context, objective: { ...context.objective, order: context.rng() < 0.5 ? 0 : 1 } };
      return energyQuestion(synthetic);
    }
    return generateConceptQuestion(context);
  }
  return null;
}
