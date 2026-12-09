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
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("p-motion.speed-distance-time")) {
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
  if (is("p-motion.acceleration")) {
    const initial = randomInt(context.rng, 0, 12);
    const change = randomInt(context.rng, 2, 16);
    const decelerating = context.rng() < 0.25 && initial > change;
    const final = decelerating ? initial - change : initial + change;
    const time = randomInt(context.rng, 2, 10);
    const answer = round((final - initial) / time, 2);
    return numericByRequestedType(
      context,
      `acceleration-${initial}-${final}-${time}`,
      `A vehicle changes velocity from ${initial} m/s to ${final} m/s in ${time} s. What is its acceleration?`,
      answer,
      [round((initial - final) / time, 2), round(final / time, 2), round(initial / time, 2), round(answer + 1, 2), round(answer - 1, 2), round(answer + 2, 2), final - initial],
      `Acceleration = (final velocity − initial velocity) ÷ time = (${final} − ${initial}) ÷ ${time} = ${answer} m/s².`,
      ["Subtract the initial velocity from the final velocity, then divide by time."],
      { unit: "m/s²", acceptedUnits: ["m/s^2"], tolerance: 0.01, digits: 2 }
    );
  }
  if (is("p-motion.resultant-force")) {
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
  if (is("p-motion.newtons-second-law")) {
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
  if (is("p-motion.motion-graphs")) return motionGraphQuestion(context);
  throw new Error(`No motion generator registered for ${context.skill.id}`);
}

function motionGraphQuestion(context: GenerationContext): AssessmentQuestion {
  const graph = pick(context.rng, ["distance-time", "velocity-time"] as const);
  const quantity = graph === "distance-time" ? "speed" : "acceleration";
  return multipleChoice(
    context,
    `motion-graph-${graph}`,
    `On a ${graph} graph, what does the gradient represent?`,
    quantity,
    graph === "distance-time" ? ["acceleration", "distance", "mass"] : ["speed", "force", "time"],
    graph === "distance-time"
      ? "Distance-time gradient is change in distance over time: speed."
      : "Velocity-time gradient is change in velocity over time: acceleration.",
    ["Gradient means change on the vertical axis divided by change on the horizontal axis."]
  );
}

function energyQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("p-energy.kinetic-energy")) {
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
  if (is("p-energy.gravitational-potential")) {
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
  if (is("p-energy.efficiency")) {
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
  if (is("p-energy.electrical-power")) {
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
  if (is("p-energy.energy-conservation")) {
    const total = randomInt(context.rng, 20, 90) * 10;
    const useful = randomInt(context.rng, 5, total / 10 - 1) * 10;
    const dissipated = total - useful;
    return numericByRequestedType(
      context,
      `energy-conservation-${total}-${useful}`,
      `A system receives ${total} J. It usefully transfers ${useful} J and dissipates the rest. How much energy is dissipated?`,
      dissipated,
      [total + useful, total, useful, total - useful + 10, Math.max(0, total - useful - 10), useful * 2],
      `Energy is conserved: dissipated energy = ${total} − ${useful} = ${dissipated} J.`,
      ["Total input energy equals useful energy plus dissipated energy."],
      { unit: "J", acceptedUnits: ["joules"], digits: 0 }
    );
  }
  throw new Error(`No energy generator registered for ${context.skill.id}`);
}

function electricityQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("p-electricity.ohms-law")) {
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
  if (is("p-electricity.electric-charge")) {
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
  if (is("p-electricity.series-circuits", "p-electricity.parallel-circuits")) {
    const series = is("p-electricity.series-circuits");
    return multipleChoice(
      context,
      `${series ? "series" : "parallel"}-rule`,
      series
        ? "Two lamps are connected in series. Which statement is correct?"
        : "Two lamps are connected in parallel across the same supply. Which statement is correct?",
      series ? "The same current passes through each lamp" : "Each branch has the full supply voltage",
      series
        ? ["Each lamp receives the full supply voltage", "Current is used up by the first lamp", "The current is different at every point"]
        : ["The current is identical in every branch", "Adding a branch must increase total resistance", "One broken branch always breaks every other branch"],
      series
        ? "A series circuit has one loop, so current is the same at every point."
        : "Parallel branches each connect across the same supply, so each has the supply voltage.",
      [series ? "A single loop means one current path." : "Each branch forms its own path across the supply."]
    );
  }
  if (is("p-electricity.circuit-investigation")) {
    return multipleChoice(
      context,
      "circuit-investigation",
      "A learner tests how resistance affects current. Which design gives a valid comparison?",
      "Change only resistance while keeping the supply and circuit arrangement constant",
      ["Change resistance and voltage together", "Change the number of meters and the supply together", "Use a different circuit for every reading without recording it", "Change the wire material and the temperature at the same time"],
      "A fair investigation changes only the independent variable while controlling the others.",
      ["Change one variable at a time."]
    );
  }
  throw new Error(`No electricity generator registered for ${context.skill.id}`);
}

function wavesQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (!is("p-waves.wave-equation")) return waveConceptQuestion(context);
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
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("c-atoms.atomic-structure")) return atomicStructureQuestion(context);
  if (is("c-atoms.mass-and-isotopes")) {
    const protons = randomInt(context.rng, 3, 20);
    const neutrons = randomInt(context.rng, 3, 24);
    const mass = protons + neutrons;
    if (context.rng() < 0.5) {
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
  if (is("c-atoms.electron-arrangement")) {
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
  if (is("c-atoms.periodic-trends", "c-atoms.atomic-radius")) return atomConceptQuestion(context);
  throw new Error(`No atoms generator registered for ${context.skill.id}`);
}

function atomicStructureQuestion(context: GenerationContext): AssessmentQuestion {
  const protons = randomInt(context.rng, 3, 18);
  const neutrons = randomInt(context.rng, 3, 22);
  const electrons = protons;
  const ask = pick(context.rng, ["protons", "neutrons", "electrons"] as const);
  const answer = ask === "protons" ? protons : ask === "neutrons" ? neutrons : electrons;
  return numericByRequestedType(
    context,
    `atomic-structure-${protons}-${neutrons}-${ask}`,
    `A neutral atom has ${protons} protons and ${neutrons} neutrons. How many ${ask} does it contain?`,
    answer,
    ask === "electrons" ? [protons + 1, protons - 1, neutrons, protons + neutrons, answer + 2, Math.max(0, answer - 2)] : [protons + neutrons, protons, neutrons, answer + 1, Math.max(0, answer - 1), answer + 2],
    ask === "electrons"
      ? `A neutral atom has one electron for each proton, so it has ${electrons} electrons.`
      : `The atom has ${answer} ${ask}.`,
    ["Protons set the atomic number; a neutral atom has equal protons and electrons."],
    { digits: 0 }
  );
}

function atomConceptQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.skill.id === "c-atoms.atomic-radius") {
    return multipleChoice(
      context,
      "atomic-radius",
      "Why does atomic radius generally increase down a group?",
      "Atoms have more occupied electron shells",
      ["Protons disappear", "The nucleus loses all attraction", "There are fewer electron shells", "Every atom becomes an ion"],
      "Additional shells place outer electrons farther from the nucleus, increasing radius down a group.",
      ["Count electron shells before comparing radius."]
    );
  }
  return multipleChoice(
    context,
    "periodic-trends",
    "Elements in the same group of the periodic table usually have similar chemical properties because they have:",
    "The same number of outer-shell electrons",
    ["The same number of neutrons", "Identical mass numbers", "No electron shells", "The same atomic radius in every period"],
    "Outer-shell electrons strongly influence chemical reactions, so a shared outer-electron count gives similar properties.",
    ["Look at the outer shell, not just the mass number."]
  );
}

function acidsQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("c-acids.ph-scale")) {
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
  if (is("c-acids.neutralisation")) {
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
  if (is("c-acids.reactivity-series")) {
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
  if (is("c-acids.acid-reactions", "c-acids.salt-preparation")) return acidScenarioQuestion(context);
  throw new Error(`No acids generator registered for ${context.skill.id}`);
}

function acidScenarioQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.skill.id === "c-acids.acid-reactions") {
    return multipleChoice(
      context,
      "acid-carbonate",
      "What are the products when an acid reacts with a carbonate?",
      "A salt, water and carbon dioxide",
      ["A salt and hydrogen only", "A base and oxygen", "An ester and water", "A metal and carbon dioxide"],
      "Acid + carbonate → salt + water + carbon dioxide.",
      ["Carbonates release carbon dioxide with acid; metals release hydrogen."]
    );
  }
  return multipleChoice(
    context,
    "salt-preparation",
    "Which method produces a pure, dry soluble salt from an acid and an insoluble metal oxide?",
    "Add excess oxide, filter off the remainder, then evaporate and crystallise the filtrate",
    ["Add excess acid, then leave the unreacted acid in the salt", "Filter before any reaction occurs", "Heat the mixture until every product becomes a gas", "Add a random indicator and keep the coloured solution"],
    "Excess insoluble oxide ensures the acid is consumed; filtration removes the excess before crystallisation.",
    ["Remove the unreacted solid before crystallising the salt."]
  );
}

function organicQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("c-organic.alkanes")) {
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
  if (is("c-organic.combustion")) {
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
  if (is("c-organic.homologous-series", "c-organic.alkenes", "c-organic.polymers")) return organicScenarioQuestion(context);
  throw new Error(`No organic generator registered for ${context.skill.id}`);
}

function organicScenarioQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string }> = {
    "c-organic.homologous-series": {
      prompt: "Which feature defines a homologous series?",
      correct: "Successive members differ by CH₂ and share the same general formula and similar properties",
      distractors: ["Every member has the same molecular formula", "Members differ only by the number of neutrons", "All members must be gases at room temperature"],
      why: "A homologous series has related structures, a general formula and a CH₂ difference between neighbours.",
    },
    "c-organic.alkenes": {
      prompt: "Which observation distinguishes an alkene from an alkane using bromine water?",
      correct: "The alkene decolourises bromine water through an addition reaction",
      distractors: ["The alkane immediately turns bromine water colourless in the dark", "Both always produce a white precipitate", "The alkene releases only carbon dioxide"],
      why: "Alkenes are unsaturated; bromine adds across the carbon-carbon double bond and decolourises the solution.",
    },
    "c-organic.polymers": {
      prompt: "What happens during addition polymerisation of ethene?",
      correct: "Many ethene monomers join as the double bonds open to form a long chain",
      distractors: ["Ethene splits into separate carbon atoms", "Water is always produced for each new link", "The monomer becomes an ionic salt"],
      why: "Addition polymerisation joins unsaturated monomers without a small-molecule by-product.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No organic scenario for ${context.skill.id}`);
  return multipleChoice(context, `organic-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, ["Use the bonding and reaction evidence in the question."]);
}

function methodQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("gs-method.variables")) {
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
  if (is("gs-method.testable-hypotheses")) {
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
  if (is("gs-method.graph-selection")) {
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
  if (is("gs-method.control-groups", "gs-method.reliability")) return methodScenarioQuestion(context);
  throw new Error(`No method generator registered for ${context.skill.id}`);
}

function methodScenarioQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.skill.id === "gs-method.control-groups") {
    return multipleChoice(
      context,
      "control-group",
      "Why is a control group useful in an experiment?",
      "It provides a comparison when the treatment is withheld under otherwise matching conditions",
      ["It guarantees the hypothesis is true", "It removes the need to measure anything", "It lets several variables change at once", "It replaces every repeat"],
      "A control isolates the effect of the treatment by providing a comparable baseline.",
      ["Keep conditions the same except for the treatment."]
    );
  }
  return multipleChoice(
    context,
    "reliability-anomalies",
    "One of five repeated measurements is very different from the others. What should the learner do first?",
    "Check for an error and repeat or report the anomaly before calculating a final average",
    ["Delete it without checking", "Average it away immediately", "Change the recorded value to fit the pattern", "Discard every other result"],
    "Anomalies need inspection, not silent deletion. Repeats and transparent reporting improve reliability.",
    ["Investigate unusual values before deciding how to treat them."]
  );
}

function waveConceptQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("p-waves.wave-properties")) {
    const frequency = pick(context.rng, [2, 4, 5, 10, 20, 50]);
    const period = round(1 / frequency, 3);
    return numericByRequestedType(
      context,
      `period-${frequency}`,
      `A wave has a frequency of ${frequency} Hz. What is its period?`,
      period,
      [frequency, round(1 / (frequency + 1), 3), round(period * 2, 3), round(period / 2, 3), frequency * 2, 1],
      `Period and frequency are reciprocals: T = 1/f = 1/${frequency} ≈ ${period} s.`,
      ["Period is the time for one complete wave."],
      { unit: "s", acceptedUnits: ["seconds"], tolerance: 0.001, digits: 3 }
    );
  }
  if (is("p-waves.reflection-refraction")) {
    return multipleChoice(
      context,
      "refraction",
      "What causes a wave to change direction when it enters a different medium at an angle?",
      "Its speed changes while the wavefront crosses the boundary",
      ["Its frequency must become zero", "It always becomes a longitudinal wave", "The boundary removes every wavefront"],
      "Refraction occurs because propagation speed changes at the boundary, bending the wavefront unless incidence is normal.",
      ["Wave speed and direction can change at a boundary; frequency stays set by the source."]
    );
  }
  if (is("p-waves.em-spectrum")) {
    return multipleChoice(
      context,
      "em-order",
      "Which sequence correctly orders electromagnetic waves from longest to shortest wavelength?",
      "Radio → infrared → visible light → ultraviolet → X-rays",
      ["X-rays → ultraviolet → visible light → infrared → radio", "Visible light → radio → infrared → X-rays → ultraviolet", "Infrared → radio → ultraviolet → visible light → X-rays"],
      "Radio waves have the longest wavelength in this list; X-rays have the shortest.",
      ["All electromagnetic waves travel at the same speed in a vacuum; wavelength and frequency differ inversely."]
    );
  }
  if (is("p-waves.sound-waves")) {
    return trueFalseQuestion(
      context,
      "sound-vacuum",
      "True or false: sound can travel through a vacuum because it is an electromagnetic wave.",
      false,
      "Sound is a longitudinal mechanical wave and needs a medium; electromagnetic waves do not.",
      ["Sound transfers vibrations between particles."]
    );
  }
  throw new Error(`No waves generator registered for ${context.skill.id}`);
}

function bondingQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string; hint: string }> = {
    "c-bonding.ionic-bonding": {
      prompt: "How does an ionic bond form between a metal and a non-metal?",
      correct: "Electrons transfer, and oppositely charged ions attract",
      distractors: ["Atoms share every electron equally", "Neutrons move between the nuclei", "The nuclei merge into one atom"],
      why: "Electron transfer creates cations and anions; electrostatic attraction holds them together.",
      hint: "Metal atoms commonly lose electrons while non-metal atoms gain them.",
    },
    "c-bonding.covalent-bonding": {
      prompt: "What holds the atoms together in a covalent molecule?",
      correct: "A shared pair of electrons between adjacent nuclei",
      distractors: ["Attraction between separate positive and negative ions", "Free electrons moving through a metal lattice", "Neutrons shared between two nuclei"],
      why: "A covalent bond is the electrostatic attraction between bonding nuclei and a shared electron pair.",
      hint: "Covalent bonding means sharing electrons.",
    },
    "c-bonding.metallic-bonding": {
      prompt: "Why can metals conduct electricity?",
      correct: "Delocalised electrons can move through the positive-ion lattice",
      distractors: ["Their nuclei are free to move through the wire", "Every atom becomes a separate neutral gas", "Only neutrons carry charge"],
      why: "Mobile delocalised electrons carry charge through metallic structures.",
      hint: "Look for mobile charged particles, not moving nuclei.",
    },
    "c-bonding.structure-properties": {
      prompt: "A solid conducts only when molten and has a high melting point. Which structure is most likely?",
      correct: "A giant ionic lattice",
      distractors: ["A simple molecular covalent substance", "A metal with no mobile electrons", "A gas of separate atoms"],
      why: "Ionic compounds conduct when ions are mobile in the molten state and have strong electrostatic lattice forces.",
      hint: "Conduction when molten suggests mobile ions.",
    },
    "c-bonding.giant-covalent": {
      prompt: "Why does graphite conduct electricity while diamond does not?",
      correct: "Graphite has delocalised electrons between its layers",
      distractors: ["Diamond has no covalent bonds", "Graphite contains free-moving ions", "Diamond is made only of separate molecules"],
      why: "Each graphite carbon uses three electrons in bonding, leaving one delocalised electron per carbon.",
      hint: "Compare the availability of mobile electrons in the two structures.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No bonding generator registered for ${context.skill.id}`);
  return multipleChoice(context, `bonding-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, [scenario.hint]);
}

function lifeQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string }> = {
    "gs-life.cell-structure": {
      prompt: "Which structure controls the movement of substances into and out of a cell?",
      correct: "Cell membrane",
      distractors: ["Cell wall only", "Nucleus only", "Cytoplasm only"],
      why: "The cell membrane is selectively permeable and regulates exchange across the cell boundary.",
    },
    "gs-life.dna-traits": {
      prompt: "How does DNA contribute to inherited traits?",
      correct: "Its base sequence carries instructions used to make proteins",
      distractors: ["It changes whenever a learned skill is acquired", "It is found only in reproductive cells", "It directly becomes every organ without proteins"],
      why: "DNA stores heritable genetic instructions; gene expression produces functional products such as proteins.",
    },
    "gs-life.ecosystems": {
      prompt: "Why does energy transfer through an ecosystem instead of cycling indefinitely?",
      correct: "Energy is dissipated to the surroundings at each transfer",
      distractors: ["Matter disappears at every consumer", "Plants recycle all heat back into sunlight", "Consumers create energy from nothing"],
      why: "Energy is conserved overall but becomes less available for transfer through the food chain as it dissipates.",
    },
    "gs-life.natural-selection": {
      prompt: "Which situation best supports natural selection?",
      correct: "Individuals with a heritable advantage leave more surviving offspring",
      distractors: ["An individual changes its genes because it needs to", "Every offspring is identical", "A learned behaviour is automatically inherited"],
      why: "Selection acts on heritable variation and changes its frequency over generations.",
    },
    "gs-life.body-systems": {
      prompt: "How do body systems work together during exercise?",
      correct: "The respiratory and circulatory systems increase oxygen delivery to working muscles",
      distractors: ["The digestive system pumps blood", "The nervous system replaces the need for oxygen", "The skeletal system produces blood cells for every response"],
      why: "Body systems interact; breathing and circulation work together to meet changing cellular demands.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No life generator registered for ${context.skill.id}`);
  return multipleChoice(context, `life-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, ["Link the structure or process to its function and evidence."]);
}

function earthQuestion(context: GenerationContext): AssessmentQuestion {
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string }> = {
    "gs-earth.earth-structure": {
      prompt: "Which evidence best supports the idea that Earth has a layered internal structure?",
      correct: "Seismic waves change speed and direction at different depths",
      distractors: ["The sky appears blue", "All rocks at the surface are identical", "The Moon has phases"],
      why: "Seismic observations reveal boundaries and changes in physical properties within Earth.",
    },
    "gs-earth.plate-tectonics": {
      prompt: "Why do many earthquakes and volcanoes occur near tectonic plate boundaries?",
      correct: "Plate interactions concentrate stress and allow magma or fault movement",
      distractors: ["Plates stop moving at boundaries", "Ocean water turns into rock at every boundary", "The core becomes a uniform solid at boundaries"],
      why: "Convergent, divergent and transform boundaries concentrate deformation, seismic activity and often volcanism.",
    },
    "gs-earth.rock-cycle": {
      prompt: "Which process can change an existing rock into a new rock without fully melting it?",
      correct: "Metamorphism through heat and pressure",
      distractors: ["Evaporation", "Condensation", "Photosynthesis"],
      why: "Heat and pressure can alter mineral structure while the rock remains solid, producing metamorphic rock.",
    },
    "gs-earth.weather-climate": {
      prompt: "Which statement correctly distinguishes weather from climate?",
      correct: "Weather is short-term atmospheric conditions; climate is a long-term pattern",
      distractors: ["Weather describes only decades; climate describes one afternoon", "They are different words for the same single measurement", "Climate changes only when the seasons stop"],
      why: "Climate summarises conditions over long periods, while weather describes conditions at a particular time.",
    },
    "gs-earth.space-systems": {
      prompt: "What is the main cause of Earth's seasons?",
      correct: "The tilt of Earth's axis changes the distribution of sunlight through the year",
      distractors: ["Earth is always closest to the Sun in summer", "The Moon blocks sunlight for six months", "The Sun stops producing energy in winter"],
      why: "Axial tilt changes solar angle and day length, producing seasonal differences as Earth orbits the Sun.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No Earth generator registered for ${context.skill.id}`);
  return multipleChoice(context, `earth-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, ["Use physical evidence and the scale of the process."]);
}

function gedPhysicalQuestion(context: GenerationContext): AssessmentQuestion {
  const is = (...ids: string[]) => ids.includes(context.skill.id);
  if (is("gs-physical.motion-forces")) {
    const distance = randomInt(context.rng, 20, 100) * 5;
    const time = randomInt(context.rng, 2, 20);
    const speed = round(distance / time, 2);
    return numericByRequestedType(
      context,
      `ged-speed-${distance}-${time}`,
      `A cyclist covers ${distance} m in ${time} s. What is the average speed?`,
      speed,
      [distance * time, distance - time, round(speed + 1, 2), round(Math.max(0.5, speed - 1), 2), time, speed * 2],
      `Average speed = distance ÷ time = ${distance} ÷ ${time} = ${speed} m/s.`,
      ["Divide total distance by elapsed time."],
      { unit: "m/s", digits: 2 }
    );
  }
  if (is("gs-physical.energy-work")) {
    const mass = randomInt(context.rng, 2, 20);
    const height = randomInt(context.rng, 2, 15);
    const energy = mass * 10 * height;
    return numericByRequestedType(
      context,
      `ged-gpe-${mass}-${height}`,
      `Using a gravitational field strength of 10 N/kg, how much potential energy does a ${mass} kg object gain when raised ${height} m?`,
      energy,
      [mass * height, mass + height + 10, energy / 10, energy * 2, energy + mass, energy - height],
      `Gravitational potential energy = mgh = ${mass} × 10 × ${height} = ${energy} J.`,
      ["Multiply mass, field strength and height."],
      { unit: "J", acceptedUnits: ["joules"], digits: 0 }
    );
  }
  const scenarios: Record<string, { prompt: string; correct: string; distractors: string[]; why: string }> = {
    "gs-physical.matter-states": {
      prompt: "Why does a gas fill its container while a solid keeps its shape?",
      correct: "Gas particles are far apart and move freely; solid particles mainly vibrate in fixed positions",
      distractors: ["Gas particles stop moving", "Solid particles have no forces between them", "Gas particles are much larger than solid particles"],
      why: "Particle spacing, movement and attraction explain the macroscopic properties of states.",
    },
    "gs-physical.chemical-change": {
      prompt: "Which observation is the strongest evidence that a chemical change has occurred?",
      correct: "A new gas forms and the original substance cannot be recovered by a simple physical process",
      distractors: ["Water changes from liquid to solid and can be melted again", "A metal rod becomes warmer", "Salt dissolves and can be recovered by evaporation"],
      why: "Chemical change forms new substances, often with evidence such as gas production or a lasting colour change.",
    },
    "gs-physical.energy-transfer": {
      prompt: "Which process transfers thermal energy through empty space from the Sun to Earth?",
      correct: "Radiation",
      distractors: ["Conduction", "Convection", "Evaporation only"],
      why: "Thermal radiation can travel through a vacuum; conduction and convection need matter.",
    },
  };
  const scenario = scenarios[context.skill.id];
  if (!scenario) throw new Error(`No GED physical generator registered for ${context.skill.id}`);
  return multipleChoice(context, `ged-physical-${context.skill.slug}`, scenario.prompt, scenario.correct, scenario.distractors, scenario.why, ["Use the particle model or energy-transfer mechanism."]);
}

const SCIENCE_REGISTRATIONS: [string, (context: GenerationContext) => AssessmentQuestion][] = [
  ["p-motion.", motionQuestion],
  ["p-energy.", energyQuestion],
  ["p-electricity.", electricityQuestion],
  ["p-waves.", wavesQuestion],
  ["c-atoms.", atomsQuestion],
  ["c-bonding.", bondingQuestion],
  ["c-acids.", acidsQuestion],
  ["c-organic.", organicQuestion],
  ["gs-life.", lifeQuestion],
  ["gs-physical.", gedPhysicalQuestion],
  ["gs-earth.", earthQuestion],
  ["gs-method.", methodQuestion],
];

const SCIENCE_SKILL_PREFIXES = SCIENCE_REGISTRATIONS.map(([prefix]) => prefix);

export function canGenerateScienceSkill(skillId: string): boolean {
  return SCIENCE_SKILL_PREFIXES.some((prefix) => skillId.startsWith(prefix));
}

/** Stable-skill registration for science generators; topics are not dispatch keys. */
export function generateScienceQuestion(context: GenerationContext): AssessmentQuestion | null {
  const registration = SCIENCE_REGISTRATIONS.find(([prefix]) => context.skill.id.startsWith(prefix));
  return registration ? registration[1](context) : null;
}
