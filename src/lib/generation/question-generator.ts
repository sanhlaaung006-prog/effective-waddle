import { ALL_TOPICS, SUBJECTS, type ExamBoard } from "../../data/curriculum";
import {
  objectivesForTopic,
  validateQuestion,
  validateQuestionBank,
  type AssessmentQuestion,
  type QuestionType,
} from "../../data/curriculum-registry";
import { profileSummary, type LearnerProfile } from "../../features/learning/profile";
import { generateConceptQuestion } from "./concept-generator";
import { generateComputerScienceQuestion } from "./cs-generator";
import { generateMathQuestion } from "./math-generator";
import { generateScienceQuestion } from "./science-generator";
import {
  hashSeed,
  pick,
  randomInt,
  seededRandom,
  shuffle,
  type Difficulty,
  type GenerationContext,
} from "./question-utils";

export interface GeneratedLearningSession {
  id: string;
  seed: string;
  generatedAt: number;
  topicId: string;
  subjectId: string;
  qualification: ExamBoard;
  questions: AssessmentQuestion[];
  targetObjectiveIds: string[];
  reasons: string[];
  profileSummary: string;
  difficultyRange: [Difficulty, Difficulty];
}

export interface LearningSessionRequest {
  topicId: string;
  profile: LearnerProfile;
  seed: string;
  count?: number;
  mode?: "lesson" | "quiz" | "revision" | "exam";
}

export interface GeneratedExamSession {
  id: string;
  seed: string;
  subjectId: string;
  qualification: ExamBoard;
  questions: AssessmentQuestion[];
  reasons: string[];
  profileSummary: string;
}

const SPECIALISED_GENERATORS = [
  generateMathQuestion,
  generateComputerScienceQuestion,
  generateScienceQuestion,
];

export function createLearningSessionSeed(scope: string, nonce?: string | number): string {
  const value = nonce ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${scope}-${value}`;
}

function objectiveScore(
  profile: LearnerProfile,
  objectiveId: string,
  seed: string
): number {
  const mastery = profile.objectiveMastery[objectiveId] ?? 0;
  let score = 100 - mastery;
  if (profile.mistakeObjectiveIds.includes(objectiveId)) score += 70;
  if (profile.dueObjectiveIds.includes(objectiveId)) score += 55;
  if (profile.weakObjectiveIds.includes(objectiveId)) score += 40;
  if (profile.recentObjectiveIds.includes(objectiveId)) score -= 18;
  if ((profile.objectiveMastery[objectiveId] ?? 0) === 0) score += 20;
  score += (hashSeed(`${seed}:${objectiveId}`) % 11) / 10;
  return score;
}

function targetObjectives(context: {
  profile: LearnerProfile;
  topicId: string;
  seed: string;
  count: number;
}): string[] {
  const objectives = objectivesForTopic(context.topicId);
  if (!objectives.length) return [];
  const ranked = [...objectives].sort((a, b) =>
    objectiveScore(context.profile, b.id, context.seed) - objectiveScore(context.profile, a.id, context.seed)
  );
  return Array.from({ length: context.count }, (_, index) => ranked[index % ranked.length].id);
}

function targetDifficulty(
  profile: LearnerProfile,
  mastery: number,
  rng: () => number
): Difficulty {
  let level = profile.challengeLevel;
  if (mastery > 0 && mastery < 40) level -= 1;
  if (mastery >= 85) level += 1;
  level += pick(rng, [-1, 0, 0, 0, 1]);
  return Math.max(1, Math.min(5, level)) as Difficulty;
}

function questionTypeFor(
  profile: LearnerProfile,
  previous: QuestionType | null,
  index: number,
  rng: () => number
): QuestionType {
  const pool = profile.preferredTypes.length ? profile.preferredTypes : ["multiple-choice" as const];
  const rotated = pool.slice(index % Math.min(3, pool.length)).concat(pool.slice(0, index % Math.min(3, pool.length)));
  const choices = rotated.filter((type) => type !== previous);
  return choices.length && rng() < 0.8 ? choices[0] : pick(rng, choices.length ? choices : pool);
}

function generateValidated(context: GenerationContext): AssessmentQuestion {
  for (const generator of SPECIALISED_GENERATORS) {
    try {
      const question = generator(context);
      if (question && validateQuestion(question).length === 0) return question;
    } catch {
      // Try the next generator, then a curriculum-grounded concept question.
    }
  }
  const concept = generateConceptQuestion(context);
  const errors = validateQuestion(concept);
  if (errors.length) throw new Error(`Could not generate a valid question for ${context.topic.id}: ${errors.join(" ")}`);
  return concept;
}

function sessionReasons(
  profile: LearnerProfile,
  topicId: string,
  objectives: string[],
  mode: LearningSessionRequest["mode"]
): string[] {
  const reasons: string[] = [
    "Generated on this device from your qualification, objective mastery, mistakes, difficulty and revision history.",
  ];
  if (objectives.some((id) => profile.mistakeObjectiveIds.includes(id))) {
    reasons.push("Includes a fresh variation targeting an unresolved mistake.");
  }
  if (objectives.some((id) => profile.dueObjectiveIds.includes(id))) {
    reasons.push("Prioritises objectives that are due for spaced retrieval.");
  }
  if (objectives.some((id) => profile.weakObjectiveIds.includes(id))) {
    reasons.push("Weights your lower-mastery objectives more heavily.");
  }
  if (!profile.attempts) {
    reasons.push("Starts with a balanced foundation mix for your selected qualification.");
  } else {
    reasons.push(`Adapts to ${Math.round(profile.accuracy * 100)}% recent accuracy and ${Math.round(profile.independence * 100)}% independent answers.`);
  }
  if (mode === "revision") reasons.push("Revision uses new values and examples so retrieval is not simple memorisation.");
  if (mode === "lesson") reasons.push("Guided and independent practice use newly generated values.");
  if (!reasons.length) reasons.push(`Generated from your current ${profile.challengeLabel.toLowerCase()} profile.`);
  return reasons;
}

export function generateLearningSession(request: LearningSessionRequest): GeneratedLearningSession {
  const entry = ALL_TOPICS.find(({ topic }) => topic.id === request.topicId);
  if (!entry) throw new Error(`Unknown topic: ${request.topicId}`);
  const count = Math.max(1, Math.min(12, request.count ?? request.profile.questionCount));
  const rng = seededRandom(request.seed);
  const objectiveIds = targetObjectives({
    profile: request.profile,
    topicId: request.topicId,
    seed: request.seed,
    count,
  });
  const questions: AssessmentQuestion[] = [];
  const promptSignatures = new Set<string>();
  const recentPrompts = new Set(request.profile.recentPrompts);
  let previousType: QuestionType | null = null;
  let difficultyTotal = 0;

  objectiveIds.forEach((objectiveId, index) => {
    const objective = objectivesForTopic(request.topicId).find((item) => item.id === objectiveId);
    if (!objective) return;
    const mastery = request.profile.objectiveMastery[objectiveId] ?? 0;
    const difficulty = targetDifficulty(request.profile, mastery, rng);
    const type = questionTypeFor(request.profile, previousType, index, rng);
    const context: GenerationContext = {
      subject: entry.subject,
      topic: entry.topic,
      objective,
      difficulty,
      type,
      seed: request.seed,
      index,
      rng,
      profile: request.profile,
    };
    let question = generateValidated(context);
    let signature = `${question.prompt}|${question.type}`;
    // Re-roll repeated content so new sessions do not replay the latest
    // prompt history. Finite conceptual banks may still repeat after retries.
    let attempts = 0;
    const topicObjectives = objectivesForTopic(request.topicId);
    while (
      (promptSignatures.has(signature) || recentPrompts.has(question.prompt))
      && attempts < 3
      && topicObjectives.length
    ) {
      attempts += 1;
      const alternateObjective = topicObjectives[(index + attempts) % topicObjectives.length];
      const alternate = generateValidated({
        ...context,
        objective: alternateObjective,
        seed: `${request.seed}-alt-${attempts}`,
      });
      question = alternate;
      signature = `${question.prompt}|${question.type}`;
    }
    promptSignatures.add(signature);
    questions.push(question);
    previousType = question.type;
    difficultyTotal += question.difficulty;
  });

  if (!questions.length) {
    throw new Error(`No learning objectives are available for ${request.topicId}`);
  }
  const validationErrors = validateQuestionBank(questions);
  if (validationErrors.length) {
    throw new Error(`Generated question validation failed: ${validationErrors.join(" ")}`);
  }
  const actualObjectiveIds = questions.map((question) => question.objectiveId);
  const difficulties = questions.map((question) => question.difficulty);
  return {
    id: `session-${hashSeed(request.seed).toString(36)}`,
    seed: request.seed,
    generatedAt: Date.now(),
    topicId: request.topicId,
    subjectId: entry.subject.id,
    qualification: entry.subject.board,
    questions,
    targetObjectiveIds: [...new Set(actualObjectiveIds)],
    reasons: sessionReasons(request.profile, request.topicId, actualObjectiveIds, request.mode ?? "quiz"),
    profileSummary: profileSummary(request.profile),
    difficultyRange: [Math.min(...difficulties) as Difficulty, Math.max(...difficulties) as Difficulty],
  };
}

export function generateExamSession(request: {
  subjectId: string;
  profile: LearnerProfile;
  seed: string;
  count?: number;
}): GeneratedExamSession {
  const subject = SUBJECTS.find((item) => item.id === request.subjectId);
  if (!subject) throw new Error(`Unknown subject: ${request.subjectId}`);
  const count = Math.max(subject.topics.length, Math.min(20, request.count ?? 10));
  const rng = seededRandom(`${request.seed}:exam`);
  const rankedTopics = [...subject.topics].sort((a, b) => {
    const scoreA = (100 - (request.profile.topicMastery[a.id] ?? 0))
      + (request.profile.dueObjectiveIds.some((id) => id.startsWith(a.id)) ? 30 : 0)
      + (request.profile.mistakeObjectiveIds.some((id) => id.startsWith(a.id)) ? 35 : 0);
    const scoreB = (100 - (request.profile.topicMastery[b.id] ?? 0))
      + (request.profile.dueObjectiveIds.some((id) => id.startsWith(b.id)) ? 30 : 0)
      + (request.profile.mistakeObjectiveIds.some((id) => id.startsWith(b.id)) ? 35 : 0);
    return scoreB - scoreA;
  });

  const allocation = new Map<string, number>(subject.topics.map((topic) => [topic.id, 1]));
  let remaining = count - subject.topics.length;
  let cursor = 0;
  while (remaining > 0) {
    const topic = rankedTopics[cursor % rankedTopics.length];
    allocation.set(topic.id, (allocation.get(topic.id) ?? 0) + 1);
    remaining -= 1;
    cursor += 1;
  }

  const questions = [...allocation.entries()].flatMap(([topicId, topicCount]) =>
    generateLearningSession({
      topicId,
      profile: request.profile,
      seed: `${request.seed}:${topicId}`,
      count: topicCount,
      mode: "exam",
    }).questions
  );
  const ordered = shuffle(rng, questions).slice(0, count);
  const focus = rankedTopics.slice(0, 2).map((topic) => topic.title);
  return {
    id: `exam-${hashSeed(request.seed).toString(36)}`,
    seed: request.seed,
    subjectId: subject.id,
    qualification: subject.board,
    questions: ordered,
    reasons: [
      `${ordered.length} newly generated questions across ${subject.topics.length} topics.`,
      `Extra weight given to ${focus.join(" and ")} from your current profile.`,
    ],
    profileSummary: profileSummary(request.profile),
  };
}
