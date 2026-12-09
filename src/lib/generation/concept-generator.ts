import { ALL_TOPICS, type Subject, type Topic } from "../../data/curriculum";
import type { AssessmentQuestion, MatchingQuestion, MultipleSelectQuestion } from "../../data/curriculum-registry";
import { SKILLS, type SkillDefinition } from "../../domain/learning/skills";
import {
  multipleChoice,
  pick,
  shuffle,
  trueFalseQuestion,
  type GenerationContext,
} from "./question-utils";

function otherSkills(context: GenerationContext): { subject: Subject; topic: Topic; skill: SkillDefinition }[] {
  const sameSubject = SKILLS
    .filter((skill) => skill.subjectId === context.subject.id && skill.topicId !== context.topic.id)
    .map((skill) => {
      const entry = ALL_TOPICS.find((item) => item.topic.id === skill.topicId)!;
      return { subject: entry.subject, topic: entry.topic, skill };
    });
  const otherSubjects = SKILLS
    .filter((skill) => skill.subjectId !== context.subject.id && skill.topicId !== context.topic.id)
    .map((skill) => {
      const entry = ALL_TOPICS.find((item) => item.topic.id === skill.topicId)!;
      return { subject: entry.subject, topic: entry.topic, skill };
    });
  return context.difficulty >= 3 ? [...sameSubject, ...otherSubjects] : [...otherSubjects, ...sameSubject];
}

function performanceDistractors(context: GenerationContext, count: number): string[] {
  const performances = otherSkills(context).map((entry) => entry.skill.performance);
  return shuffle(context.rng, [...new Set(performances)]).slice(0, count);
}

function conceptMultipleChoice(context: GenerationContext): AssessmentQuestion {
  const correct = context.skill.performance;
  const distractors = performanceDistractors(context, 6);
  const related = otherSkills(context)
    .filter(({ skill }) => distractors.includes(skill.performance))
    .map(({ topic }) => topic.title);
  const prompts = [
    `Which performance demonstrates readiness in ${context.skill.title}?`,
    `Which observable skill belongs to ${context.topic.title}?`,
    `A learner is working on ${context.topic.title}. Which performance would provide valid evidence?`,
    `Which task outcome belongs to the skill ${context.skill.title}?`,
  ];
  return multipleChoice(
    context,
    "concept-mcq",
    pick(context.rng, prompts),
    correct,
    distractors,
    `${correct} is the authored performance for ${context.skill.title}. The alternatives describe ${[...new Set(related)].slice(0, 3).join(", ") || "other skills"}.`,
    [context.skill.teachingFocus]
  );
}

function conceptMultipleSelect(context: GenerationContext): MultipleSelectQuestion {
  const sameTopic = SKILLS
    .filter((skill) => skill.topicId === context.topic.id && skill.id !== context.skill.id);
  const second = pick(context.rng, sameTopic)?.performance ?? context.skill.performance;
  const correctStatements = [...new Set([context.skill.performance, second])];
  const distractors = performanceDistractors(context, Math.max(2, 4 - correctStatements.length));
  const options = shuffle(context.rng, [...correctStatements, ...distractors]);
  const prompts = [
    `Select every performance that belongs to ${context.topic.title}.`,
    `Which observable skills are part of ${context.topic.title}? Select all that apply.`,
    `A mastery check covers ${context.topic.title}. Select both valid performances.`,
  ];
  return {
    id: `generated:${context.topic.id}:${context.seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-48)}:${context.index}:concept-select`,
    qualification: context.subject.board,
    subjectId: context.subject.id,
    topicId: context.topic.id,
    skillId: context.skill.id,
    blueprintId: context.blueprintId,
    policyVersion: context.policyVersion,
    difficulty: context.difficulty,
    type: "multiple-select",
    prompt: pick(context.rng, prompts),
    options,
    correctIndices: correctStatements.map((statement) => options.indexOf(statement)),
    explanation: `Both correct options are authored performances for ${context.topic.title}; the alternatives belong to other skills.`,
    hints: [`Look for performances that match ${context.skill.title}.`],
    estimatedSeconds: 70 + context.difficulty * 10,
    marks: Math.max(1, correctStatements.length),
    sourceReferences: [],
    verificationStatus: "unverified",
    answerVerification: { kind: "option-texts", correctTexts: correctStatements },
  };
}

function conceptTrueFalse(context: GenerationContext): AssessmentQuestion {
  const truthful = context.rng() >= 0.45;
  if (truthful) {
    return trueFalseQuestion(
      context,
      "concept-true",
      `True or false: this is the performance contract for ${context.skill.title}: “${context.skill.performance}”`,
      true,
      `This is the authored performance for ${context.skill.title}.`,
      [context.skill.teachingFocus]
    );
  }
  const other = pick(context.rng, otherSkills(context));
  return trueFalseQuestion(
    context,
    "concept-false",
    `True or false: this is the performance contract for ${context.skill.title}: “${other.skill.performance}”`,
    false,
    `That performance belongs to ${other.skill.title}, not ${context.skill.title}.`,
    [context.skill.teachingFocus]
  );
}

function conceptMatching(context: GenerationContext): MatchingQuestion {
  const others = shuffle(context.rng, otherSkills(context)).slice(0, 3);
  const entries = shuffle(context.rng, [
    { subject: context.subject, topic: context.topic, skill: context.skill },
    ...others,
  ]);
  const promptRows = entries.map(({ subject, topic, skill }) => `${skill.title} · ${topic.title} (${subject.board})`);
  const options = shuffle(context.rng, entries.map((entry) => entry.skill.performance));
  const promptTemplates = [
    "Match each skill to its observable performance.",
    "Match each learning target to the evidence a learner must demonstrate.",
    "Which performance belongs with each skill?",
  ];
  return {
    id: `generated:${context.topic.id}:${context.seed.replace(/[^a-zA-Z0-9_-]/g, "-").slice(-48)}:${context.index}:concept-match`,
    qualification: context.subject.board,
    subjectId: context.subject.id,
    topicId: context.topic.id,
    skillId: context.skill.id,
    blueprintId: context.blueprintId,
    policyVersion: context.policyVersion,
    difficulty: context.difficulty,
    type: "matching",
    prompt: pick(context.rng, promptTemplates),
    prompts: promptRows,
    options,
    correctMatches: entries.map((entry) => options.indexOf(entry.skill.performance)),
    explanation: "Each performance is a stable, authored skill contract rather than a sentence copied from a lesson.",
    hints: ["Start with the skill whose performance you recognise best."],
    estimatedSeconds: 90 + context.difficulty * 10,
    marks: entries.length,
    sourceReferences: [],
    verificationStatus: "unverified",
    answerVerification: {
      kind: "matching-pairs",
      pairs: entries.map((entry) => ({
        prompt: `${entry.skill.title} · ${entry.topic.title} (${entry.subject.board})`,
        option: entry.skill.performance,
      })),
    },
  };
}

/**
 * Curriculum-grounded generation for qualitative topics. Every answer comes
 * from the authored skill graph; distractors come from other skill contracts.
 */
export function generateConceptQuestion(context: GenerationContext): AssessmentQuestion {
  if (context.type === "multiple-select") return conceptMultipleSelect(context);
  if (context.type === "true-false") return conceptTrueFalse(context);
  if (context.type === "matching") return conceptMatching(context);
  return conceptMultipleChoice(context);
}