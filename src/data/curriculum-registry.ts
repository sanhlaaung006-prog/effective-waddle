import { ALL_TOPICS, SUBJECTS, type ExamBoard, type Subject, type Topic } from "./curriculum";
import {
  SKILLS,
  SKILL_GRAPH_SCHEMA_VERSION,
  findSkill,
  skillsForTopic,
  validateSkillGraph,
  type SkillDefinition,
} from "../domain/learning/skills";
import type { PolicyDecisionRecord } from "../domain/learning/policy";

export type VerificationStatus = "verified" | "unverified" | "needs-review";
export type QuestionType =
  | "multiple-choice"
  | "multiple-select"
  | "true-false"
  | "numeric"
  | "short-text"
  | "matching"
  | "ordering";

export type AnswerVerification =
  | { kind: "option-text"; correctText: string }
  | { kind: "option-texts"; correctTexts: string[] }
  | { kind: "boolean"; correctAnswer: boolean }
  | { kind: "numeric"; value: number; tolerance: number; unit?: string }
  | { kind: "short-text"; acceptedAnswers: string[] }
  | { kind: "matching-pairs"; pairs: { prompt: string; option: string }[] }
  | { kind: "ordering"; order: number[] };

export interface SourceReference {
  title: string;
  url?: string;
  organization: string;
  syllabusYear?: number;
  retrievedAt?: string;
  verificationStatus: VerificationStatus;
}

/**
 * Compatibility view for older generator/export callers. The authoritative
 * model is SkillDefinition; these entries are generated from the authored
 * skill graph, never from topic.keyPoints.
 */
export interface LearningObjective {
  id: string;
  skillId: string;
  topicId: string;
  statement: string;
  order: number;
}

export interface CurriculumLesson {
  id: string;
  topicId: string;
  title: string;
  skillIds: string[];
  instructionalModel: "adaptive-v1";
}

export interface CurriculumUnit {
  id: string;
  title: string;
  topics: { id: string; title: string; skillIds: string[] }[];
}

export interface CurriculumPackage {
  schemaVersion: 1;
  id: string;
  qualification: ExamBoard;
  examinationBoard: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  syllabusYear: number | null;
  version: string;
  applicableExaminationPeriod: string | null;
  sourceReferences: SourceReference[];
  contentReviewStatus: VerificationStatus;
  authoringDecision: string;
  units: CurriculumUnit[];
}

export interface QuestionGenerationTrace {
  engine: string;
  seed: string;
  operators: string[];
  scenario?: string;
  baseQuestionId: string;
  sourceQuestionIds: string[];
}

interface QuestionBase {
  id: string;
  qualification: ExamBoard;
  subjectId: string;
  topicId: string;
  /** Stable authored skill target. */
  skillId: string;
  /** Legacy persisted field; new questions must not populate it. */
  objectiveId?: string;
  /** Task blueprint used by the adaptive policy. */
  blueprintId?: string;
  policyVersion?: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  prompt: string;
  explanation: string;
  hints: string[];
  estimatedSeconds: number;
  marks: number;
  sourceReferences: SourceReference[];
  verificationStatus: VerificationStatus;
  /** Independent answer contract checked before a generated item is published. */
  answerVerification?: AnswerVerification;
  /** Procedural variation audit trail; descriptive and never used as an answer key. */
  generationTrace?: QuestionGenerationTrace;
  /** Policy audit record attached when an adaptive session selects this item. */
  policyDecision?: PolicyDecisionRecord;
}

export interface MultipleChoiceQuestion extends QuestionBase {
  type: "multiple-choice";
  options: string[];
  correctIndex: number;
}

export interface MultipleSelectQuestion extends QuestionBase {
  type: "multiple-select";
  options: string[];
  correctIndices: number[];
}

export interface TrueFalseQuestion extends QuestionBase {
  type: "true-false";
  correctAnswer: boolean;
}

export interface NumericQuestion extends QuestionBase {
  type: "numeric";
  correctAnswer: number;
  tolerance: number;
  unit?: string;
  acceptedUnits?: string[];
}

export interface ShortTextQuestion extends QuestionBase {
  type: "short-text";
  acceptedAnswers: string[];
}

export interface MatchingQuestion extends QuestionBase {
  type: "matching";
  prompts: string[];
  options: string[];
  correctMatches: number[];
}

export interface OrderingQuestion extends QuestionBase {
  type: "ordering";
  items: string[];
  correctOrder: number[];
}

export type AssessmentQuestion =
  | MultipleChoiceQuestion
  | MultipleSelectQuestion
  | TrueFalseQuestion
  | NumericQuestion
  | ShortTextQuestion
  | MatchingQuestion
  | OrderingQuestion;

export type QuestionResponse =
  | { type: "multiple-choice"; index: number }
  | { type: "multiple-select"; indices: number[] }
  | { type: "true-false"; value: boolean }
  | { type: "numeric"; value: string }
  | { type: "short-text"; value: string }
  | { type: "matching"; matches: number[] }
  | { type: "ordering"; order: number[] };

const AUTHORING_DECISION =
  "Original explanations and questions authored for TutorTwin. Official syllabus alignment is pending document-level review.";

export function skillIdForAnchor(topicId: string, index: number): string {
  const skills = skillsForTopic(topicId);
  if (!skills.length) throw new Error(`No authored skills for ${topicId}`);
  return skills[Math.min(Math.max(0, index), skills.length - 1)].id;
}

/** @deprecated Use skillIdForAnchor or a direct stable skill ID. */
export function objectiveIdFor(topicId: string, index: number): string {
  return skillIdForAnchor(topicId, index);
}

export function questionIdFor(topicId: string, index: number): string {
  return `${topicId}-q-${index + 1}`;
}

function objectiveView(skill: SkillDefinition): LearningObjective {
  return {
    id: skill.id,
    skillId: skill.id,
    topicId: skill.topicId,
    statement: skill.performance,
    order: skillsForTopic(skill.topicId).findIndex((item) => item.id === skill.id),
  };
}

function packageFor(subject: Subject): CurriculumPackage {
  const topics = subject.topics.map((topic) => ({
    id: topic.id,
    title: topic.title,
    skillIds: skillsForTopic(topic.id).map((skill) => skill.id),
  }));

  return {
    schemaVersion: 1,
    id: `curriculum-${subject.id}-v1`,
    qualification: subject.board,
    examinationBoard: subject.board === "IGCSE" ? "Cambridge International" : "GED Testing Service",
    subjectId: subject.id,
    subjectName: subject.name,
    subjectCode: subject.code,
    syllabusYear: null,
    version: "authored-v1",
    applicableExaminationPeriod: null,
    sourceReferences: [],
    contentReviewStatus: "unverified",
    authoringDecision: AUTHORING_DECISION,
    units: [
      {
        id: `${subject.id}-unit-core`,
        title: "Skill graph",
        topics,
      },
    ],
  };
}

export const CURRICULUM_PACKAGES: CurriculumPackage[] = SUBJECTS.map(packageFor);

/** Compatibility export. New code should import SKILLS from the skill graph. */
export const LEARNING_OBJECTIVES: LearningObjective[] = SKILLS.map(objectiveView);

export const LESSONS: CurriculumLesson[] = ALL_TOPICS.map(({ topic }) => ({
  id: `lesson-${topic.id}`,
  topicId: topic.id,
  title: topic.title,
  skillIds: skillsForTopic(topic.id).map((skill) => skill.id),
  instructionalModel: "adaptive-v1",
}));

/**
 * Authored reference bank kept for curriculum exports and verification.
 * Live lessons, quizzes, revision and examinations use the profile-driven
 * generator in lib/generation rather than these fixed prompts.
 */
function buildQuestionBank(): AssessmentQuestion[] {
  return ALL_TOPICS.flatMap(({ subject, topic }) => {
    const topicSkills = skillsForTopic(topic.id);
    return topic.quiz.map((question, index) => {
      const skill = topicSkills[index % topicSkills.length];
      return {
        id: questionIdFor(topic.id, index),
        qualification: subject.board,
        subjectId: subject.id,
        topicId: topic.id,
        skillId: skill.id,
        type: "multiple-choice" as const,
        difficulty: Math.min(5, 2 + Math.floor(index / 2)) as 1 | 2 | 3 | 4 | 5,
        prompt: question.q,
        options: question.options,
        correctIndex: question.answer,
        explanation: question.explanation,
        hints: [skill.teachingFocus],
        estimatedSeconds: 60,
        marks: 1,
        sourceReferences: [],
        verificationStatus: "unverified" as const,
      };
    });
  });
}


const SUPPLEMENTAL_QUESTIONS: AssessmentQuestion[] = [
  {
    id: "g-fractions-q-select-1",
    qualification: "GED",
    subjectId: "ged-maths",
    topicId: "g-fractions",
    skillId: objectiveIdFor("g-fractions", 0),
    type: "multiple-select",
    difficulty: 2,
    prompt: "Select every fraction equivalent to 1/2.",
    options: ["2/4", "3/5", "4/8", "2/3"],
    correctIndices: [0, 2],
    explanation: "Divide or multiply numerator and denominator by the same non-zero number: 2/4 and 4/8 both equal 1/2.",
    hints: ["Equivalent fractions have the same value, not necessarily the same denominator."],
    estimatedSeconds: 75,
    marks: 2,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "g-fractions-q-numeric-1",
    qualification: "GED",
    subjectId: "ged-maths",
    topicId: "g-fractions",
    skillId: objectiveIdFor("g-fractions", 1),
    type: "numeric",
    difficulty: 3,
    prompt: "One batch uses 3/4 cup of flour. How many cups are needed for 2.5 batches?",
    correctAnswer: 1.875,
    tolerance: 0.001,
    unit: "cups",
    acceptedUnits: ["cup"],
    explanation: "Multiply 3/4 by 5/2: 15/8 = 1.875 cups.",
    hints: ["Convert 2.5 to 5/2, then multiply the fractions."],
    estimatedSeconds: 90,
    marks: 2,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "g-algebra-q-numeric-2",
    qualification: "GED",
    subjectId: "ged-maths",
    topicId: "g-algebra",
    skillId: objectiveIdFor("g-algebra", 2),
    type: "numeric",
    difficulty: 5,
    prompt: "A line passes through (2, 3) and (6, 11). What is its gradient (slope)?",
    correctAnswer: 2,
    tolerance: 0.001,
    explanation: "Gradient = (11 − 3) ÷ (6 − 2) = 8 ÷ 4 = 2.",
    hints: ["Divide the vertical change by the horizontal change."],
    estimatedSeconds: 100,
    marks: 3,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "g-algebra-q-true-false-1",
    qualification: "GED",
    subjectId: "ged-maths",
    topicId: "g-algebra",
    skillId: objectiveIdFor("g-algebra", 0),
    type: "true-false",
    difficulty: 2,
    prompt: "True or false: the solution to 2x + 4 = 12 is x = 4.",
    correctAnswer: true,
    explanation: "Subtract 4 to get 2x = 8, then divide by 2 to get x = 4.",
    hints: ["Undo the addition first."],
    estimatedSeconds: 45,
    marks: 1,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "m-numbers-q-numeric-1",
    qualification: "IGCSE",
    subjectId: "igcse-maths",
    topicId: "m-numbers",
    skillId: objectiveIdFor("m-numbers", 1),
    type: "numeric",
    difficulty: 3,
    prompt: "A price rises from $80 to $92. What is the percentage increase?",
    correctAnswer: 15,
    tolerance: 0.001,
    unit: "%",
    explanation: "The change is 12. Divide by the original 80 and multiply by 100: 12/80 × 100 = 15.",
    hints: ["Divide the change by the original price, not the new price."],
    estimatedSeconds: 75,
    marks: 2,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "m-algebra-q-short-text-1",
    qualification: "IGCSE",
    subjectId: "igcse-maths",
    topicId: "m-algebra",
    skillId: objectiveIdFor("m-algebra", 0),
    type: "short-text",
    difficulty: 1,
    prompt: "Simplify 3x + 2x. Write your answer without spaces.",
    acceptedAnswers: ["5x"],
    explanation: "The terms are alike, so add their coefficients: 3x + 2x = 5x.",
    hints: ["Only add the coefficients of like terms."],
    estimatedSeconds: 40,
    marks: 1,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "m-geometry-q-numeric-1",
    qualification: "IGCSE",
    subjectId: "igcse-maths",
    topicId: "m-geometry",
    skillId: objectiveIdFor("m-geometry", 1),
    type: "numeric",
    difficulty: 3,
    prompt: "A right-angled triangle has perpendicular sides 9 cm and 12 cm. How long is the hypotenuse?",
    correctAnswer: 15,
    tolerance: 0.001,
    unit: "cm",
    explanation: "c² = 9² + 12² = 225, so c = √225 = 15 cm.",
    hints: ["The hypotenuse is opposite the right angle."],
    estimatedSeconds: 75,
    marks: 2,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "cs-data-q-matching-1",
    qualification: "IGCSE",
    subjectId: "igcse-cs",
    topicId: "cs-data",
    skillId: objectiveIdFor("cs-data", 0),
    type: "matching",
    difficulty: 2,
    prompt: "Match each binary number to its denary value.",
    prompts: ["0011", "0101", "1010", "1111"],
    options: ["3", "5", "10", "15"],
    correctMatches: [0, 1, 2, 3],
    explanation: "0011 = 3, 0101 = 5, 1010 = 10 and 1111 = 15.",
    hints: ["Use column values 8, 4, 2 and 1."],
    estimatedSeconds: 90,
    marks: 4,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "cs-algorithms-q-ordering-1",
    qualification: "IGCSE",
    subjectId: "igcse-cs",
    topicId: "cs-algorithms",
    skillId: objectiveIdFor("cs-algorithms", 4),
    type: "ordering",
    difficulty: 3,
    prompt: "Put these binary-search steps in a logical order.",
    items: [
      "Inspect the middle item of the remaining sorted section",
      "Discard the half that cannot contain the target",
      "Start with the complete sorted list",
      "Repeat until the target is found or no items remain",
    ],
    correctOrder: [2, 0, 1, 3],
    explanation: "Begin with all items, inspect the middle, discard the impossible half, then repeat.",
    hints: ["The algorithm must start with the full sorted list."],
    estimatedSeconds: 90,
    marks: 4,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
  {
    id: "cs-logic-q-true-false-1",
    qualification: "IGCSE",
    subjectId: "igcse-cs",
    topicId: "cs-logic",
    skillId: objectiveIdFor("cs-logic", 1),
    type: "true-false",
    difficulty: 2,
    prompt: "True or false: TRUE AND FALSE evaluates to TRUE.",
    correctAnswer: false,
    explanation: "AND is true only when both inputs are true, so TRUE AND FALSE is FALSE.",
    hints: ["Both inputs must be true for AND."],
    estimatedSeconds: 40,
    marks: 1,
    sourceReferences: [],
    verificationStatus: "unverified",
  },
];

export const QUESTION_BANK: AssessmentQuestion[] = [...buildQuestionBank(), ...SUPPLEMENTAL_QUESTIONS];

const QUESTION_MAP = new Map(QUESTION_BANK.map((question) => [question.id, question]));
const SKILL_GRAPH_MAP = new Map(SKILLS.map((skill) => [skill.id, skill]));
const TOPIC_MAP = new Map(ALL_TOPICS.map(({ subject, topic }) => [topic.id, { subject, topic }]));

export function findQuestion(questionId: string): AssessmentQuestion | undefined {
  return QUESTION_MAP.get(questionId);
}

/** @deprecated Use findSkill from domain/learning/skills. */
export function findObjective(objectiveId: string): LearningObjective | undefined {
  const skill = SKILL_GRAPH_MAP.get(objectiveId);
  return skill ? objectiveView(skill) : undefined;
}

export function questionsForTopic(topicId: string): AssessmentQuestion[] {
  return QUESTION_BANK.filter((question) => question.topicId === topicId);
}

export function questionsForSubject(subjectId: string): AssessmentQuestion[] {
  return QUESTION_BANK.filter((question) => question.subjectId === subjectId);
}

/** @deprecated Use skillsForTopic from the authored skill graph. */
export function objectivesForTopic(topicId: string): LearningObjective[] {
  return skillsForTopic(topicId).map(objectiveView);
}

export function validateQuestion(question: AssessmentQuestion): string[] {
  const errors: string[] = [];
  if (!question.id.trim()) errors.push("Question id is required.");
  if (!question.prompt.trim()) errors.push("Question prompt is required.");
  if (!question.skillId.trim()) errors.push("Skill id is required.");
  if (!SKILL_GRAPH_MAP.has(question.skillId)) errors.push("Skill does not exist in the authored graph.");
  if (SKILL_GRAPH_MAP.get(question.skillId)?.topicId !== question.topicId) {
    errors.push("Skill belongs to a different topic.");
  }
  if (!TOPIC_MAP.has(question.topicId)) errors.push("Topic does not exist.");
  if (TOPIC_MAP.get(question.topicId)?.subject.id !== question.subjectId) {
    errors.push("Subject does not match the topic.");
  }
  if (TOPIC_MAP.get(question.topicId)?.subject.board !== question.qualification) {
    errors.push("Qualification does not match the subject.");
  }
  if (!Number.isInteger(question.marks) || question.marks <= 0) errors.push("Marks must be a positive whole number.");
  if (!Number.isInteger(question.difficulty) || question.difficulty < 1 || question.difficulty > 5) {
    errors.push("Difficulty must be an integer between 1 and 5.");
  }
  if (question.blueprintId) {
    const blueprint = SKILL_GRAPH_MAP.get(question.skillId)?.blueprints.find((item) => item.id === question.blueprintId);
    if (!blueprint) errors.push("Task blueprint does not exist for this skill.");
    else if (!blueprint.formats.includes(question.type)) errors.push("Question format is not allowed by its task blueprint.");
  }
  if (!question.explanation.trim()) errors.push("An explanation is required before publication.");
  if (!question.hints.length || question.hints.some((hint) => !hint.trim())) errors.push("At least one usable hint is required.");
  if (question.verificationStatus === "verified" && !question.sourceReferences.length) {
    errors.push("Verified questions need at least one source reference.");
  }

  if (question.type === "multiple-choice") {
    if (question.options.length < 2) errors.push("Multiple-choice questions need at least two options.");
    if (new Set(question.options).size !== question.options.length) errors.push("Options must be unique.");
    if (question.correctIndex < 0 || question.correctIndex >= question.options.length) {
      errors.push("The correct option is outside the option list.");
    }
  }
  if (question.type === "multiple-select") {
    if (question.options.length < 2) errors.push("Multiple-select questions need at least two options.");
    if (!question.correctIndices.length) errors.push("At least one correct option is required.");
    if (new Set(question.correctIndices).size !== question.correctIndices.length) errors.push("Correct options must be unique.");
    if (question.correctIndices.some((index) => index < 0 || index >= question.options.length)) {
      errors.push("A correct option is outside the option list.");
    }
  }
  if (question.type === "numeric") {
    if (!Number.isFinite(question.correctAnswer)) errors.push("Numeric answer must be finite.");
    if (!Number.isFinite(question.tolerance) || question.tolerance < 0) errors.push("Tolerance must be zero or greater.");
  }
  if (question.type === "short-text" && (!question.acceptedAnswers.length || question.acceptedAnswers.some((answer) => !answer.trim()))) {
    errors.push("Short-text questions need at least one accepted answer.");
  }
  if (question.type === "matching") {
    if (question.prompts.length !== question.correctMatches.length) errors.push("Every prompt needs a match.");
    if (question.correctMatches.some((index) => index < 0 || index >= question.options.length)) {
      errors.push("A match is outside the option list.");
    }
  }
  if (question.type === "ordering") {
    if (question.items.length !== question.correctOrder.length) errors.push("Every item needs an ordering position.");
    if ([...question.correctOrder].sort((a, b) => a - b).some((value, index) => value !== index)) {
      errors.push("The correct order must contain each position exactly once.");
    }
  }
  return errors;
}

export function exportCurriculumBundle() {
  return {
    schemaVersion: 2 as const,
    skillGraphVersion: SKILL_GRAPH_SCHEMA_VERSION,
    skillGraphErrors: validateSkillGraph(),
    packages: CURRICULUM_PACKAGES,
    skills: SKILLS,
    lessons: LESSONS,
    questions: QUESTION_BANK,
  };
}

export function validateQuestionBank(questions: AssessmentQuestion[] = QUESTION_BANK): string[] {
  const ids = new Set<string>();
  const errors: string[] = [];
  questions.forEach((question) => {
    if (ids.has(question.id)) errors.push(`Duplicate question id: ${question.id}`);
    ids.add(question.id);
    validateQuestion(question).forEach((error) => errors.push(`${question.id}: ${error}`));
  });
  return errors;
}
