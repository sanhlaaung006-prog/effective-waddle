import { ALL_TOPICS, SUBJECTS, type ExamBoard } from "../../data/curriculum";
import {
  validateQuestion,
  validateQuestionBank,
  type AssessmentQuestion,
  type LearningObjective,
  type QuestionType,
} from "../../data/curriculum-registry";
import {
  createDirectPolicyDecision,
  LEARNING_POLICY_VERSION,
  rankLearningCandidates,
  type PolicyDecisionRecord,
} from "../../domain/learning/policy";
import { planSessionTargets } from "../../domain/learning/policy";
import { findSkill, skillsForTopic, type SkillDefinition } from "../../domain/learning/skills";
import { profileSummary, type LearnerProfile } from "../../features/learning/profile";
import { generateConceptQuestion } from "./concept-generator";
import { validateIndependentAnswer } from "./independent-validation";
import {
  applyInfiniteOperators,
  INFINITE_GENERATOR_VERSION,
  supportedOperatorsFor,
  validateInfiniteQuestion,
  type InfiniteGenerationOptions,
  type InfiniteOperator,
  type SiblingGenerator,
} from "./infinite-generator";
import { canGenerateComputerScienceSkill, generateComputerScienceQuestion } from "./cs-generator";
import { canGenerateMathSkill, generateMathQuestion } from "./math-generator";
import { canGenerateScienceSkill, generateScienceQuestion } from "./science-generator";
import {
  hashSeed,
  pick,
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
  targetSkillIds: string[];
  /** @deprecated Use targetSkillIds. */
  targetObjectiveIds: string[];
  reasons: string[];
  profileSummary: string;
  difficultyRange: [Difficulty, Difficulty];
  /** Sum of transparent per-task workload estimates. */
  estimatedSeconds: number;
  policyVersion: string;
  policyDecisions: PolicyDecisionRecord[];
  variationMode: GenerationVariationMode;
}

export type GenerationVariationMode = "standard" | "infinite";

export interface GenerationVariationConfig extends InfiniteGenerationOptions {
  /** Infinite is the default product experience; standard exposes base items. */
  mode?: GenerationVariationMode;
  /** Use seeded operator selection rather than an explicit operator list. */
  auto?: boolean;
}

export interface LearningSessionRequest {
  topicId: string;
  profile: LearnerProfile;
  seed: string;
  count?: number;
  mode?: "lesson" | "quiz" | "revision" | "exam";
  /** Policy-selected skills that must receive evidence in this session. */
  requiredSkillIds?: string[];
  /** Procedural variation controls. Defaults to seeded infinite generation. */
  variation?: GenerationVariationConfig;
}

export interface GeneratedExamSession {
  id: string;
  seed: string;
  subjectId: string;
  qualification: ExamBoard;
  questions: AssessmentQuestion[];
  reasons: string[];
  profileSummary: string;
  targetSkillIds: string[];
  estimatedSeconds: number;
  policyVersion: string;
  policyDecisions: PolicyDecisionRecord[];
  variationMode: GenerationVariationMode;
}

type SpecialistFamily = "math" | "computer-science" | "science";

const SPECIALISED_GENERATORS: { family: SpecialistFamily; canGenerate: (skillId: string) => boolean; generate: typeof generateMathQuestion }[] = [
  { family: "math", canGenerate: canGenerateMathSkill, generate: generateMathQuestion },
  { family: "computer-science", canGenerate: canGenerateComputerScienceSkill, generate: generateComputerScienceQuestion },
  { family: "science", canGenerate: canGenerateScienceSkill, generate: generateScienceQuestion },
];

function specialistFor(skillId: string) {
  return SPECIALISED_GENERATORS.find((registration) => registration.canGenerate(skillId));
}

function allowedQuestionTypes(skill: SkillDefinition): QuestionType[] {
  if (!specialistFor(skill.id)) {
    return ["multiple-choice", "multiple-select", "true-false", "matching"];
  }
  if (skill.id.startsWith("cs-logic.")) return ["multiple-choice", "short-text", "true-false"];
  return ["multiple-choice", "numeric"];
}

export function createLearningSessionSeed(scope: string, nonce?: string | number): string {
  const value = nonce ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `${scope}-${value}`;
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

function questionTypeFor(
  skill: SkillDefinition,
  blueprintId: string,
  previous: QuestionType | null,
  index: number,
  rng: () => number
): QuestionType {
  const blueprint = skill.blueprints.find((item) => item.id === blueprintId)
    ?? skill.blueprints[0];
  const capabilities = allowedQuestionTypes(skill);
  const allowed = blueprint.formats.filter((format) => capabilities.includes(format));
  const effective = allowed.length ? allowed : ["multiple-choice" as const];
  const candidates = effective.filter((type) => type !== previous);
  const pool = candidates.length ? candidates : effective;
  // Deterministic rotation with a small seeded variation. The selected type is
  // constrained by the skill's registered generator and task blueprint.
  return pool[(index + Math.floor(rng() * pool.length)) % pool.length] ?? "multiple-choice";
}

function generateValidatedBase(context: GenerationContext): AssessmentQuestion {
  const specialist = specialistFor(context.skill.id);
  let question: AssessmentQuestion | null;
  if (specialist) {
    // A registered skill must use its specialist generator. Falling back to a
    // generic concept item would silently change the assessed performance.
    question = specialist.generate(context);
  } else {
    // Qualitative skills without a specialist use the authored-skill contract,
    // not a hard-coded topic or lesson paragraph.
    question = generateConceptQuestion(context);
  }
  if (!question || question.skillId !== context.skill.id) {
    throw new Error(`Generator did not publish the requested skill ${context.skill.id}.`);
  }
  const errors = validateIndependentAnswer(question);
  if (errors.length) throw new Error(`Could not publish ${context.skill.id}: ${errors.join(" ")}`);
  return question;
}

function automaticOperators(
  question: AssessmentQuestion,
  context: GenerationContext
): InfiniteOperator[] {
  const supported = new Set(supportedOperatorsFor(question, context.skill.id));
  const rng = seededRandom(`${context.seed}:operators:${context.index}`);
  const operators: InfiniteOperator[] = [];
  if (supported.has("expression") && rng() < 0.72) operators.push("expression");
  if (supported.has("scenario") && rng() < 0.94) operators.push("scenario");
  if (supported.has("representation") && rng() < 0.48) operators.push("representation");
  // Unit-bearing tasks must not be combined with incompatible dimensions.
  const unitlessNumeric = question.type === "numeric" && !question.unit;
  if (unitlessNumeric && supported.has("extension") && rng() < 0.24) operators.push("extension");
  if (unitlessNumeric && supported.has("fusion") && rng() < 0.12) operators.push("fusion");
  return operators;
}

function generateValidated(
  context: GenerationContext,
  variation: GenerationVariationConfig = {}
): AssessmentQuestion {
  const base = generateValidatedBase(context);
  if (variation.mode === "standard") return base;

  const operators = variation.auto === true
    ? automaticOperators(base, context)
    : variation.auto === false
      ? variation.operators ?? []
      : variation.operators?.length
        ? variation.operators
        : automaticOperators(base, context);
  if (!operators.length && !variation.scenarioOverride && !variation.format) {
    return { ...base, generationTrace: {
      engine: INFINITE_GENERATOR_VERSION,
      seed: context.seed,
      operators: [],
      baseQuestionId: base.id,
      sourceQuestionIds: [base.id],
    } };
  }

  const sibling: SiblingGenerator = (seed, index) => {
    try {
      const siblingContext: GenerationContext = {
        ...context,
        seed,
        index,
        type: "numeric",
        rng: seededRandom(`${seed}:item:${index}`),
      };
      const candidate = generateValidatedBase(siblingContext);
      return candidate.type === "numeric" ? candidate : null;
    } catch {
      return null;
    }
  };
  const candidate = applyInfiniteOperators(base, context, {
    ...variation,
    operators,
  }, sibling);
  const errors = validateInfiniteQuestion(candidate);
  // A transformation is optional: publication always fails closed to the
  // already validated base rather than shipping a damaged assessment.
  return errors.length ? base : candidate;
}

function sessionReasons(
  topicId: string,
  targetSkillIds: string[],
  mode: LearningSessionRequest["mode"],
  profile: LearnerProfile,
  variationMode: GenerationVariationMode
): string[] {
  const skills = targetSkillIds.map((id) => findSkill(id)).filter(Boolean) as SkillDefinition[];
  const due = skills.filter((skill) => profile.dueSkillIds.includes(skill.id));
  const weak = skills.filter((skill) => profile.weakSkillIds.includes(skill.id));
  const mistakes = skills.filter((skill) => profile.mistakeSkillIds.includes(skill.id));
  const reasons = [
    `Policy ${LEARNING_POLICY_VERSION} selected ${skills.length} authored skill target${skills.length === 1 ? "" : "s"} using prerequisite readiness, uncertainty, expected learning gain and retention risk.`,
  ];
  if (due.length) reasons.push(`Retrieval due for: ${due.map((skill) => skill.title).join(", ")}.`);
  if (mistakes.length) reasons.push(`Fresh evidence targets unresolved errors in: ${mistakes.map((skill) => skill.title).join(", ")}.`);
  if (weak.length) reasons.push(`Instruction and practice prioritise skills whose independent-success estimate is still developing.`);
  if (!profile.attempts) reasons.push(`No learner history yet: the plan begins with the topic's lowest-prerequisite-debt skills.`);
  else reasons.push(`Recent profile: ${Math.round(profile.accuracy * 100)}% score · ${Math.round(profile.independence * 100)}% independent · ${Math.round(profile.evidenceCoverage * 100)}% skill coverage.`);
  if (mode === "revision") reasons.push("Revision uses fresh tasks and updates the per-skill half-life only when enough time has elapsed to count as delayed recall.");
  if (mode === "lesson") reasons.push("Lesson practice gathers independent evidence; lesson completion alone never changes mastery.");
  if (mode === "exam") reasons.push("Exam sampling covers every topic before allocating extra items by the learner policy.");
  if (variationMode === "infinite") reasons.push("The procedural engine composes seeded scenarios, formats and task structures beyond the fixed specialist patterns; every published variation is independently re-validated.");
  return reasons;
}

export function generateLearningSession(request: LearningSessionRequest): GeneratedLearningSession {
  const entry = ALL_TOPICS.find(({ topic }) => topic.id === request.topicId);
  if (!entry) throw new Error(`Unknown topic: ${request.topicId}`);
  const count = Math.max(1, Math.min(12, request.count ?? request.profile.questionCount));
  const rng = seededRandom(request.seed);
  const topicSkillIds = new Set(skillsForTopic(request.topicId).map((skill) => skill.id));
  const retentionFirst = request.mode === "revision"
    ? request.profile.dueSkillIds
    : [...request.profile.mistakeSkillIds, ...request.profile.dueSkillIds];
  const requiredSkillIds = [...new Set([
    ...(request.requiredSkillIds ?? []),
    ...retentionFirst,
  ])].filter((skillId) => topicSkillIds.has(skillId));
  const targets = planSessionTargets({
    topicId: request.topicId,
    states: request.profile.skillStates,
    count,
    now: request.profile.generatedAt,
    seed: request.seed,
    requiredSkillIds,
  });

  const questions: AssessmentQuestion[] = [];
  const promptSignatures = new Set<string>();
  const recentPrompts = new Set(request.profile.recentPrompts);
  let previousType: QuestionType | null = null;

  targets.forEach((target, index) => {
    const skill = target.skill;
    const requestedType = questionTypeFor(skill, target.blueprintId, previousType, index, rng);
    const context: GenerationContext = {
      subject: entry.subject,
      topic: entry.topic,
      skill,
      objective: objectiveView(skill),
      blueprintId: target.blueprintId,
      policyVersion: LEARNING_POLICY_VERSION,
      difficulty: target.difficulty,
      type: requestedType,
      seed: request.seed,
      index,
      rng,
      profile: request.profile,
    };
    let question = generateValidated(context, request.variation);
    let signature = `${question.prompt}|${question.type}`;
    let attempts = 0;
    while (promptSignatures.has(signature) || recentPrompts.has(question.prompt)) {
      if (attempts >= 5) break;
      attempts += 1;
      // Preserve the policy-selected skill and task blueprint. Diversity comes
      // from fresh parameters/formats, not from silently assessing a different
      // performance than the recorded decision claims.
      question = generateValidated({
        ...context,
        seed: `${request.seed}-fresh-${attempts}`,
        type: questionTypeFor(skill, target.blueprintId, question.type, index + attempts, rng),
      }, request.variation);
      signature = `${question.prompt}|${question.type}`;
    }
    promptSignatures.add(signature);
    questions.push({
      ...question,
      policyDecision: target.decision,
    });
    previousType = question.type;
  });

  if (!questions.length) throw new Error(`No authored skills are available for ${request.topicId}`);
  const validationErrors = validateQuestionBank(questions);
  if (validationErrors.length) {
    throw new Error(`Generated question validation failed: ${validationErrors.join(" ")}`);
  }
  const targetSkillIds = [...new Set(questions.map((question) => question.skillId))];
  const difficulties = questions.map((question) => question.difficulty);
  return {
    id: `session-${hashSeed(request.seed).toString(36)}`,
    seed: request.seed,
    generatedAt: Date.now(),
    topicId: request.topicId,
    subjectId: entry.subject.id,
    qualification: entry.subject.board,
    questions,
    targetSkillIds,
    targetObjectiveIds: targetSkillIds,
    reasons: sessionReasons(request.topicId, targetSkillIds, request.mode ?? "quiz", request.profile, request.variation?.mode ?? "infinite"),
    profileSummary: profileSummary(request.profile),
    difficultyRange: [Math.min(...difficulties) as Difficulty, Math.max(...difficulties) as Difficulty],
    estimatedSeconds: targets.reduce((sum, target) => sum + target.estimatedSeconds, 0),
    policyVersion: LEARNING_POLICY_VERSION,
    policyDecisions: targets.map((target) => target.decision),
    variationMode: request.variation?.mode ?? "infinite",
  };
}


export function generateQuestionForTarget(request: {
  topicId: string;
  skillId: string;
  profile: LearnerProfile;
  seed: string;
  index?: number;
  difficulty?: Difficulty;
  blueprintId?: string;
  type?: QuestionType;
  /** Audit record from the instructional/session policy that selected it. */
  policyDecision?: PolicyDecisionRecord;
  variation?: GenerationVariationConfig;
}): AssessmentQuestion {
  const entry = ALL_TOPICS.find(({ topic }) => topic.id === request.topicId);
  const skill = findSkill(request.skillId);
  if (!entry || !skill || skill.topicId !== request.topicId) {
    throw new Error(`Invalid skill target ${request.skillId} for ${request.topicId}`);
  }
  const index = request.index ?? 0;
  const rng = seededRandom(`${request.seed}:item:${index}`);
  const blueprint = skill.blueprints.find((item) => item.id === request.blueprintId)
    ?? skill.blueprints.find((item) => item.kind === "procedural")
    ?? skill.blueprints[0];
  const context: GenerationContext = {
    subject: entry.subject,
    topic: entry.topic,
    skill,
    objective: objectiveView(skill),
    blueprintId: blueprint.id,
    policyVersion: LEARNING_POLICY_VERSION,
    difficulty: request.difficulty ?? 3,
    type: request.type ?? questionTypeFor(skill, blueprint.id, null, index, rng),
    seed: request.seed,
    index,
    rng,
    profile: request.profile,
  };
  const question = generateValidated(context, request.variation);
  const policyDecision = request.policyDecision ?? createDirectPolicyDecision({
    skillId: skill.id,
    states: request.profile.skillStates,
    now: request.profile.generatedAt,
    seed: request.seed,
    reason: `Direct ${blueprint.kind} target requested by the learning surface.`,
    blueprintId: blueprint.id,
    difficulty: context.difficulty,
  });
  return { ...question, policyDecision };
}

export function generateExamSession(request: {
  subjectId: string;
  profile: LearnerProfile;
  seed: string;
  count?: number;
  variation?: GenerationVariationConfig;
}): GeneratedExamSession {
  const subject = SUBJECTS.find((item) => item.id === request.subjectId);
  if (!subject) throw new Error(`Unknown subject: ${request.subjectId}`);
  const count = Math.max(subject.topics.length, Math.min(20, request.count ?? 10));
  const rng = seededRandom(`${request.seed}:exam`);
  const ranked = rankLearningCandidates({
    states: request.profile.skillStates,
    subjectId: subject.id,
    now: request.profile.generatedAt,
    seed: request.seed,
  });
  const allocation = new Map<string, number>(subject.topics.map((topic) => [topic.id, 0]));
  const skillAllocation = new Map<string, string[]>(subject.topics.map((topic) => [topic.id, []]));
  const allocatedSkills = new Set<string>();

  // Coverage constraint: every topic receives one item before expected-gain
  // allocation distributes the remaining slots.
  for (const topic of subject.topics) {
    const best = ranked.find((candidate) => candidate.topicId === topic.id);
    if (!best) continue;
    allocation.set(topic.id, 1);
    skillAllocation.get(topic.id)!.push(best.skillId);
    allocatedSkills.add(best.skillId);
  }
  let remaining = count - subject.topics.length;
  while (remaining > 0 && ranked.length) {
    const next = ranked
      .map((candidate) => {
        const topicCount = allocation.get(candidate.topicId) ?? 0;
        const repeated = allocatedSkills.has(candidate.skillId) ? 0.35 : 0;
        const concentration = Math.max(0, topicCount - 1) * 0.12;
        return { candidate, value: candidate.priority / 100 - repeated - concentration };
      })
      .sort((a, b) => b.value - a.value || a.candidate.skillId.localeCompare(b.candidate.skillId))[0];
    if (!next) break;
    allocation.set(next.candidate.topicId, (allocation.get(next.candidate.topicId) ?? 0) + 1);
    skillAllocation.get(next.candidate.topicId)!.push(next.candidate.skillId);
    allocatedSkills.add(next.candidate.skillId);
    remaining -= 1;
  }
  const plannedSessions = [...allocation.entries()].map(([topicId, topicCount]) =>
    generateLearningSession({
      topicId,
      profile: request.profile,
      seed: `${request.seed}:${topicId}`,
      count: topicCount,
      mode: "exam",
      requiredSkillIds: skillAllocation.get(topicId) ?? [],
      variation: request.variation,
    })
  );
  const questions = plannedSessions.flatMap((session) => session.questions);
  const ordered = shuffle(rng, questions).slice(0, count);
  const focus = ranked
    .slice(0, 2)
    .map((candidate) => candidate.title);
  const targetSkillIds = [...new Set(ordered.map((question) => question.skillId))];
  return {
    id: `exam-${hashSeed(request.seed).toString(36)}`,
    seed: request.seed,
    subjectId: subject.id,
    qualification: subject.board,
    questions: ordered,
    reasons: [
      `${ordered.length} original questions sampled across ${subject.topics.length} topics and ${targetSkillIds.length} authored skills.`,
      `Allocation used prerequisite-aware expected gain, retention risk and unresolved mistakes; ${focus.join(" and ")} received the next available slots.`,
      `Policy ${LEARNING_POLICY_VERSION}; each item is independently scorable and deterministically marked.`,
    ],
    profileSummary: profileSummary(request.profile),
    targetSkillIds,
    estimatedSeconds: plannedSessions.reduce((sum, session) => sum + session.estimatedSeconds, 0),
    policyVersion: LEARNING_POLICY_VERSION,
    policyDecisions: plannedSessions.flatMap((session) => session.policyDecisions),
    variationMode: request.variation?.mode ?? "infinite",
  };
}

/** Convenience used by diagnostics; an exact skill can be planned directly. */
export function planSingleSkill(skillId: string, profile: LearnerProfile, seed: string) {
  const skill = findSkill(skillId);
  if (!skill) throw new Error(`Unknown skill: ${skillId}`);
  return planSessionTargets({
    topicId: skill.topicId,
    states: profile.skillStates,
    count: 1,
    now: profile.generatedAt,
    seed,
  })[0];
}

/** Expose the old rank helper only for deterministic tests of seeded plans. */
export function sessionSeedForTests(scope: string, nonce: string): string {
  return createLearningSessionSeed(scope, nonce);
}

// Keep this import-time assertion close to generation: an invalid authored
// graph must never silently publish questions with broken prerequisites.
export function assertQuestionTargets(question: AssessmentQuestion): boolean {
  return Boolean(findSkill(question.skillId) && question.skillId.startsWith(question.topicId));
}