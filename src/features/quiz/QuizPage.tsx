import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { SUBJECTS, type ExamBoard } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { CatalogDialog } from "../../components/study/CatalogDialog";
import {
  ExamBoardSwitch,
  SubjectGrid,
  TopicChoiceGrid,
  findSubject,
  findTopic,
} from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import { useLearningData } from "../learning/LearningDataContext";
import { CharacterAvatar } from "../characters/StudyCharacters";
import type { AssessmentQuestion, QuestionResponse } from "../../data/curriculum-registry";
import {
  createLearningSessionSeed,
  generateLearningSession,
} from "../../lib/generation/question-generator";
import { evaluateResponse, formatMarks, type EvaluationResult } from "../../lib/assessment/evaluator";
import { EvaluationFeedback, QuestionRenderer } from "../../components/assessment/QuestionRenderer";

export function QuizPage() {
  const { topicId, subjectId } = useParams();
  if (topicId) return <QuizRunner key={topicId} topicId={topicId} />;
  if (subjectId) return <QuizSubject subjectId={subjectId} />;
  return <QuizPicker />;
}

function QuizPicker() {
  const navigate = useNavigate();
  const { preferences } = useLearningData();
  const [board, setBoard] = useState<ExamBoard>(preferences.qualification);
  return (
    <section className="page">
      <PageHeader
        eyebrow="ADAPTIVE PRACTICE"
        title="Fresh questions, built around you"
        description="Every set is selected by a prerequisite-aware policy using your evidence, uncertainty, mistakes and retention risk. Marking stays deterministic."
        action={<ExamBoardSwitch value={board} onChange={setBoard} />}
      />
      <SubjectGrid board={board} onSelect={(subject) => navigate(`/quiz/subject/${subject.id}`)} />
    </section>
  );
}

function QuizSubject({ subjectId }: { subjectId: string }) {
  const navigate = useNavigate();
  const subject = findSubject(subjectId);
  if (!subject) {
    return (
      <section className="page narrow">
        <div className="empty-state card">
          <h2>Subject not found</h2>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/quiz")}>Choose a subject</button>
        </div>
      </section>
    );
  }
  return (
    <section className="page">
      <button className="back-link" type="button" onClick={() => navigate("/quiz")}>
        <Icon name="arrow-left" size={15} /> All subjects
      </button>
      <PageHeader
        eyebrow={subject.board}
        title={`${subject.name} quizzes`}
        description="Pick a topic. Every retry generates new values, examples and question formats."
      />
      <TopicChoiceGrid
        subject={subject}
        action="Start"
        onSelect={(topic) => navigate(`/quiz/${topic.id}`)}
      />
    </section>
  );
}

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

function QuizRunner({ topicId }: { topicId: string }) {
  const navigate = useNavigate();
  const { quizBest, recordQuiz } = useStudyData();
  const { recordAttempt, preferences, profile, hydrated } = useLearningData();
  const [searchParams] = useSearchParams();
  const revisionMode = searchParams.get("mode") === "revision";
  const questionStartedAt = useRef(Date.now());
  const entry = findTopic(topicId);
  const quizEntry = entry ?? { subject: SUBJECTS[0], topic: SUBJECTS[0].topics[0] };
  const [sessionNonce, setSessionNonce] = useState(() => createLearningSessionSeed(topicId));
  const session = useMemo(
    () => generateLearningSession({
      topicId: quizEntry.topic.id,
      profile,
      seed: sessionNonce,
      mode: revisionMode ? "revision" : "quiz",
    }),
    // Keep the current set stable while answers update the learner profile.
    // A new nonce intentionally creates a fresh set. Wait for local evidence
    // so a reload uses the saved learner model rather than the empty default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [quizEntry.topic.id, sessionNonce, revisionMode, hydrated]
  );
  const questions = session.questions;
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<QuestionResponse | null>(null);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [done, setDone] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [hintVisible, setHintVisible] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);

  const question = questions[index];
  const total = questions.length;

  function prepareQuestion(nextQuestion: AssessmentQuestion | undefined) {
    setResponse(nextQuestion ? initialResponse(nextQuestion) : null);
    setEvaluation(null);
    setHintVisible(false);
    setHintsUsed(0);
    questionStartedAt.current = Date.now();
  }

  useEffect(() => {
    setSessionNonce(createLearningSessionSeed(topicId));
    setIndex(0);
    setScore(0);
    setMaxScore(0);
    setDone(false);
    setEvaluation(null);
    setResponse(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId, revisionMode]);

  useEffect(() => {
    setIndex(0);
    setScore(0);
    setMaxScore(0);
    setDone(false);
    prepareQuestion(session.questions[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.seed]);

  function reset() {
    setSessionNonce(createLearningSessionSeed(`${topicId}-retry`));
    setIndex(0);
    setScore(0);
    setMaxScore(0);
    setDone(false);
    setEvaluation(null);
    setResponse(null);
  }

  function checkAnswer() {
    if (!question || evaluation || !responseReady(response)) return;
    const result = evaluateResponse(question, response);
    setEvaluation(result);
    setScore((current) => current + result.score);
    setMaxScore((current) => current + result.maxScore);
    recordAttempt({
      question,
      response,
      source: revisionMode ? "revision" : "quiz",
      hintsUsed,
      durationMs: Date.now() - questionStartedAt.current,
      policyVersion: question.policyVersion,
    });
  }

  function next() {
    if (index + 1 >= total) {
      recordQuiz(quizEntry.topic.id, maxScore ? Math.round((score / maxScore) * 100) : 0);
      setDone(true);
      return;
    }
    const nextIndex = index + 1;
    setIndex(nextIndex);
    prepareQuestion(questions[nextIndex]);
  }

  return (
    <section className="page quiz-page">
      <button className="quiz-topic-switcher" type="button" onClick={() => setPickerOpen(true)}>
        <span>
          <small>{quizEntry.subject.name}</small>
          <strong>{quizEntry.topic.title}</strong>
        </span>
        <span className="change-topic">Change topic <Icon name="arrow-right" size={14} /></span>
      </button>

      <div className="adaptive-session-note">
        <div className="adaptive-session-summary">
          <span className="adaptive-session-icon"><Icon name="shuffle" size={15} /></span>
          <span>
            <strong>Generated for your profile</strong>
            <small>{session.profileSummary}</small>
          </span>
        </div>
        <details>
          <summary>Why these questions?</summary>
          <ul>
            {session.reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
          <p>
            Difficulty range: {session.difficultyRange[0]}–{session.difficultyRange[1]} · About {Math.max(1, Math.ceil(session.estimatedSeconds / 60))} min · Fresh values, authored skill targets and versioned policy decisions.
          </p>
        </details>
      </div>

      {!done && question ? (
        <div className="card quiz-card">
          <div className="quiz-meta">
            <span>Question {index + 1} of {total}</span>
            <span>{revisionMode ? "Smart review · new retrieval set" : `${formatMarks(score)} mark${score === 1 ? "" : "s"} so far`}</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((index + (evaluation ? 1 : 0)) / total) * 100}%` }}
            />
          </div>
          <h1 className="quiz-question">{question.prompt}</h1>
          <QuestionRenderer
            question={question}
            value={response}
            onChange={(next) => { setResponse(next); setEvaluation(null); }}
            disabled={Boolean(evaluation)}
            evaluation={evaluation}
          />
          {!evaluation && (
            <div className="quiz-support">
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => { setHintVisible(true); setHintsUsed(1); }}
                disabled={hintVisible}
              >
                {hintVisible ? "Hint shown" : "Show a hint"}
              </button>
              <button className="btn btn-primary" type="button" onClick={checkAnswer} disabled={!responseReady(response)}>
                Check answer
              </button>
            </div>
          )}
          {hintVisible && !evaluation && <div className="hint-box"><strong>Hint</strong> {question.hints[0]}</div>}
          {evaluation && <EvaluationFeedback evaluation={evaluation} question={question} showCompanion />}
          {evaluation && (
            <button className="btn btn-primary quiz-next" type="button" onClick={next}>
              {index + 1 >= total ? "See my result" : "Next question"}
              <Icon name="arrow-right" size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="card quiz-result">
          <div className="quiz-result-character">
            <CharacterAvatar
              character={preferences.companion}
              mood={maxScore && score / maxScore >= 0.7 ? "celebrate" : "thinking"}
              size={104}
            />
          </div>
          <div className="result-score">
            <strong>{maxScore ? Math.round((score / maxScore) * 100) : 0}%</strong>
            <span>your score</span>
          </div>
          <p className="eyebrow">{revisionMode ? "SMART REVIEW SAVED" : "ADAPTIVE SET COMPLETE"}</p>
          <h1>{formatMarks(score)} out of {formatMarks(maxScore)} marks</h1>
          <p className="page-description">
            {revisionMode ? "Your next review has been rescheduled from this retrieval." : `Best for this topic: ${quizBest[quizEntry.topic.id] ?? 0}%`}
          </p>
          <div className="lesson-actions center">
            <button className="btn btn-primary" type="button" onClick={reset}>
              <Icon name="shuffle" size={15} /> Generate new set
            </button>
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => navigate("/tutor", { state: { prompt: `I scored ${formatMarks(score)}/${formatMarks(maxScore)} on ${quizEntry.topic.title}. Explain it again with a different example.` } })}
            >
              <Icon name="tutor" size={16} /> Review with tutor
            </button>
            {revisionMode && (
              <button className="btn btn-ghost" type="button" onClick={() => navigate("/learn")}>
                Back to learning path
              </button>
            )}
          </div>
        </div>
      )}

      <CatalogDialog
        open={pickerOpen}
        title="Choose a quiz"
        mode="topic"
        currentSubjectId={quizEntry.subject.id}
        onClose={() => setPickerOpen(false)}
        onSelectTopic={(topic) => {
          reset();
          navigate(`/quiz/${topic.id}`);
        }}
      />
    </section>
  );
}
