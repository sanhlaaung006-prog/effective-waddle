import { useMemo, useState, type CSSProperties } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import {
  findSubject,
  findTopic,
} from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import type { AssessmentQuestion } from "../../data/curriculum-registry";
import { createDirectPolicyDecision, type PolicyDecisionRecord } from "../../domain/learning/policy";
import { buildLessonPlan, type LessonPlan, type LessonStep } from "../../domain/learning/lesson-policy";
import { findSkill, skillsForTopic } from "../../domain/learning/skills";
import { createLearningSessionSeed, generateQuestionForTarget } from "../../lib/generation/question-generator";
import { CharacterAvatar } from "../characters/StudyCharacters";
import { characterFor } from "../characters/character-data";
import { useLearningData } from "../learning/LearningDataContext";
import {
  LessonMission,
  LessonModel,
  LessonPractice,
  LessonSummary,
  MasteryCheck,
} from "./LessonExperience";

export function LearnPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <LessonView key={topicId} topicId={topicId} />;
  if (subjectId) return <SubjectTopics subjectId={subjectId} />;
  return <SubjectPicker />;
}

const FOUNDATION_PATHS = [
  { subjectId: "ged-maths", label: "Math foundations", detail: "Number, algebra, geometry and data", level: "Start here", tone: "pink" },
  { subjectId: "ged-rla", label: "Reading & reasoning", detail: "Evidence, inference and clear arguments", level: "Start here", tone: "yellow" },
  { subjectId: "ged-science", label: "Science foundations", detail: "Core ideas and scientific thinking", level: "Build confidence", tone: "cyan" },
  { subjectId: "igcse-cs", label: "Computer science", detail: "Logic, algorithms and programming", level: "Beginner friendly", tone: "purple" },
  { subjectId: "igcse-maths", label: "Math stretch", detail: "Algebra, trigonometry and statistics", level: "Next step", tone: "blue" },
  { subjectId: "igcse-physics", label: "Physics stretch", detail: "Forces, energy, waves and electricity", level: "Next step", tone: "orange" },
];

function SubjectPicker() {
  const navigate = useNavigate();
  return (
    <section className="page foundations-page">
      <PageHeader
        eyebrow="FOUNDATIONS"
        title="Learn the idea. Then try it yourself."
        description="Short interactive lessons, not long lectures. Start where things feel manageable and build a bridge to open university courses."
        action={<Link className="btn btn-secondary" to="/discover">Find a university course <Icon name="arrow-right" size={15} /></Link>}
      />
      <div className="foundation-picker-grid">
        {FOUNDATION_PATHS.map((path, index) => {
          const subject = findSubject(path.subjectId);
          if (!subject) return null;
          return (
            <button
              type="button"
              key={path.subjectId}
              className={`foundation-picker-card tone-${path.tone}`}
              onClick={() => navigate(`/learn/subject/${subject.id}`)}
            >
              <span className="foundation-picker-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="foundation-picker-icon"><Icon name={subject.icon === "cs" ? "cs" : subject.icon === "language" ? "language" : subject.icon === "math" ? "math" : "science"} size={22} /></span>
              <span className="foundation-picker-level">{path.level}</span>
              <strong>{path.label}</strong>
              <span>{path.detail}</span>
              <span className="foundation-picker-meta">{subject.topics.length} short lessons <Icon name="arrow-right" size={14} /></span>
            </button>
          );
        })}
      </div>
      <aside className="foundation-note">
        <Icon name="globe" size={19} />
        <div>
          <strong>Already know the basics?</strong>
          <p>Jump straight into the open catalogue. Readiness labels are guidance, never a lock.</p>
        </div>
        <Link className="text-link" to="/discover">Explore university courses <Icon name="arrow-right" size={14} /></Link>
      </aside>
    </section>
  );
}

const NODE_OFFSETS = [0, -58, -78, -58, 0, 58, 78, 58];
const PATH_ROW_HEIGHT = 146;
const PATH_TOP = 76;

function subjectPath(topicCount: number): string {
  const points = Array.from({ length: topicCount }, (_, index) => ({
    x: 425 + NODE_OFFSETS[index % NODE_OFFSETS.length],
    y: PATH_TOP + index * PATH_ROW_HEIGHT,
  }));
  return points.slice(1).reduce((path, point, index) => {
    const previous = points[index];
    return `${path} C ${previous.x} ${previous.y + PATH_ROW_HEIGHT / 2}, ${point.x} ${point.y - PATH_ROW_HEIGHT / 2}, ${point.x} ${point.y}`;
  }, `M ${points[0]?.x ?? 425} ${points[0]?.y ?? PATH_TOP}`);
}

function SubjectTopics({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  const { completed, quizBest } = useStudyData();
  const { preferences, topicMasteryFor } = useLearningData();

  if (!subject) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Subject not found</h2>
          <p>Choose another subject from the catalogue.</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Browse subjects</button>
        </div>
      </section>
    );
  }

  const nextIndex = subject.topics.findIndex((topic) => !completed[topic.id]);
  const currentIndex = nextIndex < 0 ? 0 : nextIndex;
  const nextTopic = subject.topics[currentIndex];
  const doneCount = subject.topics.filter((topic) => completed[topic.id]).length;
  const completion = Math.round((doneCount / subject.topics.length) * 100);
  const companion = characterFor(preferences.companion);
  const pathHeight = PATH_TOP * 2 + Math.max(0, subject.topics.length - 1) * PATH_ROW_HEIGHT;

  return (
    <section className="page subject-path-page">
      <button className="back-link" type="button" onClick={() => navigate("/learn")}>
        <Icon name="arrow-left" size={15} /> All subjects
      </button>

      <header className="path-hero">
        <div>
          <p className="eyebrow">FOUNDATION PATH · {subject.topics.length} SHORT LESSONS</p>
          <h1>{subject.name}</h1>
          <p>Short challenges, instant feedback and a path that adapts as you go.</p>
        </div>
        <div className="path-completion" style={{ "--path-completion": `${completion * 3.6}deg` } as CSSProperties}>
          <strong>{completion}%</strong>
          <span>{doneCount}/{subject.topics.length} complete</span>
        </div>
      </header>

      <section className="path-unit-card">
        <div>
          <span className="path-unit-kicker">SECTION 1 · {subject.topics.length} SHORT LESSONS</span>
          <h2>{doneCount === subject.topics.length ? "Path complete — keep it fresh" : doneCount ? "Keep your streak going" : "Start your learning adventure"}</h2>
          <p>{doneCount === subject.topics.length ? "Every lesson is open for review. Pick any node to strengthen your recall." : `Next up: ${nextTopic.title}`}</p>
        </div>
        <button className="btn btn-primary" type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
          {doneCount ? "Continue" : "Start"} <Icon name="arrow-right" size={16} />
        </button>
      </section>

      <div className="learning-path" style={{ height: pathHeight }}>
        <svg className="path-track" viewBox={`0 0 850 ${pathHeight}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={subjectPath(subject.topics.length)} />
        </svg>
        {subject.topics.map((topic, index) => {
          const done = Boolean(completed[topic.id]);
          const current = index === currentIndex;
          const mastery = topicMasteryFor(topic.id);
          const offset = NODE_OFFSETS[index % NODE_OFFSETS.length];
          return (
            <div className="path-node-row" key={topic.id} style={{ height: PATH_ROW_HEIGHT }}>
              <div
                className={`path-node-anchor ${done ? "done" : ""} ${current ? "current" : ""}`}
                style={{ "--node-offset": `${offset}px`, "--node-delay": `${Math.min(index * 45, 400)}ms` } as CSSProperties}
              >
                {current && <span className="path-start-tag">{doneCount === subject.topics.length ? "REVIEW" : "START"}</span>}
                {current && (
                  <span className="path-companion" aria-hidden="true">
                    <CharacterAvatar character={companion.id} mood="happy" size={72} />
                  </span>
                )}
                <button
                  type="button"
                  className={`path-node ${done ? "done" : ""} ${current ? "current" : ""}`}
                  onClick={() => navigate(`/learn/${topic.id}`)}
                  aria-label={`${index + 1}. ${topic.title}. ${done ? "Completed" : mastery ? `${mastery}% estimated success` : "Not started"}. Open lesson.`}
                  aria-current={current ? "step" : undefined}
                >
                  <span className="path-node-inner">
                    {done ? <Icon name="check" size={28} /> : current ? <Icon name="play" size={25} /> : <span>{index + 1}</span>}
                  </span>
                </button>
                <span className="path-node-label">
                  <strong>{topic.title}</strong>
                  <small>{done ? "Completed · review" : mastery ? `${mastery}% success${quizBest[topic.id] !== undefined ? ` · Best ${quizBest[topic.id]}%` : ""}` : current ? "Your next lesson" : "Open to explore"}</small>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

type LessonTarget = {
  skillId: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  blueprintId: string;
  decision: PolicyDecisionRecord;
};

function lessonQuestion(
  topicId: string,
  target: LessonTarget,
  profile: ReturnType<typeof useLearningData>["profile"],
  seed: string,
  index: number
): AssessmentQuestion {
  return generateQuestionForTarget({
    topicId,
    skillId: target.skillId,
    difficulty: target.difficulty,
    blueprintId: target.blueprintId,
    profile,
    seed,
    index,
    policyDecision: target.decision,
  });
}

function LessonView({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { completed, toggleTopic } = useStudyData();
  const { profile, topicMasteryFor, hydrated, todayXp } = useLearningData();
  const entry = findTopic(topicId);
  const [lessonSeed] = useState(() => createLearningSessionSeed(`lesson-${topicId}`));
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [runtimeSteps, setRuntimeSteps] = useState<LessonStep[] | null>(null);
  const focusSkill = searchParams.get("skill");

  const basePlan = useMemo(
    () => buildLessonPlan({ topicId, states: profile.skillStates, now: profile.generatedAt, seed: lessonSeed }),
    // Freeze the instructional plan while answers update the learner model.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topicId, lessonSeed, hydrated]
  );
  const plan: LessonPlan = useMemo(() => ({
    ...basePlan,
    steps: runtimeSteps ?? basePlan.steps,
  }), [basePlan, runtimeSteps]);
  const step = plan.steps[stepIndex];

  const questionMap = useMemo(() => {
    const map: Record<string, AssessmentQuestion[]> = {};
    plan.steps.forEach((item, index) => {
      if (item.target) {
        map[item.id] = [lessonQuestion(topicId, item.target, profile, `${lessonSeed}:${item.id}`, index)];
      }
      if (item.checks) {
        map[item.id] = item.checks.map((target, checkIndex) =>
          lessonQuestion(topicId, target, profile, `${lessonSeed}:${item.id}`, index * 10 + checkIndex)
        );
      }
    });
    return map;
    // Freeze generated items while answers update the learner model.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.steps, topicId, lessonSeed, hydrated]);

  if (!entry) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Topic not found</h2>
          <p>This lesson may have moved.</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Browse subjects</button>
        </div>
      </section>
    );
  }

  const { subject, topic } = entry;
  const isDone = Boolean(completed[topic.id]);
  const primarySkill = findSkill(plan.targetSkillIds[0] ?? "") ?? skillsForTopic(topic.id)[0];
  const questions = step ? questionMap[step.id] ?? [] : [];
  const focus = focusSkill ? findSkill(focusSkill) : undefined;
  const progress = ((stepIndex + 1) / plan.steps.length) * 100;

  function goTo(index: number) {
    const nextIndex = Math.max(0, Math.min(plan.steps.length - 1, index));
    setDirection(nextIndex >= stepIndex ? 1 : -1);
    setStepIndex(nextIndex);
    const reduceMotion = typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo?.({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function nextStage() {
    goTo(stepIndex + 1);
  }

  function remediate() {
    const nonce = Date.now().toString(36);
    const remediationSkill = plan.targetSkillIds[0] ?? primarySkill.id;
    const skill = findSkill(remediationSkill) ?? primarySkill;
    const model: LessonStep = {
      id: `remediation-model-${nonce}`,
      kind: "model",
      title: "Adaptive remediation",
      skillIds: [skill.id],
    };
    const retry: LessonStep = {
      id: `remediation-check-${nonce}`,
      kind: "mastery-check",
      title: "A different evidence check",
      skillIds: [skill.id],
      checks: [{
        skillId: skill.id,
        difficulty: Math.max(1, (step?.checks?.[0]?.difficulty ?? 2) - 1) as 1 | 2 | 3 | 4 | 5,
        blueprintId: `${skill.id}.procedural`,
        decision: step?.checks?.[0]?.decision ?? createDirectPolicyDecision({
          skillId: skill.id,
          states: profile.skillStates,
          now: Date.now(),
          seed: `${nonce}:remediation`,
          action: "practice",
          reason: "A fresh independent check follows remediation with a different item.",
          constraints: ["remediation requires fresh evidence", "difficulty reduced by one band"],
          blueprintId: `${skill.id}.procedural`,
          difficulty: Math.max(1, (step?.checks?.[0]?.difficulty ?? 2) - 1),
        }),
      }],
    };
    const current = [...plan.steps];
    current.splice(stepIndex + 1, 0, model, retry);
    setRuntimeSteps(current);
    setDirection(1);
    setStepIndex(stepIndex + 1);
    const reduceMotion = typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo?.({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function finishLesson() {
    if (!isDone) toggleTopic(topic.id);
    navigate(`/learn/subject/${subject.id}`);
  }

  return (
    <section className="lesson-focus-page">
      <div className="lesson-focus-shell">
        <header className="lesson-focus-header">
          <button className="lesson-exit" type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)} aria-label="Exit lesson and return to learning path">
            <Icon name="x" size={20} />
          </button>
          <div className="lesson-progress-block">
            <div className="lesson-progress-meta">
              <span>{topic.title}</span>
              <span>{stepIndex + 1} / {plan.steps.length}</span>
            </div>
            <div className="progress-track lesson-progress" aria-label={`Lesson progress ${Math.round(progress)}%`}>
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <span className="lesson-xp-chip" title={`${todayXp} XP earned today`}><Icon name="trophy" size={14} /> {todayXp} XP</span>
        </header>

        <div className="lesson-context-row">
          <div>
            <span>{subject.name} · {topic.title}</span>
            <strong>{step?.title ?? "Lesson"}</strong>
          </div>
          <details className="lesson-why">
            <summary>Why this step?</summary>
            <div className="lesson-why-popover">
              <p>{plan.reason}</p>
              <small>{plan.policyVersion} · {plan.targetSkillIds.length} authored skills{focus ? ` · Focus: ${focus.title}` : ""}</small>
            </div>
          </details>
        </div>

        <article className="lesson-focus-card">
          <div
            className={`lesson-stage-transition direction-${direction === 1 ? "forward" : "back"}`}
            key={`${step?.id ?? "step"}-${stepIndex}`}
          >
            {step?.kind === "goal" && primarySkill && (
              <LessonMission
                skill={primarySkill}
                onContinue={nextStage}
                nextLabel={plan.steps[1]?.kind === "prerequisite" ? "Check prerequisites" : "Let’s go"}
              />
            )}

            {step?.kind === "prerequisite" && (
              <section className="lesson-section lesson-stage prerequisite-stage">
                <span className="prerequisite-hero"><Icon name="shuffle" size={28} /></span>
                <p className="eyebrow">QUICK FOUNDATION CHECK</p>
                <h2>A supporting skill will make this easier</h2>
                <p className="model-supporting-copy">Nothing is locked. Strengthen the skill now, or carry on with this lesson.</p>
                <div className="lesson-evidence-list">
                  {step.skillIds.map((skillId) => {
                    const skill = findSkill(skillId);
                    if (!skill) return null;
                    return (
                      <button key={skillId} type="button" onClick={() => navigate(`/learn/${skill.topicId}?skill=${encodeURIComponent(skill.id)}`)}>
                        <span><strong>{skill.title}</strong><small>{skill.performance}</small></span>
                        <Icon name="arrow-right" size={16} />
                      </button>
                    );
                  })}
                </div>
                <button className="btn btn-primary btn-big" type="button" onClick={nextStage}>I’m ready — continue <Icon name="arrow-right" size={15} /></button>
              </section>
            )}

            {step?.kind === "model" && primarySkill && (
              <LessonModel
                key={step.id}
                skill={findSkill(step.skillIds[0]) ?? primarySkill}
                topicId={topicId}
                onContinue={nextStage}
              />
            )}

            {(step?.kind === "guided-practice" || step?.kind === "independent-practice" || step?.kind === "application") && questions[0] && (
              <LessonPractice
                key={step.id}
                question={questions[0]}
                allowHint={step.kind === "guided-practice"}
                label={step.kind === "application" ? "TRANSFER · NEW CONTEXT" : step.kind === "guided-practice" ? "GUIDED PRACTICE · HINT AVAILABLE" : "INDEPENDENT PRACTICE · NO HINTS"}
                onContinue={nextStage}
              />
            )}

            {(step?.kind === "mastery-check" || step?.kind === "diagnostic") && (
              <MasteryCheck
                key={step.id}
                questions={questions}
                onContinue={nextStage}
                onRemediate={remediate}
                diagnostic={step.kind === "diagnostic"}
              />
            )}

            {step?.kind === "summary" && (
              <LessonSummary plan={plan} topicId={topicId} isDone={isDone} onComplete={finishLesson} />
            )}
          </div>
        </article>

        <footer className="lesson-focus-footer">
          <button className="btn btn-ghost" type="button" disabled={stepIndex === 0} onClick={() => goTo(stepIndex - 1)}>
            <Icon name="arrow-left" size={15} /> Back
          </button>
          <span>{topicMasteryFor(topic.id)}% estimated success</span>
          <button className="btn btn-ghost" type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
            Save & exit
          </button>
        </footer>
      </div>
    </section>
  );
}