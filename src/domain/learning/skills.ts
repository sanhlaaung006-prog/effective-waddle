import { ALL_TOPICS, type ExamBoard } from "../../data/curriculum";

/**
 * Stable, authored learning contracts.
 *
 * A skill is not derived from a lesson paragraph or a key-point array. It is a
 * versioned statement of observable performance with prerequisites, task
 * blueprints and explicit assessment semantics. Lesson prose is a resource
 * attached to a topic; it is not the learner model.
 */

export const SKILL_GRAPH_SCHEMA_VERSION = 1 as const;

export type SkillEvidenceLevel = "not-started" | "emerging" | "developing" | "secure" | "robust";
export type TaskKind = "retrieval" | "procedural" | "application" | "discrimination";
export type AssessmentFormat =
  | "multiple-choice"
  | "multiple-select"
  | "true-false"
  | "numeric"
  | "short-text"
  | "matching"
  | "ordering";

export interface Misconception {
  id: string;
  label: string;
  remediation: string;
}

export interface TaskBlueprint {
  id: string;
  kind: TaskKind;
  formats: AssessmentFormat[];
  minDifficulty: 1 | 2 | 3 | 4 | 5;
  maxDifficulty: 1 | 2 | 3 | 4 | 5;
  independentlyScorable: boolean;
  /** Authored expectation used by generation and review tooling. */
  evidenceRequirement: string;
}

export interface MasteryRequirements {
  minimumIndependentSuccesses: number;
  minimumDistinctItems: number;
  minimumDelayedRecalls: number;
  minimumDifficulty: 1 | 2 | 3 | 4 | 5;
  targetSuccessProbability: number;
  retentionTarget: number;
}

export interface ContentProvenance {
  packageId: string;
  packageVersion: 1;
  origin: "original-authored";
  syllabusVerification: "pending" | "verified";
  sourceReferenceIds: string[];
  authoringNote: string;
}

export interface SkillDefinition {
  id: string;
  slug: string;
  version: 1;
  qualification: ExamBoard;
  subjectId: string;
  topicId: string;
  title: string;
  /** Observable performance expected at the end of instruction. */
  performance: string;
  /** A short instructional focus; long-form lesson resources remain on the topic. */
  teachingFocus: string;
  /** Stable skill IDs, including cross-topic prerequisites. */
  prerequisites: string[];
  misconceptions: Misconception[];
  blueprints: TaskBlueprint[];
  mastery: MasteryRequirements;
  provenance: ContentProvenance;
}

type SkillSeed = readonly [
  topicId: string,
  slug: string,
  title: string,
  performance: string,
  prerequisites?: string,
  misconception?: string,
];

/**
 * Authored skill inventory. IDs are topic-qualified slugs and must remain
 * stable. Do not derive these from `topic.keyPoints` or reorder IDs.
 */
const SKILL_SEEDS: SkillSeed[] = [
  // IGCSE Mathematics
  ["m-numbers", "order-of-operations", "Order of operations", "Evaluate numerical expressions using brackets, powers and the correct operation order.", "", "Processing strictly left to right instead of by operation precedence."],
  ["m-numbers", "percentage-change", "Percentage change", "Calculate percentage increase or decrease by dividing the change by the original value.", "m-numbers.order-of-operations", "Dividing by the new value rather than the original value."],
  ["m-numbers", "fraction-decimal-conversion", "Fraction and decimal conversion", "Convert between fractions and decimals by dividing the numerator by the denominator.", "m-numbers.order-of-operations", "Treating the numerator and denominator as separate whole numbers."],
  ["m-numbers", "ratio-sharing", "Sharing in a ratio", "Share a quantity in a given ratio by calculating the value of one part first.", "m-numbers.fraction-decimal-conversion", "Dividing by one ratio term instead of the total number of parts."],
  ["m-numbers", "standard-form", "Standard form", "Interpret powers of ten in numbers written in standard form.", "m-numbers.order-of-operations", "Reading the exponent as the significant digits rather than the power of ten."],

  ["m-algebra", "like-terms", "Like terms", "Simplify algebraic expressions by combining only terms with the same variable and power.", "m-numbers.order-of-operations", "Combining unlike terms or multiplying variables while adding."],
  ["m-algebra", "expanding-brackets", "Expanding brackets", "Expand a single bracket by multiplying every term inside it.", "m-algebra.like-terms", "Multiplying only the first term inside the bracket."],
  ["m-algebra", "linear-equations", "Linear equations", "Solve linear equations using inverse operations on both sides.", "m-algebra.like-terms", "Applying an operation to only one side of the equation."],
  ["m-algebra", "laws-of-indices", "Laws of indices", "Simplify products, quotients and powers using the laws of indices.", "m-algebra.like-terms", "Multiplying indices when powers with the same base are multiplied."],
  ["m-algebra", "double-brackets", "Expanding double brackets", "Expand two binomial brackets and collect the resulting terms.", "m-algebra.expanding-brackets", "Adding corresponding terms instead of multiplying every pair."],

  ["m-geometry", "polygon-angles", "Polygon angles", "Calculate interior-angle sums and individual angles in regular polygons.", "m-algebra.linear-equations", "Using the number of sides rather than the number of sides minus two."],
  ["m-geometry", "pythagoras", "Pythagoras' theorem", "Use Pythagoras' theorem to find an unknown side in a right-angled triangle.", "m-algebra.linear-equations", "Treating the longest side as a leg or failing to take the square root."],
  ["m-geometry", "circle-measure", "Circle measure", "Calculate circle circumference and area using radius or diameter correctly.", "m-numbers.order-of-operations", "Using radius where diameter is needed, or confusing area and circumference."],
  ["m-geometry", "similar-shapes", "Similar shapes", "Apply length, area and volume scale factors to similar shapes.", "m-numbers.ratio-sharing", "Applying the length scale factor directly to area or volume."],
  ["m-geometry", "triangle-angles", "Triangle angles", "Use angle facts to find unknown angles in triangles and on straight lines.", "m-geometry.polygon-angles", "Assuming all triangles have the same angle properties without evidence."],

  ["m-trig", "trigonometric-ratios", "Trigonometric ratios", "Define sine, cosine and tangent from sides relative to a chosen angle.", "m-geometry.pythagoras", "Mixing up opposite, adjacent and hypotenuse for the chosen angle."],
  ["m-trig", "side-selection", "Selecting a trigonometric ratio", "Select the ratio containing the known and required sides of a right triangle.", "m-trig.trigonometric-ratios", "Choosing a ratio before labelling sides relative to the angle."],
  ["m-trig", "finding-sides", "Finding sides with trigonometry", "Use a trigonometric ratio and rearrangement to find an unknown side.", "m-trig.trigonometric-ratios", "Multiplying by the ratio when division is required."],
  ["m-trig", "finding-angles", "Finding angles with inverse trigonometry", "Use inverse trigonometric functions to find an unknown angle.", "m-trig.finding-sides", "Using a trigonometric function rather than its inverse to recover an angle."],
  ["m-trig", "calculator-mode", "Calculator angle mode", "Check and use degree mode consistently when calculating trigonometric values.", "m-trig.trigonometric-ratios", "Calculating in radians while interpreting the answer in degrees."],

  ["m-stats", "averages", "Averages", "Calculate and interpret mean and median from a data set.", "m-numbers.order-of-operations", "Reading the middle position before ordering the data."],
  ["m-stats", "range", "Range", "Calculate range as a simple measure of spread.", "m-stats.averages", "Subtracting in the wrong order or using the number of values."],
  ["m-stats", "single-event-probability", "Single-event probability", "Calculate probability as favourable outcomes divided by total equally likely outcomes.", "m-numbers.fraction-decimal-conversion", "Using favourable over unfavourable outcomes instead of total outcomes."],
  ["m-stats", "complementary-events", "Complementary events", "Use the fact that probabilities of complementary events sum to one.", "m-stats.single-event-probability", "Forgetting that the event and its complement together contain every outcome."],
  ["m-stats", "independent-events", "Independent events", "Multiply probabilities for independent events to find the probability of both occurring.", "m-stats.single-event-probability", "Adding probabilities when the events are independent and both must occur."],

  // IGCSE Computer Science
  ["cs-data", "binary-place-value", "Binary place value", "Convert between binary and denary using powers of two.", "", "Reading binary digits as ordinary base-ten place values."],
  ["cs-data", "binary-conversion", "Binary conversion", "Convert binary values to denary by summing the active place values.", "cs-data.binary-place-value", "Reversing the order of binary place values."],
  ["cs-data", "hexadecimal", "Hexadecimal", "Convert between denary and hexadecimal using base sixteen digits.", "cs-data.binary-place-value", "Treating A–F as extra denary digits rather than values 10–15."],
  ["cs-data", "character-encoding", "Character encoding", "Calculate the number of codes available from a fixed bit width.", "cs-data.binary-place-value", "Using two times the number of bits instead of two to the power of the bits."],
  ["cs-data", "media-storage", "Image and sound storage", "Calculate uncompressed bitmap and sound sizes from their sampling parameters.", "cs-data.binary-place-value", "Omitting colour depth, bit depth, duration or channel count."],

  ["cs-algorithms", "algorithmic-thinking", "Algorithmic thinking", "Describe a precise, finite sequence of steps that solves a problem.", "", "Writing ambiguous instructions that assume unstated knowledge."],
  ["cs-algorithms", "decomposition", "Decomposition", "Break a problem into smaller sub-problems that can be designed and tested separately.", "cs-algorithms.algorithmic-thinking", "Splitting by arbitrary lines rather than meaningful responsibilities."],
  ["cs-algorithms", "selection-iteration", "Selection and iteration", "Use conditions and loops to represent branching and repetition.", "cs-algorithms.algorithmic-thinking", "Using a condition where repetition is required or vice versa."],
  ["cs-algorithms", "trace-tables", "Trace tables", "Trace variable values through an algorithm to verify its behaviour.", "cs-algorithms.selection-iteration", "Updating only the final variable rather than recording each iteration."],
  ["cs-algorithms", "search-algorithms", "Search algorithms", "Compare linear and binary search and identify the sorted-data prerequisite for binary search.", "cs-algorithms.selection-iteration", "Applying binary search to unsorted data."],

  ["cs-programming", "variables-types", "Variables and data types", "Select suitable variables and primitive data types for a stated program requirement.", "cs-algorithms.algorithmic-thinking", "Choosing text for a value that must be processed numerically."],
  ["cs-programming", "assignment-comparison", "Assignment and comparison", "Distinguish assignment from comparison when writing program logic.", "cs-programming.variables-types", "Confusing storing a value with testing whether values are equal."],
  ["cs-programming", "input-validation", "Input validation", "Validate input for type and range before using it in a program.", "cs-programming.variables-types", "Checking only presence when a numeric range is also required."],
  ["cs-programming", "operators-expressions", "Operators and expressions", "Evaluate arithmetic and Boolean expressions using the intended operator precedence.", "cs-programming.variables-types", "Assuming expressions always evaluate strictly left to right."],
  ["cs-programming", "subroutines", "Procedures and functions", "Use parameters and return values to decompose a program into reusable subroutines.", "cs-programming.assignment-comparison", "Using global state where a parameter or return value is required."],

  ["cs-logic", "not-operation", "NOT operation", "Negate a Boolean value using NOT.", "", "Treating NOT as if it requires two input values."],
  ["cs-logic", "and-operation", "AND operation", "Evaluate AND expressions and construct their truth tables.", "cs-logic.not-operation", "Accepting AND as true when only one input is true."],
  ["cs-logic", "or-operation", "OR operation", "Evaluate OR expressions and construct their truth tables.", "cs-logic.not-operation", "Confusing inclusive OR with exclusive OR."],
  ["cs-logic", "truth-tables", "Truth tables", "Determine the number of rows and complete a truth table for multiple Boolean inputs.", "cs-logic.and-operation,cs-logic.or-operation", "Listing too few input combinations for the number of inputs."],
  ["cs-logic", "combined-logic", "Combined logic expressions", "Evaluate and simplify expressions combining NOT, AND and OR.", "cs-logic.truth-tables", "Ignoring operator precedence within a combined expression."],

  ["cs-systems", "hardware-software", "Hardware and software", "Distinguish hardware, system software and application software by role.", "", "Classifying software by its physical appearance rather than function."],
  ["cs-systems", "cpu-components", "CPU components", "Explain the roles of the ALU, control unit and registers in processing instructions.", "cs-systems.hardware-software", "Treating the CPU as a single undifferentiated component."],
  ["cs-systems", "fetch-decode-execute", "Instruction cycle", "Sequence fetch, decode and execute operations and describe the data they use.", "cs-systems.cpu-components", "Placing execution before the instruction has been fetched and decoded."],
  ["cs-systems", "memory-hierarchy", "Memory hierarchy", "Compare volatile, non-volatile, cache and secondary storage by purpose.", "cs-systems.hardware-software", "Assuming all storage is permanent or equally fast."],
  ["cs-systems", "networks-security", "Networks and security", "Explain common network benefits, threats and appropriate safeguards.", "cs-systems.hardware-software", "Treating one safeguard as a complete solution to every threat."],

  // IGCSE Physics
  ["p-motion", "speed-distance-time", "Speed, distance and time", "Use the speed relationship to calculate distance, speed or time.", "m-numbers.order-of-operations", "Multiplying speed and time when one must be found by division."],
  ["p-motion", "acceleration", "Acceleration", "Calculate acceleration from change in velocity and elapsed time.", "p-motion.speed-distance-time", "Dividing change in velocity by distance instead of time."],
  ["p-motion", "resultant-force", "Resultant force", "Combine forces acting in the same or opposite directions.", "p-motion.speed-distance-time", "Adding magnitudes without considering direction."],
  ["p-motion", "newtons-second-law", "Newton's second law", "Apply resultant force, mass and acceleration in F = ma.", "p-motion.acceleration,p-motion.resultant-force", "Using applied force where resultant force is required."],
  ["p-motion", "motion-graphs", "Motion graphs", "Interpret gradient and area in distance-time and velocity-time graphs.", "p-motion.acceleration", "Confusing a distance-time gradient with acceleration."],

  ["p-energy", "kinetic-energy", "Kinetic energy", "Calculate kinetic energy using mass and the square of speed.", "m-numbers.order-of-operations", "Doubling the energy when speed doubles instead of quadrupling it."],
  ["p-energy", "gravitational-potential", "Gravitational potential energy", "Calculate gravitational potential energy from mass, field strength and height.", "p-energy.kinetic-energy", "Omitting the height or gravitational field strength."],
  ["p-energy", "efficiency", "Energy efficiency", "Calculate efficiency from useful energy output and total energy input.", "m-numbers.percentage-change", "Dividing total input by useful output."],
  ["p-energy", "electrical-power", "Electrical power", "Calculate electrical power from voltage and current.", "p-energy.kinetic-energy", "Adding voltage and current instead of multiplying them."],
  ["p-energy", "energy-conservation", "Conservation of energy", "Apply conservation and transfer of energy to a described system.", "p-energy.kinetic-energy,p-energy.gravitational-potential", "Describing energy as disappearing when it is dissipated."],

  ["p-electricity", "ohms-law", "Ohm's law", "Use voltage, current and resistance in V = IR and its rearrangements.", "m-algebra.linear-equations", "Multiplying current and resistance when one is the unknown to isolate."],
  ["p-electricity", "series-circuits", "Series circuits", "Apply current and voltage rules to components connected in series.", "p-electricity.ohms-law", "Adding current at each component in a single series loop."],
  ["p-electricity", "parallel-circuits", "Parallel circuits", "Apply voltage and current rules to components connected in parallel.", "p-electricity.ohms-law", "Assuming total resistance must increase when a branch is added."],
  ["p-electricity", "electric-charge", "Electric charge", "Calculate charge transferred from current and time.", "p-electricity.ohms-law", "Confusing charge, current and time in Q = It."],
  ["p-electricity", "circuit-investigation", "Circuit investigation", "Interpret circuit measurements and identify safe, valid comparisons.", "p-electricity.series-circuits,p-electricity.parallel-circuits", "Changing more than one circuit variable at a time."],

  ["p-waves", "wave-equation", "Wave equation", "Use wave speed, frequency and wavelength in v = fλ.", "m-algebra.linear-equations", "Confusing frequency with wavelength."],
  ["p-waves", "wave-properties", "Wave properties", "Relate amplitude, period, frequency and wavelength to wave behaviour.", "p-waves.wave-equation", "Treating amplitude as the distance between successive wavefronts."],
  ["p-waves", "reflection-refraction", "Reflection and refraction", "Describe reflection and refraction using wave direction and speed changes.", "p-waves.wave-properties", "Assuming light bends toward the normal when entering every new medium."],
  ["p-waves", "em-spectrum", "Electromagnetic spectrum", "Order electromagnetic waves and compare their uses and hazards.", "p-waves.wave-properties", "Assuming all electromagnetic waves have identical wavelengths and effects."],
  ["p-waves", "sound-waves", "Sound waves", "Describe sound as a longitudinal mechanical wave and compare media.", "p-waves.wave-properties", "Assuming sound can travel through a vacuum."],

  // IGCSE Chemistry
  ["c-atoms", "atomic-structure", "Atomic structure", "Use proton, neutron and electron numbers to describe an atom.", "", "Assuming every atom contains equal numbers of protons and neutrons."],
  ["c-atoms", "mass-and-isotopes", "Mass and isotopes", "Calculate nucleon and proton numbers and explain isotopes.", "c-atoms.atomic-structure", "Using mass number as though it were the number of neutrons."],
  ["c-atoms", "electron-arrangement", "Electron arrangement", "Determine electron arrangements for atoms using shell capacities.", "c-atoms.atomic-structure", "Filling every shell to the same capacity without using the 2, 8, 8 sequence."],
  ["c-atoms", "periodic-trends", "Periodic trends", "Relate an element's position to its properties and electron arrangement.", "c-atoms.electron-arrangement", "Ignoring the relationship between group, period and outer electrons."],
  ["c-atoms", "atomic-radius", "Atomic size", "Compare atomic radius using shell count and nuclear attraction.", "c-atoms.periodic-trends", "Assuming atoms always grow larger down every property trend without reasoning."],

  ["c-bonding", "ionic-bonding", "Ionic bonding", "Describe electron transfer and electrostatic attraction in ionic compounds.", "c-atoms.electron-arrangement", "Describing ionic bonding as shared electron pairs."],
  ["c-bonding", "covalent-bonding", "Covalent bonding", "Describe shared electron pairs in covalent molecules.", "c-atoms.electron-arrangement", "Confusing intermolecular forces with bonds within a molecule."],
  ["c-bonding", "metallic-bonding", "Metallic bonding", "Explain metallic properties using positive ions and delocalised electrons.", "c-atoms.electron-arrangement", "Treating metals as collections of neutral atoms with no mobile charge."],
  ["c-bonding", "structure-properties", "Structure and properties", "Relate bonding and structure to melting point, conductivity and solubility.", "c-bonding.ionic-bonding,c-bonding.covalent-bonding,c-bonding.metallic-bonding", "Using one property to infer structure without considering particles and forces."],
  ["c-bonding", "giant-covalent", "Giant covalent structures", "Compare diamond and graphite using bonding and structure.", "c-bonding.covalent-bonding", "Assuming all covalent substances have low melting points."],

  ["c-acids", "ph-scale", "pH scale", "Classify acidic, neutral and alkaline solutions using pH.", "", "Reversing the acidic and alkaline ends of the pH scale."],
  ["c-acids", "neutralisation", "Neutralisation", "Predict salt and water products from acid-base reactions.", "c-acids.ph-scale", "Naming a salt without considering both the acid and base."],
  ["c-acids", "acid-reactions", "Reactions of acids", "Predict products when acids react with metals, bases and carbonates.", "c-acids.neutralisation", "Forgetting hydrogen with metals or carbon dioxide with carbonates."],
  ["c-acids", "reactivity-series", "Reactivity series", "Use relative reactivity to predict displacement reactions.", "c-acids.acid-reactions", "Expecting a less reactive metal to displace a more reactive one."],
  ["c-acids", "salt-preparation", "Salt preparation", "Select a safe, valid method to prepare and purify a soluble salt.", "c-acids.neutralisation", "Choosing a method that leaves excess reactant mixed with the salt."],

  ["c-organic", "homologous-series", "Homologous series", "Describe shared properties and general features of a homologous series.", "c-bonding.covalent-bonding", "Treating consecutive members as differing by a whole repeating unit rather than CH2."],
  ["c-organic", "alkanes", "Alkanes", "Apply the alkane general formula and relate molecular formula to structure.", "c-organic.homologous-series", "Using CnH2n for saturated alkanes."],
  ["c-organic", "combustion", "Combustion", "Distinguish complete and incomplete combustion by oxygen supply and products.", "c-organic.homologous-series", "Assuming carbon monoxide is the main product of complete combustion."],
  ["c-organic", "alkenes", "Alkenes", "Distinguish alkenes from alkanes using unsaturation and bromine water.", "c-organic.alkanes", "Assuming alkanes and alkenes have identical reactivity."],
  ["c-organic", "polymers", "Polymers", "Describe addition polymerisation and relate monomer to repeating unit.", "c-organic.alkenes", "Drawing a polymer without showing continuation bonds or the correct repeat unit."],

  // GED Mathematics
  ["g-fractions", "fraction-operations", "Fraction operations", "Add, subtract and multiply fractions using equivalent values and common denominators.", "", "Adding numerators and denominators directly."],
  ["g-fractions", "percent-of", "Percent of a quantity", "Convert a percentage to a decimal or fraction and find the amount.", "g-fractions.fraction-operations", "Moving the decimal in the wrong direction when converting a percentage."],
  ["g-fractions", "percentage-change", "Percentage change", "Calculate percentage increase or decrease relative to the original amount.", "g-fractions.percent-of", "Dividing the change by the final amount."],
  ["g-fractions", "unit-rate", "Unit rate", "Calculate a unit rate by dividing the total by the number of units.", "g-fractions.fraction-operations", "Dividing units by total instead of total by units."],
  ["g-fractions", "fraction-applications", "Fraction applications", "Use fraction operations to solve multi-step quantity problems.", "g-fractions.fraction-operations", "Performing an operation before interpreting what the question asks for."],

  ["g-algebra", "translating-expressions", "Translating expressions", "Translate verbal relationships into algebraic expressions.", "g-fractions.fraction-operations", "Reading the order of operations incorrectly in the verbal phrase."],
  ["g-algebra", "linear-equations", "Solving linear equations", "Solve one-step and multi-step linear equations while preserving equality.", "g-algebra.translating-expressions", "Changing only one side when performing an inverse operation."],
  ["g-algebra", "substitution", "Substitution", "Substitute values into a linear expression and evaluate it.", "g-algebra.translating-expressions", "Substituting only some occurrences of the variable."],
  ["g-algebra", "slope", "Slope", "Calculate slope as vertical change divided by horizontal change.", "g-algebra.linear-equations", "Dividing horizontal change by vertical change."],
  ["g-algebra", "linear-relationships", "Linear relationships", "Interpret slope and intercept in a linear relationship.", "g-algebra.slope", "Treating every line as though it passes through the origin."],

  ["g-geometry", "area-perimeter", "Area and perimeter", "Calculate area and perimeter of rectangles and triangles from given measurements.", "g-fractions.fraction-operations", "Using perimeter when the surface inside a shape is required."],
  ["g-geometry", "volume", "Volume", "Calculate volume of prisms and cylinders from base dimensions and height.", "g-geometry.area-perimeter", "Multiplying only two dimensions of a three-dimensional solid."],
  ["g-geometry", "pythagoras", "Pythagorean applications", "Use the Pythagorean theorem to find an unknown side in a right triangle.", "g-geometry.area-perimeter", "Adding the given sides rather than their squares."],
  ["g-geometry", "angles", "Angle relationships", "Use complementary, supplementary and triangle angle relationships.", "g-geometry.area-perimeter", "Using 180 degrees where 90 degrees is required, or vice versa."],
  ["g-geometry", "coordinate-geometry", "Coordinate geometry", "Use coordinates and scale to interpret geometric measurements.", "g-geometry.pythagoras", "Counting only one axis displacement when a diagonal is required."],

  ["g-data", "data-displays", "Data displays", "Select and interpret a suitable table, bar chart, line graph or pie chart.", "g-fractions.percent-of", "Choosing a display without considering whether categories or change over time are shown."],
  ["g-data", "data-interpretation", "Data interpretation", "Read values and compare quantities accurately from a data display.", "g-data.data-displays", "Ignoring the scale, units or legend on a display."],
  ["g-data", "probability", "Probability", "Calculate simple probability from a described set of outcomes.", "g-fractions.fraction-operations", "Using the number of unfavourable outcomes as the denominator."],
  ["g-data", "combined-probability", "Combined probability", "Use complement and independence rules in simple combined-event problems.", "g-data.probability", "Adding probabilities when both independent events must occur."],
  ["g-data", "statistical-reasoning", "Statistical reasoning", "Interpret averages and variation in context without overstating what data show.", "g-data.data-interpretation", "Treating a sample average as proof about every individual."],

  // GED Science
  ["gs-life", "cell-structure", "Cell structure", "Relate cell structures to their functions in living organisms.", "", "Assuming every cell has every structure found in plant and animal cells."],
  ["gs-life", "dna-traits", "DNA and inherited traits", "Explain how DNA carries instructions associated with inherited traits.", "gs-life.cell-structure", "Treating acquired characteristics as automatically encoded in DNA."],
  ["gs-life", "ecosystems", "Ecosystems", "Trace matter and energy through organisms in an ecosystem.", "gs-life.cell-structure", "Assuming energy is recycled in the same way as matter."],
  ["gs-life", "natural-selection", "Natural selection", "Explain how variation and selection change populations over generations.", "gs-life.dna-traits", "Describing individuals as evolving because they need to adapt."],
  ["gs-life", "body-systems", "Body systems", "Relate interactions among body systems to maintaining homeostasis.", "gs-life.cell-structure", "Treating each body system as though it operates independently."],

  ["gs-physical", "motion-forces", "Motion and forces", "Interpret motion and force using speed, acceleration and resultant force.", "g-fractions.unit-rate", "Confusing speed with acceleration or ignoring force direction."],
  ["gs-physical", "energy-work", "Energy and work", "Apply kinetic, potential and transferred energy in physical situations.", "gs-physical.motion-forces", "Treating energy as consumed rather than transferred or dissipated."],
  ["gs-physical", "matter-states", "States of matter", "Explain particle arrangement and movement in solids, liquids and gases.", "", "Assuming particles themselves expand when a substance is heated."],
  ["gs-physical", "chemical-change", "Physical and chemical change", "Distinguish physical and chemical changes using evidence of new substances.", "gs-physical.matter-states", "Classifying every state change as a chemical change."],
  ["gs-physical", "energy-transfer", "Energy transfer", "Compare conduction, convection and radiation in context.", "gs-physical.energy-work", "Assuming convection occurs in solids or radiation needs a medium."],

  ["gs-earth", "earth-structure", "Earth's structure", "Relate Earth's layers and processes to observable features.", "", "Assuming Earth's interior is uniform throughout."],
  ["gs-earth", "plate-tectonics", "Plate tectonics", "Explain how plate movement produces earthquakes, volcanoes and mountain formation.", "gs-earth.earth-structure", "Assuming continents move without any underlying mechanism."],
  ["gs-earth", "rock-cycle", "Rock cycle", "Sequence processes that transform rocks among igneous, sedimentary and metamorphic types.", "gs-earth.earth-structure", "Treating rock type as permanent and unchanging."],
  ["gs-earth", "weather-climate", "Weather and climate", "Distinguish short-term weather from long-term climate patterns.", "gs-earth.earth-structure", "Using one unusual weather event as proof of a climate trend."],
  ["gs-earth", "space-systems", "Space systems", "Explain gravity, orbits and scale in Earth-Moon-Sun systems.", "gs-earth.earth-structure", "Assuming seasons are caused mainly by Earth's distance from the Sun."],

  ["gs-method", "variables", "Experimental variables", "Identify independent, dependent and controlled variables in an investigation.", "", "Confusing the variable changed with the variable measured."],
  ["gs-method", "testable-hypotheses", "Testable hypotheses", "Evaluate whether a statement makes a measurable, testable prediction.", "gs-method.variables", "Treating an opinion or vague preference as a hypothesis."],
  ["gs-method", "control-groups", "Control groups", "Explain why a control condition supports a fair comparison.", "gs-method.variables", "Changing several conditions and expecting the treatment effect to be identifiable."],
  ["gs-method", "graph-selection", "Graph selection", "Select an appropriate graph for categorical, time-series or continuous data.", "gs-method.variables", "Choosing a pie chart for values that do not form parts of a whole."],
  ["gs-method", "reliability", "Reliability and anomalies", "Use repeats, averages and anomaly checks to improve confidence in results.", "gs-method.control-groups", "Averaging away an anomaly without first checking whether it is an error."],

  // GED Reasoning Through Language Arts
  ["gr-main", "central-idea", "Central idea", "Identify the central idea that accounts for the passage as a whole.", "", "Choosing a detail that supports only one part of the passage."],
  ["gr-main", "supporting-evidence", "Supporting evidence", "Distinguish supporting details from the broader claim they support.", "gr-main.central-idea", "Selecting a broad topic instead of the author's point about it."],
  ["gr-main", "scope-of-claims", "Scope of claims", "Eliminate answer choices that are too broad, too narrow or unsupported.", "gr-main.central-idea", "Selecting an extreme claim because it sounds important."],
  ["gr-main", "topic-sentences", "Topic sentences", "Use paragraph topic sentences and repeated ideas to infer the central idea.", "gr-main.central-idea", "Assuming the first sentence is always the main idea."],
  ["gr-main", "objective-summary", "Objective summary", "Summarise a passage without adding opinion or omitting the main conclusion.", "gr-main.central-idea,gr-main.supporting-evidence", "Copying a memorable detail while missing the passage's conclusion."],

  ["gr-inference", "evidence-based-inference", "Evidence-based inference", "Draw a conclusion that must be supported by details in the text.", "gr-main.supporting-evidence", "Choosing an answer that goes beyond the available evidence."],
  ["gr-inference", "author-purpose", "Author's purpose", "Distinguish whether a text primarily informs, persuades, explains or entertains.", "gr-main.central-idea", "Confusing the topic with the author's reason for writing."],
  ["gr-inference", "tone-word-choice", "Tone and word choice", "Infer tone from connotation, punctuation and selection of examples.", "gr-inference.evidence-based-inference", "Using personal reaction rather than textual evidence to identify tone."],
  ["gr-inference", "inference-boundaries", "Inference boundaries", "Reject choices that are possible but not required by the passage.", "gr-inference.evidence-based-inference", "Treating a plausible speculation as a necessary conclusion."],
  ["gr-inference", "comparative-inference", "Comparative inference", "Compare what two texts imply and identify agreements and differences.", "gr-inference.evidence-based-inference", "Assuming agreement on a topic means agreement on every claim."],

  ["gr-structure", "cause-effect", "Cause and effect", "Recognise causal relationships and their signal language.", "gr-main.central-idea", "Assuming sequence alone proves that one event caused another."],
  ["gr-structure", "compare-contrast", "Compare and contrast", "Recognise comparison structures and the relationships they signal.", "gr-main.central-idea", "Listing similarities without identifying the organising relationship."],
  ["gr-structure", "sequence-structure", "Sequence structure", "Use ordering signals to reconstruct a process or chronology.", "gr-main.central-idea", "Ordering events by personal preference rather than textual signals."],
  ["gr-structure", "problem-solution", "Problem and solution", "Identify a stated problem and evaluate whether a proposed solution addresses it.", "gr-structure.cause-effect", "Naming a difficulty as a solution because it appears last."],
  ["gr-structure", "structural-purpose", "Structural purpose", "Explain why an author organised a passage in a particular way.", "gr-structure.cause-effect,gr-structure.compare-contrast,gr-structure.sequence-structure,gr-structure.problem-solution", "Describing the structure without explaining its effect on meaning."],

  ["gr-argument", "claims-reasons-evidence", "Claims, reasons and evidence", "Distinguish a claim, its reasons and the evidence supporting them.", "gr-main.supporting-evidence", "Treating the conclusion as evidence for itself."],
  ["gr-argument", "evidence-quality", "Evidence quality", "Evaluate specificity, relevance, credibility and sufficiency of evidence.", "gr-argument.claims-reasons-evidence", "Treating a single anecdote as stronger than representative data."],
  ["gr-argument", "bias-loaded-language", "Bias and loaded language", "Identify how emotionally loaded wording signals an author's stance.", "gr-argument.claims-reasons-evidence", "Confusing a strong opinion with supported evidence."],
  ["gr-argument", "logical-fallacies", "Logical fallacies", "Recognise personal attacks and unsupported leaps in reasoning.", "gr-argument.claims-reasons-evidence", "Rejecting a conclusion solely because its source is disliked, without examining the argument."],
  ["gr-argument", "counterarguments", "Counterarguments", "Evaluate whether a response addresses a counterargument fairly and effectively.", "gr-argument.evidence-quality", "Treating the mention of an opposing view as a refutation of it."],
];

const TOPIC_LOOKUP = new Map(ALL_TOPICS.map((entry) => [entry.topic.id, entry]));

function taskBlueprints(id: string): TaskBlueprint[] {
  return [
    {
      id: `${id}.retrieval`,
      kind: "retrieval",
      formats: ["multiple-choice", "true-false"],
      minDifficulty: 1,
      maxDifficulty: 3,
      independentlyScorable: true,
      evidenceRequirement: "Recall one core fact or relationship without support.",
    },
    {
      id: `${id}.procedural`,
      kind: "procedural",
      formats: ["multiple-choice", "numeric", "short-text", "multiple-select", "true-false"],
      minDifficulty: 1,
      maxDifficulty: 5,
      independentlyScorable: true,
      evidenceRequirement: "Retrieve the core fact or relationship without hints.",
    },
    {
      id: `${id}.application`,
      kind: "application",
      formats: ["multiple-choice", "numeric", "short-text", "matching", "true-false"],
      minDifficulty: 2,
      maxDifficulty: 5,
      independentlyScorable: true,
      evidenceRequirement: "Apply the skill independently in an unfamiliar context.",
    },
  ];
}

function buildSkill(seed: SkillSeed): SkillDefinition {
  const [topicId, slug, title, performance, rawPrerequisites = "", misconception = ""] = seed;
  const entry = TOPIC_LOOKUP.get(topicId);
  if (!entry) throw new Error(`Skill references unknown topic: ${topicId}`);
  const id = `${topicId}.${slug}`;
  const prerequisites = rawPrerequisites
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => value.includes(".") ? value : `${topicId}.${value}`);
  return {
    id,
    slug,
    version: 1,
    qualification: entry.subject.board,
    subjectId: entry.subject.id,
    topicId,
    title,
    performance,
    teachingFocus: `Develop the ability to ${performance.charAt(0).toLowerCase()}${performance.slice(1)}`,
    prerequisites,
    misconceptions: misconception
      ? [{
          id: `${id}.misconception`,
          label: misconception,
          remediation: `Revisit ${title.toLowerCase()} with a worked example, then complete a fresh independent check.`,
        }]
      : [],
    blueprints: taskBlueprints(id),
    mastery: {
      minimumIndependentSuccesses: 3,
      minimumDistinctItems: 3,
      minimumDelayedRecalls: 2,
      minimumDifficulty: 2,
      targetSuccessProbability: 0.8,
      retentionTarget: 0.85,
    },
    provenance: {
      packageId: `curriculum-${entry.subject.id}-v1`,
      packageVersion: 1,
      origin: "original-authored",
      syllabusVerification: "pending",
      sourceReferenceIds: [],
      authoringNote: "Original performance and task authored from the internal skill inventory; not verified against an official syllabus document.",
    },
  };
}

export const SKILLS: SkillDefinition[] = SKILL_SEEDS.map(buildSkill);
export const SKILL_MAP = new Map(SKILLS.map((skill) => [skill.id, skill]));

export function findSkill(skillId: string | null | undefined): SkillDefinition | undefined {
  return skillId ? SKILL_MAP.get(skillId) : undefined;
}

export function skillsForTopic(topicId: string): SkillDefinition[] {
  return SKILLS.filter((skill) => skill.topicId === topicId);
}

export function skillsForSubject(subjectId: string): SkillDefinition[] {
  return SKILLS.filter((skill) => skill.subjectId === subjectId);
}

export function prerequisitesFor(skill: SkillDefinition): SkillDefinition[] {
  return skill.prerequisites
    .map((id) => SKILL_MAP.get(id))
    .filter((value): value is SkillDefinition => Boolean(value));
}

/** Validates the authored graph, not the official syllabus alignment. */
export function validateSkillGraph(skills: SkillDefinition[] = SKILLS): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const coveredTopics = new Set<string>();
  for (const skill of skills) {
    if (ids.has(skill.id)) errors.push(`Duplicate skill id: ${skill.id}`);
    ids.add(skill.id);
    if (!TOPIC_LOOKUP.has(skill.topicId)) errors.push(`${skill.id}: unknown topic`);
    if (skill.subjectId !== TOPIC_LOOKUP.get(skill.topicId)?.subject.id) errors.push(`${skill.id}: subject mismatch`);
    if (!skill.performance.trim() || !skill.teachingFocus.trim()) errors.push(`${skill.id}: performance contract is incomplete`);
    if (!skill.blueprints.length || skill.blueprints.some((blueprint) => !blueprint.independentlyScorable)) {
      errors.push(`${skill.id}: every published skill needs independently scorable tasks`);
    }
    if (skill.mastery.minimumDistinctItems < 2 || skill.mastery.minimumDelayedRecalls < 1) {
      errors.push(`${skill.id}: mastery must require diverse and delayed evidence`);
    }
    if (skill.provenance.origin !== "original-authored" || !skill.provenance.packageId) {
      errors.push(`${skill.id}: content provenance is incomplete`);
    }
    coveredTopics.add(skill.topicId);
  }
  for (const skill of skills) {
    for (const prerequisite of skill.prerequisites) {
      if (!ids.has(prerequisite)) errors.push(`${skill.id}: missing prerequisite ${prerequisite}`);
    }
  }
  for (const { topic } of ALL_TOPICS) {
    if (!coveredTopics.has(topic.id)) errors.push(`Topic has no authored skills: ${topic.id}`);
  }

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string, trail: string[]) => {
    if (visiting.has(id)) {
      errors.push(`Prerequisite cycle: ${[...trail, id].join(" → ")}`);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    const skill = SKILL_MAP.get(id);
    skill?.prerequisites.forEach((prerequisite) => visit(prerequisite, [...trail, id]));
    visiting.delete(id);
    visited.add(id);
  };
  skills.forEach((skill) => visit(skill.id, []));
  return errors;
}

/** Maps a pre-skill-graph key-point ID to a conservative migration target. */
export function migrateLegacyObjectiveId(objectiveId: string): string | null {
  const match = /^(.*)-lo-(\d+)$/.exec(objectiveId);
  if (!match) return findSkill(objectiveId)?.id ?? null;
  const topicSkills = skillsForTopic(match[1]);
  if (!topicSkills.length) return null;
  const index = Math.max(0, Number(match[2]) - 1);
  return topicSkills[Math.min(index, topicSkills.length - 1)].id;
}
