import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ExamBoard } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import {
  ExamBoardSwitch,
  SubjectGrid,
  TopicChoiceGrid,
  findSubject,
  findTopic,
} from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import {
  objectivesForTopic,
  type AssessmentQuestion,
  type QuestionResponse,
} from "../../data/curriculum-registry";
import {
  createLearningSessionSeed,
  generateLearningSession,
} from "../../lib/generation/question-generator";
import { correctAnswerLabel, evaluateResponse, type EvaluationResult } from "../../lib/assessment/evaluator";
import { EvaluationFeedback, QuestionRenderer } from "../../components/assessment/QuestionRenderer";
import { useLearningData } from "../learning/LearningDataContext";

export function LearnPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <LessonView key={topicId} topicId={topicId} />;
  if (subjectId) return <SubjectTopics subjectId={subjectId} />;
  return <SubjectPicker />;
}

function SubjectPicker() {
  const navigate = useNavigate();
  const { preferences } = useLearningData();
  const [board, setBoard] = useState<ExamBoard>(preferences.qualification);

  return (
    <section className="page">
      <PageHeader
        eyebrow="LEARN"
        title="What would you like to learn?"
        description="Choose a subject, then a topic. Each lesson is short and focused."
        action={<ExamBoardSwitch value={board} onChange={setBoard} />}
      />
      <SubjectGrid board={board} onSelect={(subject) => navigate(`/learn/subject/${subject.id}`)} />
    </section>
  );
}

function SubjectTopics({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  const { completed } = useStudyData();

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

  const nextTopic = subject.topics.find((topic) => !completed[topic.id]) ?? subject.topics[0];

  return (
    <section className="page">
      <button className="back-link" type="button" onClick={() => navigate("/learn")}>
        <Icon name="arrow-left" size={15} /> All subjects
      </button>
      <PageHeader
        eyebrow={`${subject.board} · ${subject.code}`}
        title={subject.name}
        description={`${subject.topics.length} bite-size topics. Choose one to begin.`}
        action={
          <button className="btn btn-primary" type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
            {completed[nextTopic.id] ? "Review first topic" : "Start first topic"}
            <Icon name="arrow-right" size={16} />
          </button>
        }
      />
      <TopicChoiceGrid subject={subject} onSelect={(topic) => navigate(`/learn/${topic.id}`)} />
    </section>
  );
}

const LESSON_STAGES = [
  { id: "introduction", label: "Objectives" },
  { id: "explanation", label: "Explanation" },
  { id: "demonstration", label: "Example" },
  { id: "guided-practice", label: "Guided" },
  { id: "independent-practice", label: "Practice" },
  { id: "application", label: "Application" },
  { id: "assessment", label: "Check" },
  { id: "summary", label: "Summary" },
] as const;

type StageId = typeof LESSON_STAGES[number]["id"];

function initialResponse(question: AssessmentQuestion): QuestionResponse | null {
  if (question.type === "matching") return { type: "matching", matches: question.prompts.map(() => -1) };
  if (question.type === "ordering") return { type: "ordering", order: question.items.map((_, index) => index) };
  return null;
}

function responseReady(response: QuestionResponse | null): boolean {
  if (!response) return false;
  if (response.type === "multiple-select") return response.indices.length > 0;
  if (response.type === "numeric" || response.type === "short-text") return response.value.trim().length > 0;
  if (response.type === "matching") return response.matches.every((match) => match >= 0);
  return true;
}

function LessonPractice({
  question,
  allowHint,
  onContinue,
  label,
}: {
  question: AssessmentQuestion;
  allowHint: boolean;
  onContinue: () => void;
  label?: string;
}) {
  const { recordAttempt } = useLearningData();
  const [response, setResponse] = useState<QuestionResponse | null>(() => initialResponse(question));
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [hintVisible, setHintVisible] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [startedAt] = useState(Date.now());

  function check() {
    if (!responseReady(response)) return;
    const result = evaluateResponse(question, response);
    setEvaluation(result);
    recordAttempt({
      question,
      response,
      source: "lesson",
      hintsUsed,
      durationMs: Date.now() - startedAt,
    });
  }

  return (
    <div className="lesson-practice">
      <p className="eyebrow">{label ?? (allowHint ? "GUIDED PRACTICE" : "INDEPENDENT PRACTICE")}</p>
      <h2>{question.prompt}</h2>
      <QuestionRenderer
        question={question}
        value={response}
        onChange={(next) => { setResponse(next); setEvaluation(null); }}
        disabled={Boolean(evaluation)}
        evaluation={evaluation}
      />
      {!evaluation && (
        <div className="quiz-support">
          {allowHint && (
            <button className="btn btn-ghost" type="button" onClick={() => { setHintVisible(true); setHintsUsed(1); }} disabled={hintVisible}>
              {hintVisible ? "Hint shown" : "Need a hint?"}
            </button>
          )}
          <button className="btn btn-primary" type="button" onClick={check} disabled={!responseReady(response)}>
            Check answer
          </button>
        </div>
      )}
      {hintVisible && !evaluation && <div className="hint-box"><strong>Hint</strong> {question.hints[0]}</div>}
      {evaluation && <EvaluationFeedback evaluation={evaluation} question={question} showCompanion />}
      {evaluation && (
        <button className="btn btn-primary" type="button" onClick={onContinue}>
          Continue <Icon name="arrow-right" size={16} />
        </button>
      )}
    </div>
  );
}

function LessonView({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const { completed, toggleTopic } = useStudyData();
  const { profile, topicMasteryFor, hydrated } = useLearningData();
  const entry = findTopic(topicId);
  const [stageIndex, setStageIndex] = useState(0);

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
  const topicIndex = subject.topics.findIndex((item) => item.id === topic.id);
  const nextTopic = subject.topics[topicIndex + 1];
  const isDone = Boolean(completed[topic.id]);
  const objectives = objectivesForTopic(topic.id);
  const [lessonSeed] = useState(() => createLearningSessionSeed(`lesson-${topic.id}`));
  const lessonSession = useMemo(
    () => generateLearningSession({
      topicId: topic.id,
      profile,
      seed: lessonSeed,
      count: 5,
      mode: "lesson",
    }),
    // Keep this lesson's generated items stable while attempts update mastery.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topic.id, lessonSeed, hydrated]
  );
  const questions = lessonSession.questions;
  const stage = LESSON_STAGES[stageIndex];
  const demonstrationQuestion = questions[4] ?? questions[0];
  const guidedQuestion = questions[0];
  const independentQuestion = questions[1] ?? questions[0];
  const applicationQuestion = questions[3] ?? questions[Math.min(2, questions.length - 1)];
  const assessmentQuestion = questions[Math.min(2, questions.length - 1)];

  function nextStage() {
    setStageIndex((current) => Math.min(LESSON_STAGES.length - 1, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section className="page lesson-page">
      <button className="back-link" type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
        <Icon name="arrow-left" size={15} /> {subject.name}
      </button>

      <article className="lesson-card">
        <header className="lesson-header">
          <div>
            <p className="eyebrow">TOPIC {topicIndex + 1} OF {subject.topics.length} · {subject.board}</p>
            <h1>{topic.title}</h1>
            <p className="lesson-summary">{topic.summary}</p>
          </div>
          <span className={`done-pill ${isDone ? "on" : ""}`}>
            {isDone ? <><Icon name="check" size={13} /> Complete</> : `${topicMasteryFor(topic.id)}% mastery`}
          </span>
        </header>

        <div className="lesson-stepper" aria-label="Lesson stages">
          {LESSON_STAGES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={`${index === stageIndex ? "active" : ""} ${index < stageIndex ? "done" : ""}`}
              onClick={() => setStageIndex(index)}
              aria-current={index === stageIndex ? "step" : undefined}
            >
              <span>{index < stageIndex ? "✓" : index + 1}</span>
              {item.label}
            </button>
          ))}
        </div>
        <div className="progress-track lesson-progress">
          <div className="progress-fill" style={{ width: `${((stageIndex + 1) / LESSON_STAGES.length) * 100}%` }} />
        </div>

        {stage.id === "introduction" && (
          <section className="lesson-section lesson-stage">
            <p className="eyebrow">LEARNING OBJECTIVES</p>
            <h2>By the end, you should be able to:</h2>
            <ul className="objective-list">
              {objectives.map((objective) => (
                <li key={objective.id}><Icon name="check" size={15} /> {objective.statement}</li>
              ))}
            </ul>
            <div className="content-notice">
              <Icon name="file" size={16} />
              <span>Original TutorTwin lesson. Document-level syllabus verification is still pending.</span>
            </div>
            <div className="adaptive-session-note lesson-session-note">
              <div className="adaptive-session-summary">
                <span className="adaptive-session-icon"><Icon name="shuffle" size={15} /></span>
                <span>
                  <strong>Your profile shapes this lesson</strong>
                  <small>Fresh practice, application and check questions generated from your current mastery and mistakes.</small>
                </span>
              </div>
              <details>
                <summary>Why these questions?</summary>
                <ul>
                  {lessonSession.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                </ul>
              </details>
            </div>
            <button className="btn btn-primary" type="button" onClick={nextStage}>Start explanation <Icon name="arrow-right" size={15} /></button>
          </section>
        )}

        {stage.id === "explanation" && (
          <section className="lesson-section lesson-stage">
            <h2>The key ideas</h2>
            <ul className="keypoints">
              {topic.keyPoints.map((point) => <li key={point}>{point}</li>)}
            </ul>
            {topic.formulas.length > 0 && (
              <>
                <h3>Formulas to remember</h3>
                <div className="formula-row">
                  {topic.formulas.map((formula) => <code key={formula} className="formula-chip">{formula}</code>)}
                </div>
              </>
            )}
            <button className="btn btn-primary" type="button" onClick={nextStage}>See a worked example <Icon name="arrow-right" size={15} /></button>
          </section>
        )}

        {stage.id === "demonstration" && demonstrationQuestion && (
          <section className="lesson-section lesson-stage">
            <p className="eyebrow">DEMONSTRATION · GENERATED FOR YOU</p>
            <h2>See it in action</h2>
            <div className="example-box">
              <p className="example-q">{demonstrationQuestion.prompt}</p>
              <ol>
                <li>{demonstrationQuestion.explanation}</li>
              </ol>
              <p className="example-a">Answer: <strong>{correctAnswerLabel(demonstrationQuestion)}</strong></p>
            </div>
            <button className="btn btn-primary" type="button" onClick={nextStage}>Try it with support <Icon name="arrow-right" size={15} /></button>
          </section>
        )}

        {stage.id === "guided-practice" && guidedQuestion && (
          <LessonPractice key={`guided-${guidedQuestion.id}`} question={guidedQuestion} allowHint onContinue={nextStage} />
        )}

        {stage.id === "independent-practice" && independentQuestion && (
          <LessonPractice key={`independent-${independentQuestion.id}`} question={independentQuestion} allowHint={false} onContinue={nextStage} />
        )}

        {stage.id === "application" && applicationQuestion && (
          <LessonPractice
            key={`application-${applicationQuestion.id}`}
            question={applicationQuestion}
            allowHint={false}
            label="APPLICATION · TRANSFER THE IDEA"
            onContinue={nextStage}
          />
        )}

        {stage.id === "assessment" && assessmentQuestion && (
          <LessonPractice key={`assessment-${assessmentQuestion.id}`} question={assessmentQuestion} allowHint={false} onContinue={nextStage} />
        )}

        {stage.id === "summary" && (
          <section className="lesson-section lesson-stage">
            <p className="eyebrow">SUMMARY</p>
            <h2>{isDone ? "You’ve completed this lesson" : "You reached the summary"}</h2>
            <ul className="keypoints">
              {topic.keyPoints.slice(0, 3).map((point) => <li key={point}>{point}</li>)}
            </ul>
            <div className="summary-next-card">
              <Icon name="clock" size={19} />
              <div><strong>Make it stick</strong><p>Your answers have scheduled a retrieval review. It will appear in Revision when due.</p></div>
              <button className="btn btn-secondary" type="button" onClick={() => navigate("/revision")}>View revision</button>
            </div>
            <div className="lesson-footer">
              <button className="btn btn-primary" type="button" onClick={() => toggleTopic(topic.id)}>
                {isDone ? <><Icon name="check" size={15} /> Completed</> : "Mark as complete"}
              </button>
              <button className="btn btn-secondary" type="button" onClick={() => navigate(`/quiz/${topic.id}`)}>
                More practice <Icon name="arrow-right" size={15} />
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => navigate("/tutor", { state: { prompt: `Explain "${topic.title}" with a simple example` } })}
              >
                <Icon name="tutor" size={16} /> Explain it to me
              </button>
            </div>
          </section>
        )}

        <footer className="lesson-stage-footer">
          <button className="btn btn-ghost" type="button" disabled={stageIndex === 0} onClick={() => setStageIndex((current) => Math.max(0, current - 1))}>
            <Icon name="arrow-left" size={15} /> Back
          </button>
          <span>Stage {stageIndex + 1} of {LESSON_STAGES.length}</span>
          <button className="btn btn-ghost" type="button" disabled={stageIndex === LESSON_STAGES.length - 1} onClick={nextStage}>
            Skip ahead <Icon name="arrow-right" size={15} />
          </button>
        </footer>
      </article>

      <div className="lesson-next">
        {nextTopic ? (
          <button type="button" onClick={() => navigate(`/learn/${nextTopic.id}`)}>
            <span><small>Next topic</small><strong>{nextTopic.title}</strong></span>
            <Icon name="arrow-right" size={19} />
          </button>
        ) : (
          <button type="button" onClick={() => navigate(`/learn/subject/${subject.id}`)}>
            <span><small>Subject complete</small><strong>Review all topics</strong></span>
            <Icon name="arrow-right" size={19} />
          </button>
        )}
      </div>
    </section>
  );
}
