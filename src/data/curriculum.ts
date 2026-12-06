/* ============================================================
   Curriculum knowledge base
   ------------------------------------------------------------
   Original study content written for TutorTwin, aligned to the
   Cambridge IGCSE (0580 Maths, 0625 Physics, 0620 Chemistry)
   and GED (Mathematical Reasoning, Science, RLA) syllabi.
   This doubles as the offline tutor's knowledge base and as
   retrievable context (RAG) for the AI tutor.
   ============================================================ */

export type ExamBoard = "IGCSE" | "GED";

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number; // index into options
  explanation: string;
}

export interface Topic {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  formulas: string[];
  example: { question: string; working: string[]; answer: string };
  quiz: QuizQuestion[];
}

export interface Subject {
  id: string;
  board: ExamBoard;
  name: string;
  code: string;
  icon: string;
  color: string;
  description: string;
  topics: Topic[];
}

export const SUBJECTS: Subject[] = [
  /* ================= IGCSE ================= */
  {
    id: "igcse-maths",
    board: "IGCSE",
    name: "Mathematics",
    code: "Cambridge 0580",
    icon: "math",
    color: "#d4d4d4",
    description: "Number, algebra, geometry, trigonometry and statistics — the core IGCSE maths toolkit.",
    topics: [
      {
        id: "m-numbers",
        title: "Numbers, percentages & ratio",
        summary: "BIDMAS, percentage change, fractions/decimals/percentages and sharing in a ratio.",
        keyPoints: [
          "Use BIDMAS order: Brackets, Indices, Division/Multiplication, Addition/Subtraction — left to right within each level.",
          "Percentage change = (change ÷ original) × 100. Always divide by the ORIGINAL value.",
          "To convert: % ÷ 100 = decimal; × 100 = percentage. Fractions convert by dividing numerator by denominator.",
          "Ratio a:b sharing a total: add the parts, find the value of one part, then multiply.",
          "Standard form writes numbers as a × 10ⁿ with 1 ≤ a < 10 — big for very large/small numbers.",
        ],
        formulas: ["% change = (change ÷ original) × 100", "Standard form: a × 10ⁿ  (1 ≤ a < 10)"],
        example: {
          question: "A jacket costs $80. Its price increases by 15%. What is the new price?",
          working: ["15% of 80 = 0.15 × 80 = $12", "New price = 80 + 12"],
          answer: "$92",
        },
        quiz: [
          { q: "What is 15% of 240?", options: ["24", "36", "45", "30"], answer: 1, explanation: "0.15 × 240 = 36." },
          { q: "Share $500 in the ratio 2 : 3. What is the smaller share?", options: ["$100", "$150", "$200", "$250"], answer: 2, explanation: "5 parts total, one part = $100, smaller share = 2 × 100 = $200." },
          { q: "Write 0.00042 in standard form.", options: ["4.2 × 10⁻³", "4.2 × 10⁻⁴", "42 × 10⁻⁵", "4.2 × 10⁴"], answer: 1, explanation: "Move the decimal 4 places right: 4.2 × 10⁻⁴." },
        ],
      },
      {
        id: "m-algebra",
        title: "Algebra & equations",
        summary: "Collecting like terms, expanding brackets, indices rules and solving linear equations.",
        keyPoints: [
          "Collect like terms: only terms with the same letter/power can be combined (3x + 2x = 5x).",
          "Expanding brackets: multiply everything inside by the term outside. 2x(x + 4) = 2x² + 8x.",
          "Solving equations: do the inverse operation on both sides to get x on its own.",
          "Indices: aᵐ × aⁿ = aᵐ⁺ⁿ, aᵐ ÷ aⁿ = aᵐ⁻ⁿ, (aᵐ)ⁿ = aᵐⁿ.",
          "Expand (x + a)(x + b) = x² + (a+b)x + ab — first, outer, inner, last.",
        ],
        formulas: ["aᵐ × aⁿ = aᵐ⁺ⁿ", "(x + a)(x + b) = x² + (a + b)x + ab"],
        example: {
          question: "Solve 3x + 7 = 22.",
          working: ["Subtract 7 from both sides: 3x = 15", "Divide both sides by 3: x = 5"],
          answer: "x = 5",
        },
        quiz: [
          { q: "Expand 2x(x + 4).", options: ["2x² + 8x", "2x² + 4x", "2x + 8x", "x² + 8x"], answer: 0, explanation: "Multiply 2x by x and by 4: 2x² + 8x." },
          { q: "Solve 5x − 3 = 17.", options: ["x = 2.8", "x = 4", "x = 20", "x = 14"], answer: 1, explanation: "5x = 20, so x = 4." },
          { q: "Simplify x³ × x².", options: ["x⁵", "x⁶", "2x⁵", "x"], answer: 0, explanation: "Add the indices: 3 + 2 = 5, so x⁵." },
        ],
      },
      {
        id: "m-geometry",
        title: "Geometry & Pythagoras",
        summary: "Angles in polygons, Pythagoras' theorem, circle measurements and similar shapes.",
        keyPoints: [
          "Interior angles of a polygon sum to (n − 2) × 180°, where n is the number of sides.",
          "Pythagoras: a² + b² = c² in a right-angled triangle. c (the hypotenuse) is opposite the right angle and is longest.",
          "Circumference = 2πr and area = πr² for a circle.",
          "Similar shapes: lengths scale by k, areas by k², volumes by k³.",
          "Angles in a triangle add to 180°; angles on a straight line add to 180°.",
        ],
        formulas: ["a² + b² = c²", "Circumference = 2πr", "Circle area = πr²"],
        example: {
          question: "A ladder leans against a wall. Its foot is 5 m from the wall and its top touches 12 m up. How long is the ladder?",
          working: ["Ladder = hypotenuse: c² = 5² + 12² = 25 + 144 = 169", "c = √169"],
          answer: "13 m",
        },
        quiz: [
          { q: "What is the sum of interior angles in a pentagon?", options: ["360°", "450°", "540°", "720°"], answer: 2, explanation: "(5 − 2) × 180° = 540°." },
          { q: "A right triangle has legs 6 cm and 8 cm. What is the hypotenuse?", options: ["10 cm", "12 cm", "14 cm", "9 cm"], answer: 0, explanation: "√(36 + 64) = √100 = 10 cm." },
          { q: "What is the circumference of a circle with radius 7 cm? (Use π ≈ 3.14)", options: ["22 cm", "44 cm", "154 cm", "43.96 cm"], answer: 3, explanation: "2 × 3.14 × 7 ≈ 43.96 cm." },
        ],
      },
      {
        id: "m-trig",
        title: "Trigonometry basics",
        summary: "SOHCAHTOA for right-angled triangles: finding sides and angles.",
        keyPoints: [
          "SOH CAH TOA: Sin = Opposite/Hypotenuse, Cos = Adjacent/Hypotenuse, Tan = Opposite/Adjacent.",
          "Label the triangle relative to the angle you know/use: hypotenuse is always opposite the right angle.",
          "To find a side, choose the ratio containing the known side and the unknown side, then rearrange.",
          "To find an angle, use sin⁻¹, cos⁻¹ or tan⁻¹ (shift/inverse keys) on your calculator.",
          "Make sure your calculator is in DEGREE mode, not radians.",
        ],
        formulas: ["sin θ = Opposite ÷ Hypotenuse", "cos θ = Adjacent ÷ Hypotenuse", "tan θ = Opposite ÷ Adjacent"],
        example: {
          question: "In a right triangle, the hypotenuse is 10 cm and the angle is 30°. Find the opposite side.",
          working: ["sin(30°) = Opposite ÷ 10", "Opposite = sin(30°) × 10 = 0.5 × 10"],
          answer: "5 cm",
        },
        quiz: [
          { q: "Which ratio is cos θ?", options: ["Opposite/Hypotenuse", "Adjacent/Hypotenuse", "Opposite/Adjacent", "Hypotenuse/Adjacent"], answer: 1, explanation: "CAH: Cos = Adjacent/Hypotenuse." },
          { q: "tan θ = 1.5 and the adjacent side is 4 cm. What is the opposite side?", options: ["2.7 cm", "4 cm", "6 cm", "5.5 cm"], answer: 2, explanation: "Opposite = tan θ × Adjacent = 1.5 × 4 = 6 cm." },
          { q: "sin θ = 0.5. What is θ?", options: ["60°", "30°", "45°", "90°"], answer: 1, explanation: "θ = sin⁻¹(0.5) = 30°." },
        ],
      },
      {
        id: "m-stats",
        title: "Statistics & probability",
        summary: "Mean, median, mode, range — and probability of single and combined events.",
        keyPoints: [
          "Mean = total ÷ how many values. Median = middle value when ordered. Mode = most frequent.",
          "Range = largest − smallest. It measures spread.",
          "Probability = favourable outcomes ÷ total possible outcomes. It is always between 0 and 1.",
          "Probabilities of all outcomes in an event add up to 1.",
          "For two independent events (e.g. two coin flips), multiply the probabilities.",
        ],
        formulas: ["Mean = total ÷ count", "Probability = favourable ÷ total"],
        example: {
          question: "Find the mean of 4, 6, 8, 10 and 12.",
          working: ["Total = 4 + 6 + 8 + 10 + 12 = 40", "Mean = 40 ÷ 5"],
          answer: "8",
        },
        quiz: [
          { q: "What is the median of 3, 7, 9, 15?", options: ["7", "9", "8", "11"], answer: 2, explanation: "Middle two are 7 and 9; median = (7+9)/2 = 8." },
          { q: "A bag has 3 red and 7 blue balls. P(red) = ?", options: ["3/7", "7/10", "3/10", "1/3"], answer: 2, explanation: "3 favourable out of 10 total = 3/10." },
          { q: "What is the probability of two heads when flipping a fair coin twice?", options: ["1/2", "1/4", "3/4", "1"], answer: 1, explanation: "Independent events: ½ × ½ = ¼." },
        ],
      },
    ],
  },
  {
    id: "igcse-cs",
    board: "IGCSE",
    name: "Computer Science",
    code: "Cambridge 0478",
    icon: "cs",
    color: "#bdbdbd",
    description: "Data representation, algorithms, programming, logic and computer systems — original guided practice.",
    topics: [
      {
        id: "cs-data",
        title: "Data representation",
        summary: "Binary, denary, hexadecimal, text and sound representation.",
        keyPoints: [
          "Denary is base 10; binary is base 2 and uses only 0 and 1. Each binary column is a power of two.",
          "To convert binary to denary, add the column values where the digit is 1. For example, 1011 = 8 + 2 + 1 = 11.",
          "Hexadecimal is base 16 and uses 0–9 then A–F. One hex digit represents exactly four binary digits.",
          "Character sets map characters to numeric codes. A larger character set can represent more characters but usually needs more bits per character.",
          "Bitmap image size depends on width × height × colour depth. Sound size depends on sample rate × duration × bit depth × channels.",
        ],
        formulas: ["Bitmap bits = width × height × colour depth", "Sound bits = sample rate × seconds × bit depth × channels"],
        example: {
          question: "Convert binary 1101 to denary.",
          working: ["Column values are 8, 4, 2 and 1", "The 8, 4 and 1 columns contain 1", "8 + 4 + 1 = 13"],
          answer: "13",
        },
        quiz: [
          { q: "What is binary 1010 in denary?", options: ["8", "10", "12", "1010"], answer: 1, explanation: "The 8 and 2 columns are set: 8 + 2 = 10." },
          { q: "Which hex digit represents denary 15?", options: ["E", "F", "15", "G"], answer: 1, explanation: "Hex uses A = 10 through F = 15, so 15 is F." },
          { q: "A 4-bit unsigned binary number can represent how many different values?", options: ["4", "8", "16", "32"], answer: 2, explanation: "2⁴ = 16 values, normally 0 to 15." },
        ],
      },
      {
        id: "cs-algorithms",
        title: "Algorithms & flowcharts",
        summary: "Decomposition, sequence, selection, iteration and trace tables.",
        keyPoints: [
          "An algorithm is a precise, finite sequence of instructions for solving a problem.",
          "Decomposition breaks a problem into smaller sub-problems that are easier to solve and test.",
          "Selection chooses a path using a condition; iteration repeats instructions while a condition or count requires it.",
          "A trace table records variable values after each step, making logic errors easier to locate.",
          "Linear search checks items one by one; binary search repeatedly halves a sorted list and therefore needs ordered data.",
        ],
        formulas: ["Binary search requirement: sorted data", "Iteration count = number of times the loop body runs"],
        example: {
          question: "How many times does this loop output a value? FOR count ← 1 TO 4: OUTPUT count NEXT count",
          working: ["count takes 1, 2, 3 and 4", "The loop body runs once for each value"],
          answer: "4 times",
        },
        quiz: [
          { q: "Why must data be sorted before a binary search?", options: ["It makes the file smaller", "It allows half the data to be discarded safely", "It removes duplicates", "It converts text to numbers"], answer: 1, explanation: "The middle value tells the algorithm which half can contain the target only when the data is ordered." },
          { q: "Which construct repeats instructions?", options: ["Selection", "Sequence", "Iteration", "Declaration"], answer: 2, explanation: "Iteration is repetition, usually implemented with FOR, WHILE or REPEAT loops." },
          { q: "What is the main purpose of a trace table?", options: ["Store files permanently", "Track variable values step by step", "Compile source code", "Encrypt data"], answer: 1, explanation: "A trace table exposes how values change during an algorithm." },
        ],
      },
      {
        id: "cs-programming",
        title: "Programming fundamentals",
        summary: "Variables, data types, operators, sequence and robust program design.",
        keyPoints: [
          "A variable is a named storage location whose value can change while a program runs.",
          "Common data types include integer, real/float, character, string and Boolean.",
          "Assignment stores a value; comparison tests a relationship and produces true or false.",
          "Input should be validated for type and range before it is trusted by the program.",
          "Procedures and functions support decomposition. A function normally returns a value; a procedure performs an action.",
        ],
        formulas: ["Assignment: variable ← expression", "Boolean result: TRUE or FALSE"],
        example: {
          question: "A program needs a whole-number age. Which data type is most suitable?",
          working: ["Age is entered as a whole number", "An integer stores whole numbers without a fractional part"],
          answer: "Integer",
        },
        quiz: [
          { q: "Which value has Boolean data type?", options: ["42", "TRUE", "\"Hello\"", "3.14"], answer: 1, explanation: "A Boolean value can only be true or false." },
          { q: "What does x ← x + 1 do?", options: ["Checks whether x equals 1", "Adds 1 to x and stores the result in x", "Creates a constant named x", "Outputs x + 1 without changing x"], answer: 1, explanation: "The right-hand expression is evaluated first, then assigned back to x." },
          { q: "Why validate an age input as 0–120?", options: ["To make the font larger", "To reject unreasonable values before processing", "To store it as a string", "To guarantee the answer is correct"], answer: 1, explanation: "Range validation catches impossible or implausible values, though it cannot prove every valid value is truthful." },
        ],
      },
      {
        id: "cs-logic",
        title: "Boolean logic",
        summary: "NOT, AND, OR and truth tables for digital decision-making.",
        keyPoints: [
          "NOT inverts one Boolean input: NOT TRUE is FALSE.",
          "AND outputs TRUE only when both inputs are TRUE.",
          "OR outputs TRUE when at least one input is TRUE; it is inclusive OR.",
          "A truth table lists every input combination and the resulting output, making a logic circuit verifiable.",
          "Two expressions are equivalent when they produce the same output for every possible input combination.",
        ],
        formulas: ["Two inputs → 4 truth-table rows", "n inputs → 2ⁿ input combinations"],
        example: {
          question: "Evaluate TRUE AND (FALSE OR TRUE).",
          working: ["FALSE OR TRUE = TRUE", "TRUE AND TRUE = TRUE"],
          answer: "TRUE",
        },
        quiz: [
          { q: "When does A AND B output TRUE?", options: ["When either input is TRUE", "Only when A = TRUE and B = TRUE", "Only when both inputs are FALSE", "Whenever A is TRUE"], answer: 1, explanation: "AND requires both inputs to be true." },
          { q: "What is NOT FALSE?", options: ["FALSE", "TRUE", "0", "Undefined"], answer: 1, explanation: "NOT reverses the input, so NOT FALSE is TRUE." },
          { q: "How many input rows does a three-input truth table need?", options: ["3", "6", "8", "9"], answer: 2, explanation: "Three inputs have 2³ = 8 combinations." },
        ],
      },
      {
        id: "cs-systems",
        title: "Computer systems",
        summary: "CPU components, memory, storage and system software.",
        keyPoints: [
          "The CPU fetches, decodes and executes instructions using the control unit, ALU and registers.",
          "RAM is volatile working memory; ROM retains essential start-up instructions without power.",
          "Cache is small, fast memory close to the CPU; more cache can reduce average memory access time.",
          "Secondary storage is non-volatile and keeps files long term. SSDs have no moving mechanical read/write parts.",
          "System software manages hardware and provides a platform; application software helps a user complete a task.",
        ],
        formulas: ["Fetch → Decode → Execute", "Clock speed = cycles per second"],
        example: {
          question: "Why does a computer need RAM as well as secondary storage?",
          working: ["Programs and data must be loaded for the CPU to use them", "RAM provides fast working access", "Secondary storage retains them when power is off"],
          answer: "RAM supports active work; secondary storage provides persistent storage.",
        },
        quiz: [
          { q: "Which CPU component performs calculations and logical comparisons?", options: ["Control unit", "ALU", "RAM", "Hard disk"], answer: 1, explanation: "The arithmetic logic unit performs arithmetic and logical operations." },
          { q: "Which memory loses its contents when power is removed?", options: ["RAM", "ROM", "SSD", "Optical disc"], answer: 0, explanation: "RAM is volatile working memory." },
          { q: "Which is an example of application software?", options: ["Device driver", "Operating system kernel", "Word processor", "BIOS"], answer: 2, explanation: "A word processor helps the user complete a document task." },
        ],
      },
    ],
  },
  {
    id: "igcse-physics",
    board: "IGCSE",
    name: "Physics",
    code: "Cambridge 0625",
    icon: "physics",
    color: "#a3a3a3",
    description: "Motion, forces, energy, electricity and waves — with the key equations you must know.",
    topics: [
      {
        id: "p-motion",
        title: "Motion & forces",
        summary: "Speed, acceleration, resultant forces and Newton's laws.",
        keyPoints: [
          "Speed = distance ÷ time. Average speed uses total distance ÷ total time.",
          "Acceleration = change in velocity ÷ time taken.",
          "Resultant force: forces in opposite directions subtract; balanced forces give zero resultant and no change in motion.",
          "Newton's second law: Force = mass × acceleration (F = ma).",
          "Friction and air resistance oppose motion — a driving force must overcome them to keep moving at steady speed.",
        ],
        formulas: ["Speed = distance ÷ time", "F = m × a", "Acceleration = Δvelocity ÷ time"],
        example: {
          question: "A car travels 120 km in 1.5 hours. What is its average speed?",
          working: ["Speed = 120 ÷ 1.5"],
          answer: "80 km/h",
        },
        quiz: [
          { q: "A cyclist covers 60 m in 10 s. Speed = ?", options: ["6 m/s", "600 m/s", "0.6 m/s", "60 m/s"], answer: 0, explanation: "60 ÷ 10 = 6 m/s." },
          { q: "What force accelerates a 2 kg mass at 3 m/s²?", options: ["1.5 N", "6 N", "5 N", "0.7 N"], answer: 1, explanation: "F = ma = 2 × 3 = 6 N." },
          { q: "If the forces on an object are balanced, the object…", options: ["must be stationary", "keeps moving at constant velocity", "accelerates", "slows down"], answer: 1, explanation: "Zero resultant force means no acceleration — velocity stays the same (which may be zero)." },
        ],
      },
      {
        id: "p-energy",
        title: "Energy & electricity basics",
        summary: "Kinetic and gravitational energy, efficiency and electrical power.",
        keyPoints: [
          "Kinetic energy KE = ½mv² — doubling speed quadruples KE.",
          "Gravitational potential energy GPE = mgh (g ≈ 10 N/kg in IGCSE calcs).",
          "Efficiency = useful energy out ÷ total energy in × 100%. No machine is 100% efficient.",
          "Electrical power P = V × I. Energy transferred E = P × t.",
          "Energy is transferred, not created or destroyed — it spreads out to the surroundings.",
        ],
        formulas: ["KE = ½mv²", "GPE = mgh", "P = V × I", "Efficiency = useful ÷ total × 100%"],
        example: {
          question: "Calculate the kinetic energy of a 2 kg object moving at 10 m/s.",
          working: ["KE = ½ × 2 × 10² = ½ × 2 × 100"],
          answer: "100 J",
        },
        quiz: [
          { q: "GPE of a 5 kg mass lifted 2 m (g = 10 N/kg) = ?", options: ["10 J", "50 J", "100 J", "25 J"], answer: 2, explanation: "mgh = 5 × 10 × 2 = 100 J." },
          { q: "A motor uses 50 J and produces 15 J of useful work. Efficiency = ?", options: ["15%", "30%", "35%", "70%"], answer: 1, explanation: "15 ÷ 50 × 100 = 30%." },
          { q: "Power of a device at 12 V drawing 2 A = ?", options: ["6 W", "14 W", "24 W", "10 W"], answer: 2, explanation: "P = VI = 12 × 2 = 24 W." },
        ],
      },
      {
        id: "p-electricity",
        title: "Electricity & circuits",
        summary: "Voltage, current, resistance, series vs parallel circuits and charge.",
        keyPoints: [
          "Ohm's law: V = I × R. Voltage = current × resistance.",
          "In SERIES: same current everywhere; voltage is shared between components.",
          "In PARALLEL: same voltage across each branch; current splits between branches.",
          "Charge Q = I × t (current × time). Current is the rate of flow of charge.",
          "Resistance increases with temperature in a filament lamp; longer/thinner wires have more resistance.",
        ],
        formulas: ["V = I × R", "Q = I × t"],
        example: {
          question: "A resistor has 12 V across it and 3 A flows through it. Find its resistance.",
          working: ["V = IR → R = V ÷ I = 12 ÷ 3"],
          answer: "4 Ω",
        },
        quiz: [
          { q: "In a series circuit, what stays the same everywhere?", options: ["Voltage", "Current", "Resistance", "Power"], answer: 1, explanation: "Series components share the same current; voltage is divided." },
          { q: "Current of 2 A flows for 30 s. Charge transferred = ?", options: ["15 C", "32 C", "60 C", "0.5 C"], answer: 2, explanation: "Q = It = 2 × 30 = 60 C." },
          { q: "Two identical lamps are connected in parallel to a 6 V battery. Voltage across each lamp = ?", options: ["3 V", "6 V", "12 V", "0 V"], answer: 1, explanation: "Parallel branches each get the full supply voltage: 6 V." },
        ],
      },
      {
        id: "p-waves",
        title: "Waves & light",
        summary: "Wave speed, reflection, refraction and the electromagnetic spectrum.",
        keyPoints: [
          "Wave speed v = frequency × wavelength (v = fλ). Frequency is in hertz (Hz).",
          "Reflection: angle of incidence = angle of reflection, measured from the normal.",
          "Refraction: light bends towards the normal entering a denser medium, away leaving it.",
          "EM spectrum in order: radio, microwave, infrared, visible, ultraviolet, X-ray, gamma. All travel at light speed in vacuum.",
          "Ultrasound echoes are used to measure distances (e.g. depth of the sea, baby scans).",
        ],
        formulas: ["v = f × λ"],
        example: {
          question: "A wave has frequency 20 Hz and wavelength 5 m. Find its speed.",
          working: ["v = fλ = 20 × 5"],
          answer: "100 m/s",
        },
        quiz: [
          { q: "A wave moves 2 m wavelength at 50 Hz. Speed = ?", options: ["25 m/s", "100 m/s", "52 m/s", "0.04 m/s"], answer: 1, explanation: "v = fλ = 50 × 2 = 100 m/s." },
          { q: "Light hits a mirror at 30° to the normal. Reflection angle = ?", options: ["60°", "30°", "90°", "0°"], answer: 1, explanation: "Angle of reflection equals angle of incidence: 30°." },
          { q: "Which is the correct order in the EM spectrum?", options: ["Gamma → radio → visible", "Radio → microwave → infrared → visible", "Visible → infrared → microwave", "Ultraviolet → visible → X-ray"], answer: 1, explanation: "Radio, microwave, infrared, visible, ultraviolet, X-ray, gamma." },
        ],
      },
    ],
  },
  {
    id: "igcse-chemistry",
    board: "IGCSE",
    name: "Chemistry",
    code: "Cambridge 0620",
    icon: "chemistry",
    color: "#8c8c8c",
    description: "Atoms, bonding, acids and organic chemistry — the IGCSE chemistry core.",
    topics: [
      {
        id: "c-atoms",
        title: "Atomic structure & the periodic table",
        summary: "Protons, neutrons, electrons, isotopes and electron shells.",
        keyPoints: [
          "Proton = +1 charge, in the nucleus. Neutron = neutral, in the nucleus. Electron = −1, in shells around it.",
          "Atomic number = number of protons. Mass number = protons + neutrons.",
          "Isotopes: same element (same protons), different neutrons — so different mass numbers.",
          "Electron shells fill in order: 2, then 8, then 8… The outer shell decides reactivity.",
          "In the periodic table, groups are columns (similar reactions) and periods are rows (number of shells).",
        ],
        formulas: ["Neutrons = mass number − atomic number"],
        example: {
          question: "Carbon-12 has atomic number 6. How many protons, neutrons and electrons?",
          working: ["Protons = atomic number = 6", "Neutrons = 12 − 6 = 6", "Electrons = protons = 6 (neutral atom)"],
          answer: "6 protons, 6 neutrons, 6 electrons",
        },
        quiz: [
          { q: "Oxygen-16 (atomic number 8) has how many neutrons?", options: ["6", "8", "16", "24"], answer: 1, explanation: "16 − 8 = 8 neutrons." },
          { q: "What is the electron arrangement of sodium (atomic number 11)?", options: ["2,8,1", "2,9", "11", "2,8,2"], answer: 0, explanation: "Shells fill 2, 8, then 1 in the third shell: 2,8,1." },
          { q: "Isotopes of an element have…", options: ["different protons", "different neutrons", "different charges", "different elements"], answer: 1, explanation: "Isotopes: same protons, different neutrons." },
        ],
      },
      {
        id: "c-bonding",
        title: "Bonding & structure",
        summary: "Ionic, covalent and metallic bonding — and why structures have their properties.",
        keyPoints: [
          "Ionic bonding: metal loses electrons to a non-metal, forming oppositely charged ions in a giant lattice (e.g. NaCl). High melting point, conduct when molten/aqueous.",
          "Covalent bonding: atoms SHARE pairs of electrons (e.g. CH₄, H₂O). Often low melting points.",
          "Metallic bonding: positive metal ions in a sea of delocalised electrons — explains conductivity and malleability.",
          "Diamond: giant covalent, each carbon bonded to 4 others — very hard, high melting point.",
          "Graphite: layers of carbon rings; layers slide (soft) and delocalised electrons conduct electricity.",
        ],
        formulas: ["Ionic: transfer of electrons", "Covalent: sharing of electrons"],
        example: {
          question: "Is sodium chloride ionic or covalent? Why does it conduct electricity when molten but not when solid?",
          working: ["NaCl is ionic: sodium (metal) transfers an electron to chlorine (non-metal).", "Molten/aqueous: ions are free to move and carry charge.", "Solid: ions locked in place, cannot move."],
          answer: "Ionic — conduction needs free-moving ions, present only when molten or dissolved.",
        },
        quiz: [
          { q: "Methane (CH₄) has which type of bonding?", options: ["Ionic", "Metallic", "Covalent", "No bonding"], answer: 2, explanation: "Carbon and hydrogen share electron pairs: covalent." },
          { q: "Why do metals conduct electricity?", options: ["They have many protons", "Delocalised electrons move freely", "They are magnetic", "Ions move in the solid"], answer: 1, explanation: "The sea of delocalised electrons carries charge through the metal." },
          { q: "Which structure explains why diamond is very hard?", options: ["Simple molecules", "Giant covalent lattice", "Ionic lattice", "Layers of ions"], answer: 1, explanation: "Each carbon is covalently bonded to four others in a rigid giant lattice." },
        ],
      },
      {
        id: "c-acids",
        title: "Acids, bases & salts",
        summary: "pH scale, neutralisation, indicators and the reactivity series.",
        keyPoints: [
          "pH scale: below 7 = acidic, 7 = neutral, above 7 = alkaline.",
          "Neutralisation: acid + base → salt + water. E.g. HCl + NaOH → NaCl + H₂O.",
          "Indicators change colour with pH: litmus is red in acid, blue in alkali; universal indicator gives a range of colours.",
          "Reactivity series: potassium … sodium … calcium, magnesium, zinc, iron, copper … silver, gold. More reactive metals displace less reactive ones from compounds.",
          "Electrolysis uses electricity to split electrolytes; positive ions move to the negative electrode (cathode).",
        ],
        formulas: ["Acid + base → salt + water"],
        example: {
          question: "Write the word equation for hydrochloric acid reacting with sodium hydroxide.",
          working: ["Acid + base → salt + water", "Hydrochloric acid + sodium hydroxide → sodium chloride + water"],
          answer: "HCl + NaOH → NaCl + H₂O",
        },
        quiz: [
          { q: "A solution has pH 3. It is…", options: ["alkaline", "neutral", "acidic", "a salt"], answer: 2, explanation: "pH below 7 means acidic." },
          { q: "In neutralisation, the two products besides the salt are…", options: ["hydrogen and oxygen", "water and a gas", "water only (plus salt)", "carbon dioxide and water"], answer: 2, explanation: "Acid + base → salt + water." },
          { q: "Zinc is added to copper sulfate solution. What happens?", options: ["Nothing", "Zinc displaces copper (more reactive)", "Copper displaces zinc", "A gas is always produced"], answer: 1, explanation: "Zinc sits above copper in the reactivity series, so it displaces copper." },
        ],
      },
      {
        id: "c-organic",
        title: "Organic chemistry & energy",
        summary: "Hydrocarbons, alkanes, combustion and fractional distillation.",
        keyPoints: [
          "Hydrocarbons contain only carbon and hydrogen.",
          "Alkanes are saturated hydrocarbons: general formula CₙH₂ₙ₊₂ (methane CH₄, ethane C₂H₆, propane C₃H₈).",
          "Complete combustion of hydrocarbons produces carbon dioxide + water.",
          "Fractional distillation separates crude oil fractions by boiling point (chain length).",
          "Exothermic reactions release energy to surroundings (combustion); endothermic reactions take in energy (photosynthesis).",
        ],
        formulas: ["Alkanes: CₙH₂ₙ₊₂", "Combustion: hydrocarbon + O₂ → CO₂ + H₂O"],
        example: {
          question: "Write the formula of the alkane with 3 carbon atoms, and its complete combustion products.",
          working: ["Alkane formula CₙH₂ₙ₊₂ with n=3 → C₃H₈ (propane)", "Combustion: C₃H₈ + O₂ → CO₂ + H₂O"],
          answer: "C₃H₈; products are carbon dioxide and water",
        },
        quiz: [
          { q: "Which formula is an alkane?", options: ["C₂H₄", "CH₄", "C₂H₂", "CO₂"], answer: 1, explanation: "CH₄ fits CₙH₂ₙ₊₂ (n=1 → H₄). C₂H₄ is an alkene." },
          { q: "Complete combustion of methane produces…", options: ["CO + H₂O", "CO₂ + H₂O", "C + H₂O", "CO₂ + H₂"], answer: 1, explanation: "Hydrocarbon + oxygen → carbon dioxide + water." },
          { q: "Fractional distillation separates oil fractions by…", options: ["colour", "density of the container", "boiling point", "magnetic attraction"], answer: 2, explanation: "Fractions vaporise/condense at different temperatures." },
        ],
      },
    ],
  },

  /* ================= GED ================= */
  {
    id: "ged-maths",
    board: "GED",
    name: "Mathematical Reasoning",
    code: "GED · Maths",
    icon: "math",
    color: "#737373",
    description: "Number sense, algebra, geometry and data analysis in GED word-problem style.",
    topics: [
      {
        id: "g-fractions",
        title: "Fractions, decimals & percents",
        summary: "GED loves real-world word problems: discounts, tips, rates and conversions.",
        keyPoints: [
          "Add/subtract fractions with a common denominator first: ½ + ⅓ = 3/6 + 2/6 = 5/6.",
          "Percent of a number: convert % to a decimal (divide by 100) and multiply.",
          "Percent change = (new − old) ÷ old × 100. A drop from 50 to 40 is a 20% decrease.",
          "Unit rate: divide to get 'per 1' (e.g. $12 for 4 items = $3 per item).",
          "Multiply fractions straight across; divide by flipping the second fraction and multiplying.",
        ],
        formulas: ["% of a number = decimal × number", "% change = (new − old) ÷ old × 100"],
        example: {
          question: "A $96 jacket is discounted by 25%. What is the sale price?",
          working: ["25% of 96 = 0.25 × 96 = $24 discount", "Sale price = 96 − 24"],
          answer: "$72",
        },
        quiz: [
          { q: "What is 20% of 150?", options: ["20", "30", "35", "15"], answer: 1, explanation: "0.20 × 150 = 30." },
          { q: "½ + ⅓ = ?", options: ["2/5", "5/6", "3/5", "1/6"], answer: 1, explanation: "Common denominator 6: 3/6 + 2/6 = 5/6." },
          { q: "A price rises from $40 to $50. Percent increase = ?", options: ["10%", "20%", "25%", "50%"], answer: 2, explanation: "(50−40)/40 × 100 = 25%." },
        ],
      },
      {
        id: "g-algebra",
        title: "Algebra & linear equations",
        summary: "Translating words to equations, solving, and slope-intercept form y = mx + b.",
        keyPoints: [
          "Translate words: 'twice a number' = 2x; '5 more than a number' = x + 5; 'is' usually means =.",
          "Solve by inverse operations on BOTH sides, keeping the equation balanced.",
          "y = mx + b: m is the slope (steepness), b is the y-intercept (where the line crosses the y-axis).",
          "Slope = rise ÷ run = (change in y) ÷ (change in x) between two points.",
          "A negative slope falls left-to-right; slope 0 is horizontal; undefined slope is vertical.",
        ],
        formulas: ["y = mx + b", "Slope = Δy ÷ Δx"],
        example: {
          question: "Find the slope of the line through (2, 3) and (6, 11).",
          working: ["Slope = (11 − 3) ÷ (6 − 2) = 8 ÷ 4"],
          answer: "Slope = 2",
        },
        quiz: [
          { q: "Solve 4x = 28.", options: ["x = 6", "x = 7", "x = 8", "x = 24"], answer: 1, explanation: "Divide both sides by 4: x = 7." },
          { q: "In y = 3x − 5, what is the y-intercept?", options: ["3", "−5", "x", "8"], answer: 1, explanation: "b = −5, the value when x = 0." },
          { q: "“7 less than twice a number is 15” becomes…", options: ["7 − 2x = 15", "2x − 7 = 15", "2(x − 7) = 15", "x − 7 = 15"], answer: 1, explanation: "Twice a number (2x), less 7, equals 15: 2x − 7 = 15." },
        ],
      },
      {
        id: "g-geometry",
        title: "Geometry & measurement",
        summary: "Area, perimeter, volume, Pythagoras and unit conversions — GED favourites.",
        keyPoints: [
          "Area: rectangle = l×w; triangle = ½×b×h; circle = πr². Perimeter = distance around the edge.",
          "Volume: box = l×w×h; cylinder = πr²h.",
          "Pythagoras a² + b² = c² finds a missing side of a right triangle (ladders, diagonals, shortcuts).",
          "Watch units: convert feet↔inches (×12), metres↔cm (×100), kg↔g (×1000) before calculating.",
          "π ≈ 3.14 on GED unless the problem says otherwise.",
        ],
        formulas: ["Triangle area = ½ × base × height", "Cylinder volume = πr²h"],
        example: {
          question: "Find the volume of a cylinder with radius 3 cm and height 10 cm. (π ≈ 3.14)",
          working: ["V = πr²h = 3.14 × 3² × 10 = 3.14 × 9 × 10"],
          answer: "≈ 282.6 cm³",
        },
        quiz: [
          { q: "Area of a triangle with base 10 and height 6 = ?", options: ["60", "30", "16", "36"], answer: 1, explanation: "½ × 10 × 6 = 30." },
          { q: "How many inches are in 2.5 feet?", options: ["25", "30", "20", "36"], answer: 1, explanation: "2.5 × 12 = 30 inches." },
          { q: "A 6 m and 8 m leg right triangle — hypotenuse = ?", options: ["10 m", "14 m", "12 m", "9 m"], answer: 0, explanation: "√(36+64) = √100 = 10 m." },
        ],
      },
      {
        id: "g-data",
        title: "Data, statistics & probability",
        summary: "Reading tables and graphs, averages, and simple probability — heavy on the GED.",
        keyPoints: [
          "Mean: add all, divide by count. Median: middle value (ordered). Mode: most common. Range: max − min.",
          "On a bar/line graph, find the axis values carefully — GED hides errors in scales and units.",
          "Probability = favourable ÷ total. 'At least one' problems: use 1 − P(none).",
          "Two independent events: multiply probabilities (coin then coin, draw with replacement).",
          "Percentages in graphs: a sector of a pie chart with angle θ is θ/360 of the total.",
        ],
        formulas: ["Probability = favourable ÷ total", "P(at least one) = 1 − P(none)"],
        example: {
          question: "Find the median of 3, 7, 9, 15.",
          working: ["Ordered already. Two middle values: 7 and 9.", "Median = (7 + 9) ÷ 2"],
          answer: "8",
        },
        quiz: [
          { q: "Mean of 10, 20, 30 = ?", options: ["10", "20", "30", "60"], answer: 1, explanation: "60 ÷ 3 = 20." },
          { q: "A die is rolled once. P(even number) = ?", options: ["1/6", "1/3", "1/2", "2/3"], answer: 2, explanation: "3 favourable (2,4,6) out of 6 = ½." },
          { q: "Range of 4, 9, 2, 7 = ?", options: ["5", "7", "9", "2"], answer: 1, explanation: "Max 9 − min 2 = 7." },
        ],
      },
    ],
  },
  {
    id: "ged-science",
    board: "GED",
    name: "Science",
    code: "GED · Science",
    icon: "science",
    color: "#bdbdbd",
    description: "Life, physical and earth science plus how experiments and graphs work.",
    topics: [
      {
        id: "gs-life",
        title: "Life science: cells, DNA & ecosystems",
        summary: "Cell parts, photosynthesis/respiration, genetics and food chains.",
        keyPoints: [
          "Mitochondria release energy (respiration); chloroplasts do photosynthesis in plants; the nucleus holds DNA.",
          "Photosynthesis: carbon dioxide + water → glucose + oxygen (needs sunlight + chlorophyll).",
          "Respiration is the reverse: glucose + oxygen → carbon dioxide + water + energy.",
          "DNA carries genetic instructions; genes are sections of DNA that code for traits.",
          "In food chains, producers (plants) → consumers → decomposers recycle nutrients.",
        ],
        formulas: ["Photosynthesis: CO₂ + H₂O → glucose + O₂"],
        example: {
          question: "Which organelle is known as the 'powerhouse of the cell' and why?",
          working: ["Mitochondria perform aerobic respiration.", "Respiration releases usable energy (ATP) from glucose."],
          answer: "Mitochondria — they release energy from glucose during respiration.",
        },
        quiz: [
          { q: "Which part of the cell contains DNA?", options: ["Cell membrane", "Nucleus", "Cytoplasm", "Ribosome"], answer: 1, explanation: "The nucleus holds the cell's DNA." },
          { q: "Plants are called producers because they…", options: ["eat other organisms", "make their own food by photosynthesis", "break down dead matter", "produce oxygen only"], answer: 1, explanation: "Producers make glucose via photosynthesis, forming the base of food chains." },
          { q: "Respiration uses glucose + oxygen to produce…", options: ["oxygen + water", "carbon dioxide + water + energy", "glucose + carbon dioxide", "energy only"], answer: 1, explanation: "Aerobic respiration: glucose + O₂ → CO₂ + H₂O + energy." },
        ],
      },
      {
        id: "gs-physical",
        title: "Physical science: forces, energy & matter",
        summary: "Newton's laws, kinetic/potential energy, circuits and acids/bases.",
        keyPoints: [
          "Newton 1: objects stay at rest or keep moving unless a force acts. Newton 2: F = ma. Newton 3: every action has an equal opposite reaction.",
          "Kinetic energy depends on speed (faster = much more KE); potential energy is stored energy (height, stretched springs).",
          "Electric current flows when there is a complete circuit and a voltage; insulators (rubber, wood) block it, conductors (copper) allow it.",
          "Acids have pH < 7 and taste sour; bases/alkalis have pH > 7 and feel slippery. Neutralisation makes a salt + water.",
          "Heat transfer: conduction (solids), convection (fluids), radiation (infrared waves, works through vacuum).",
        ],
        formulas: ["F = ma", "KE = ½mv²"],
        example: {
          question: "A 4 kg object accelerates at 2.5 m/s². What net force acts on it?",
          working: ["F = ma = 4 × 2.5"],
          answer: "10 N",
        },
        quiz: [
          { q: "A rocket pushes gas down; the gas pushes the rocket up. This is Newton's…", options: ["first law", "second law", "third law", "law of gravitation"], answer: 2, explanation: "Equal and opposite action-reaction pairs: third law." },
          { q: "Which material is an electrical insulator?", options: ["Copper", "Aluminium", "Rubber", "Salt water"], answer: 2, explanation: "Rubber blocks current; the others conduct." },
          { q: "A solution with pH 9 is…", options: ["strongly acidic", "neutral", "alkaline", "pure water"], answer: 2, explanation: "pH above 7 is alkaline/basic." },
        ],
      },
      {
        id: "gs-earth",
        title: "Earth & space science",
        summary: "Earth's layers, plate tectonics, the water cycle and seasons.",
        keyPoints: [
          "Earth layers: crust (thin, solid), mantle (slow-moving rock), core (iron/nickel, very hot).",
          "Plate tectonics: plates move slowly; collisions cause mountains/volcanoes, sliding causes earthquakes.",
          "Water cycle: evaporation → condensation (clouds) → precipitation → collection/runoff.",
          "Seasons are caused by Earth's axial tilt (23.5°) toward/away from the Sun — NOT by distance.",
          "Moon phases come from the changing Sun-Earth-Moon geometry over about 29.5 days.",
        ],
        formulas: ["Seasons ← axial tilt, not distance"],
        example: {
          question: "Why is it summer in the northern hemisphere in June?",
          working: ["Earth's axis tilts ~23.5°.", "In June the northern hemisphere tilts TOWARD the Sun: more direct sunlight + longer days."],
          answer: "Axial tilt toward the Sun gives stronger, longer sunlight.",
        },
        quiz: [
          { q: "The main cause of seasons is…", options: ["Earth being closer to the Sun", "axial tilt of Earth", "Moon phases", "ocean currents"], answer: 1, explanation: "Tilt changes sunlight angle and day length through the year." },
          { q: "Earthquakes usually occur…", options: ["in the core", "at plate boundaries", "in the oceans only", "where mountains are tallest"], answer: 1, explanation: "Moving plates grind and suddenly slip at boundaries." },
          { q: "In the water cycle, clouds form when water vapour…", options: ["evaporates", "condenses", "freezes only", "is collected"], answer: 1, explanation: "Cooling vapour condenses into tiny droplets — clouds." },
        ],
      },
      {
        id: "gs-method",
        title: "Scientific method & data",
        summary: "Hypotheses, variables, controls and reading experimental graphs.",
        keyPoints: [
          "Independent variable: what you change. Dependent variable: what you measure (responds). Control: kept constant.",
          "A hypothesis is a testable prediction: 'If… then… because…'.",
          "A control group gets no treatment, so results can be compared fairly.",
          "Line graphs show change over time; bar graphs compare categories. Always check axes and units.",
          "Repeat trials and average results to reduce errors and spot anomalies.",
        ],
        formulas: ["Independent → changed by scientist", "Dependent → measured response"],
        example: {
          question: "A student tests how fertilizer affects plant growth. Plant height is the…?",
          working: ["Fertilizer amount is changed → independent variable.", "Height is measured → dependent variable."],
          answer: "Dependent variable",
        },
        quiz: [
          { q: "The variable that responds to changes is the…", options: ["independent variable", "dependent variable", "control variable", "constant"], answer: 1, explanation: "Dependent = measured outcome." },
          { q: "Why use a control group?", options: ["To save time", "As a baseline for comparison", "To change the variable", "To repeat results"], answer: 1, explanation: "Comparison shows the treatment actually caused the effect." },
          { q: "Best graph for temperature measured every hour for a day?", options: ["Pie chart", "Bar graph", "Line graph", "Pictograph"], answer: 2, explanation: "Line graphs show continuous change over time." },
        ],
      },
    ],
  },
  {
    id: "ged-rla",
    board: "GED",
    name: "Reasoning Through Language Arts",
    code: "GED · RLA",
    icon: "language",
    color: "#969696",
    description: "Main idea, inference, text structure and evaluating arguments — reading skills the GED tests most.",
    topics: [
      {
        id: "gr-main",
        title: "Main idea & supporting details",
        summary: "Finding the central point and the evidence that supports it.",
        keyPoints: [
          "The main idea is what the whole passage is mostly about — not just the first sentence.",
          "Supporting details are facts/examples that prove the main idea; details alone are not the main idea.",
          "Test trick: eliminate choices that are too broad, too narrow, or only true of one paragraph.",
          "Look for repeated key words and the topic sentence of each paragraph.",
          "A summary must cover the whole text fairly, without adding your own opinion.",
        ],
        formulas: ["Main idea = topic + author's point about it"],
        example: {
          question: "Passage: 'Regular exercise strengthens the heart, lowers stress, and improves sleep. Doctors therefore recommend 30 minutes a day.' What is the main idea?",
          working: ["Repeated theme: benefits of exercise.", "Each sentence gives a different benefit — details, not the main idea."],
          answer: "Exercise has wide-ranging health benefits and should be done daily.",
        },
        quiz: [
          { q: "Which is a supporting detail rather than a main idea?", options: ["Exercise is healthy", "Exercise lowers blood pressure", "People should exercise", "Health matters"], answer: 1, explanation: "One specific benefit is a detail supporting the broader main idea." },
          { q: "A good summary should…", options: ["copy the first sentence", "cover the whole passage in your own words", "give your opinion", "include every detail"], answer: 1, explanation: "Summaries condense the whole text accurately without opinion." },
          { q: "The best clue to the main idea is…", options: ["the longest paragraph", "repeated key words and topic sentences", "the final word", "the author's name"], answer: 1, explanation: "Repetition and topic sentences point to the central topic." },
        ],
      },
      {
        id: "gr-inference",
        title: "Inference & author's purpose",
        summary: "Reading between the lines: unstated meanings, purpose and tone.",
        keyPoints: [
          "An inference is a conclusion drawn from evidence in the text plus your reasoning — it is not directly stated.",
          "Author's purpose: to INFORM (facts), PERSUADE (convince), ENTERTAIN (story), or EXPLAIN (how/why).",
          "Tone clues: word choice (positive/negative), punctuation, and examples reveal attitude.",
          "Strong wrong answers on the GED go BEYOND the text — if it isn't supported, don't pick it.",
          "Check: 'Must this be true given the text?' If only 'maybe', it's too weak.",
        ],
        formulas: ["Inference = text evidence + logical step"],
        example: {
          question: "Text: 'Maya slammed the locker, grabbed her bag, and rushed past her friends without a word.' Best inference?",
          working: ["Actions show anger/upset.", "She avoids friends — she does not want to talk."],
          answer: "Maya is upset and doesn't want to talk to anyone.",
        },
        quiz: [
          { q: "An inference is…", options: ["copied from the text", "a conclusion supported by evidence in the text", "your personal opinion", "always stated directly"], answer: 1, explanation: "Inferences are reasoned conclusions from textual evidence." },
          { q: "An advertisement urging you to 'buy now before prices rise' has the purpose to…", options: ["inform", "entertain", "persuade", "explain"], answer: 2, explanation: "It tries to convince you to act — persuasion." },
          { q: "Which answer is safest for an inference question?", options: ["The most extreme option", "The option fully supported by the text", "The option you believe from experience", "The longest option"], answer: 1, explanation: "GED inference answers must be supported by the passage, not outside opinion." },
        ],
      },
      {
        id: "gr-structure",
        title: "Text structure & organisation",
        summary: "Cause/effect, compare/contrast, sequence and problem/solution signal words.",
        keyPoints: [
          "Cause & effect signals: because, therefore, as a result, consequently.",
          "Compare/contrast signals: however, similarly, in contrast, on the other hand.",
          "Sequence signals: first, next, finally, meanwhile.",
          "Problem/solution: a difficulty is described, then a fix is proposed.",
          "Knowing the structure helps you predict what kind of detail comes next — and answer 'why did the author…' questions.",
        ],
        formulas: ["Signal words reveal structure"],
        example: {
          question: "Passage: 'The factory closed. As a result, hundreds lost their jobs, and local shops soon struggled too.' Structure?",
          working: ["'As a result' signals consequence.", "Closing → job losses → struggling shops: a chain of effects."],
          answer: "Cause and effect",
        },
        quiz: [
          { q: "“First… next… finally…” signals which structure?", options: ["Compare/contrast", "Cause/effect", "Sequence", "Problem/solution"], answer: 2, explanation: "Ordering words show a sequence of steps/events." },
          { q: "“In contrast” signals…", options: ["cause", "comparison or contrast", "sequence", "conclusion"], answer: 1, explanation: "It introduces differences between two things." },
          { q: "A passage describes rising traffic, then proposes building a metro line. Structure = ?", options: ["Problem/solution", "Sequence", "Description only", "Cause/effect chain"], answer: 0, explanation: "Problem (traffic) followed by a proposed fix (metro)." },
        ],
      },
      {
        id: "gr-argument",
        title: "Evidence, arguments & bias",
        summary: "Claims, reasons, credibility and spotting biased or weak arguments.",
        keyPoints: [
          "Argument parts: CLAIM (position) + REASONS + EVIDENCE (facts, data, examples, expert quotes).",
          "Strong evidence is specific, relevant and from a credible source; weak evidence is vague or anecdotal.",
          "Loaded language ('corrupt', 'stupid', 'heroic') reveals bias even when facts are missing.",
          "Fallacies: attacking the person (ad hominem), jumping to conclusions, or 'everyone believes it so it's true'.",
          "A counterargument strengthens your case when you answer it fairly.",
        ],
        formulas: ["Claim + Reasons + Evidence = Argument"],
        example: {
          question: "Argument: 'School should start later because teens' sleep cycles shift at puberty, and a study of 3,000 students showed grades rose 12%.' Identify claim and evidence.",
          working: ["Claim: school should start later.", "Evidence: sleep-cycle science + study data (3,000 students, +12% grades)."],
          answer: "Claim = later start; evidence = research and grade data.",
        },
        quiz: [
          { q: "Which is the strongest evidence?", options: ["'Everyone knows…'", "A study of 3,000 students with data", "One person's story", "A celebrity's opinion"], answer: 1, explanation: "Large-scale data is specific and credible evidence." },
          { q: "Calling an opponent 'too stupid to understand' instead of answering their point is…", options: ["a counterargument", "ad hominem fallacy", "strong evidence", "a summary"], answer: 1, explanation: "Attacking the person, not the argument." },
          { q: "Loaded words in a text mainly reveal…", options: ["the main idea", "author bias/tone", "text structure", "the conclusion"], answer: 1, explanation: "Emotional word choice signals attitude and bias." },
        ],
      },
    ],
  },
];

export const ALL_TOPICS = SUBJECTS.flatMap((s) =>
  s.topics.map((t) => ({ subject: s, topic: t }))
);

export function subjectProgress(
  subject: Subject,
  completed: Record<string, boolean>
): number {
  if (!subject.topics.length) return 0;
  const done = subject.topics.filter((t) => completed[t.id]).length;
  return Math.round((done / subject.topics.length) * 100);
}
