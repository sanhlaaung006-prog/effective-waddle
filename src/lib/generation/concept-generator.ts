import { ALL_TOPICS, type Subject, type Topic } from "../../data/curriculum";
import type { AssessmentQuestion, MatchingQuestion, MultipleSelectQuestion } from "../../data/curriculum-registry";
import {
  multipleChoice,
  pick,
  shuffle,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";

function otherTopics(context: GenerationContext): { subject: Subject; topic: Topic }[] {
  const sameSubject = ALL_TOPICS.filter(
    (entry) => entry.subject.id === context.subject.id && entry.topic.id !== context.topic.id
  );
  const otherSubjects = ALL_TOPICS.filter(
    (entry) => entry.subject.id !== context.subject.id && entry.topic.id !== context.topic.id
  );
  return context.difficulty >= 3 ? [...sameSubject, ...otherSubjects] : [...otherSubjects, ...sameSubject];
}

function objectiveDistractors(context: GenerationContext, count: number): string[] {
  const statements = otherTopics(context).flatMap(({ topic }) => topic.keyPoints);
  return shuffle(context.rng, [...new Set(statements)]).slice(0, count);
}

function conceptMultipleChoice(context: GenerationContext): AssessmentQuestion {
  const correct = context.objective.statement;
  const distractors = objectiveDistractors(context, 6);
  const related = otherTopics(context)
    .filter(({ topic }) => topic.keyPoints.some((point) => distractors.includes(point)))
    .map(({ topic }) => topic.title);
  const prompts = [
    `Which statement is a learning objective for ${context.topic.title}?`,
    `Which statement best matches a key idea from ${context.topic.title}?`,
    `A student is reviewing ${context.topic.title}. Which statement belongs to this topic?`,
    `Which of these would you expect to learn in ${context.topic.title}?`,
  ];
  return multipleChoice(
    context,
    "concept-mcq",
    pick(context.rng, prompts),
    correct,
    distractors,
    `This is an objective for ${context.topic.title}. The other options belong to ${[...new Set(related)].slice(0, 3).join(", ") || "other topics"}.`,
    [context.topic.summary]
  );
}

function conceptMultipleSelect(context: GenerationContext): MultipleSelectQuestion {
  const otherObjectives = context.topic.keyPoints
    .map((statement, index) => ({ statement, index }))
    .filter((item) => item.index !== context.objective.order);
  const second = pick(context.rng, otherObjectives)?.statement ?? context.objective.statement;
  const correctStatements = [context.objective.statement, second];
  const distractors = objectiveDistractors(context, 2);
  const options = shuffle(context.rng, [...correctStatements, ...distractors]);
  const prompts = [
    `Select every learning objective that belongs to ${context.topic.title}.`,
    `Which statements are key ideas from ${context.topic.title}? Select all that apply.`,
    `A revision set covers ${context.topic.title}. Select both statements from this topic.`,
  ];
  return {
    id: `generated:${context.topic.id}:${context.seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-48)}:${context.index}:concept-select`,
    qualification: context.subject.board,
    subjectId: context.subject.id,
    topicId: context.topic.id,
    objectiveId: context.objective.id,
    difficulty: context.difficulty,
    type: "multiple-select",
    prompt: pick(context.rng, prompts),
    options,
    correctIndices: correctStatements.map((statement) => options.indexOf(statement)),
    explanation: `Both correct options come from ${context.topic.title}. The others belong to different topics.`,
    hints: ["Two of these statements belong to the named topic."],
    estimatedSeconds: 70 + context.difficulty * 10,
    marks: 2,
    sourceReferences: [],
    verificationStatus: "unverified",
  };
}

function conceptTrueFalse(context: GenerationContext): AssessmentQuestion {
  const truthful = context.rng() >= 0.45;
  if (truthful) {
    return trueFalseQuestion(
      context,
      "concept-true",
      `True or false: this is a key idea from ${context.topic.title}: “${context.objective.statement}”`,
      true,
      `This statement is part of ${context.topic.title}.`,
      [context.topic.summary]
    );
  }
  const other = pick(context.rng, otherTopics(context));
  const otherStatement = pick(context.rng, other.topic.keyPoints);
  return trueFalseQuestion(
    context,
    "concept-false",
    `True or false: this is a learning objective for ${context.topic.title}: “${otherStatement}”`,
    false,
    `That statement belongs to ${other.topic.title}, not ${context.topic.title}.`,
    [`The named topic is ${context.topic.title}: ${context.topic.summary}`]
  );
}

function conceptMatching(context: GenerationContext): MatchingQuestion {
  const others = shuffle(context.rng, otherTopics(context)).slice(0, 3);
  const entries = shuffle(context.rng, [
    { subject: context.subject, topic: context.topic, statement: context.objective.statement },
    ...others.map(({ subject, topic }) => ({
      subject,
      topic,
      statement: pick(context.rng, topic.keyPoints),
    })),
  ]);
  const promptRows = entries.map(({ subject, topic }) => `${topic.title} (${subject.board})`);
  const options = shuffle(context.rng, entries.map((entry) => entry.statement));
  const promptTemplates = [
    "Match each topic to one of its learning objectives.",
    "Match each subject area to the key idea that belongs with it.",
    "Which key idea belongs with each topic?",
  ];
  return {
    id: `generated:${context.topic.id}:${context.seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-48)}:${context.index}:concept-match`,
    qualification: context.subject.board,
    subjectId: context.subject.id,
    topicId: context.topic.id,
    objectiveId: context.objective.id,
    difficulty: context.difficulty,
    type: "matching",
    prompt: pick(context.rng, promptTemplates),
    prompts: promptRows,
    options,
    correctMatches: entries.map((entry) => options.indexOf(entry.statement)),
    explanation: "Each objective uses the vocabulary and focus of its matching topic.",
    hints: ["Start with the topic whose objective you know best."],
    estimatedSeconds: 90 + context.difficulty * 10,
    marks: 4,
    sourceReferences: [],
    verificationStatus: "unverified",
  };
}

/**
 * Curriculum-grounded generation for qualitative topics. Every answer comes
 * from a real topic objective; distractors come from different topics.
 */
export function generateConceptQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.type === "multiple-select") return conceptMultipleSelect(context);
  if (context.type === "true-false") return conceptTrueFalse(context);
  if (context.type === "matching") return conceptMatching(context);
  return conceptMultipleChoice(context);
}
