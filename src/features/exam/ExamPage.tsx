import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { SUBJECTS } from "../../data/curriculum";
import { findTopic } from "../../components/study/StudyCatalog";
import {
  questionsForSubject,
  type AssessmentQuestion,
  type QuestionResponse,
} from "../../data/curriculum-registry";
import { evaluateResponse, correctAnswerLabel, responseLabel, formatMarks } from "../../lib/assessment/evaluator";
import { QuestionRenderer, EvaluationFeedback } from "../../components/assessment/QuestionRenderer";
import { useLearningData } from "../learning/LearningDataContext";
import type { ExamResult } from "../learning/engine";

const EXAM_DURATION_SECONDS = 15 * 60;

function blankResponse(question: AssessmentQuestion): QuestionResponse | null {
  if (question.type === "matching") return { type: "matching", matches: question.prompts.map(() => -1) };
  if (question.type === "ordering") return { type: "ordering", order: question.items.map((_, index) => index) };
  return null;
}

export function ExamPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { recordAttempt, recordExamResult, preferences } = useLearningData();
  const preferredSubject = searchParams.get("subject") ?? (preferences.qualification === "GED" ? "ged-maths" : "igcse-maths");
  const [subjectId, setSubjectId] = useState(preferredSubject);
  const [started, setStarted] = useState(false);
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);
  const [responses, setResponses] = useState<Record<string, QuestionResponse>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(EXAM_DURATION_SECONDS);
  const [startedAt, setStartedAt] = useState(0);
  const [result, setResult] = useState<ExamResult | null>(null);
  const submitted = useRef(false);

  const subject = SUBJECTS.find((item) => item.id === subjectId) ?? SUBJECTS[0];
  const available = useMemo(() => questionsForSubject(subjectId), [subjectId]);
  const question = questions[currentIndex];
  const answeredCount = questions.filter((item) => {
    const response = responses[item.id];
    if (!response) return false;
    if (response.type === "matching") return response.matches.every((match) => match >= 0);
    return true;
  }).length;

  function buildExam(activeSubject: string): AssessmentQuestion[] {
    const bank = questionsForSubject(activeSubject);
    const seen = new Set<string>();
    const unique = bank.filter((item) => {
      if (seen.has(item.prompt)) return false;
      seen.add(item.prompt);
      return true;
    });
    const shuffle = <T,>(items: T[]): T[] => {
      const result = [...items];
      for (let index = result.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [result[index], result[swap]] = [result[swap], result[index]];
      }
      return result;
    };
    const groups = new Map<string, AssessmentQuestion[]>();
    unique.forEach((item) => groups.set(item.topicId, [...(groups.get(item.topicId) ?? []), item]));
    const shuffledGroups = [...groups.values()].map((group) => shuffle(group));
    const selected: AssessmentQuestion[] = [];
    while (selected.length < Math.min(10, unique.length)) {
      let added = false;
      shuffledGroups.forEach((group) => {
        const next = group.shift();
        if (next && selected.length < 10) {
          selected.push(next);
          added = true;
        }
      });
      if (!added) break;
    }
    return selected;
  }

  function startExam() {
    const examQuestions = buildExam(subjectId);
    if (!examQuestions.length) return;
    setQuestions(examQuestions);
    setResponses({});
    setFlagged(new Set());
    setCurrentIndex(0);
    setSecondsLeft(EXAM_DURATION_SECONDS);
    setStartedAt(Date.now());
    submitted.current = false;
    setResult(null);
    setStarted(true);
  }

  function finishExam() {
    if (submitted.current) return;
    submitted.current = true;
    const finishedAt = Date.now();
    let score = 0;
    let maxScore = 0;
    questions.forEach((item) => {
      const evaluation = evaluateResponse(item, responses[item.id] ?? null);
      score += evaluation.score;
      maxScore += evaluation.maxScore;
      recordAttempt({
        question: item,
        response: responses[item.id] ?? null,
        source: "exam",
        hintsUsed: 0,
        durationMs: Math.round((finishedAt - startedAt) / Math.max(1, questions.length)),
        timestamp: finishedAt,
      });
    });
    const examResult: ExamResult = {
      id: `exam-${finishedAt}`,
      subjectId,
      startedAt,
      finishedAt,
      durationSeconds: Math.round((finishedAt - startedAt) / 1000),
      questionIds: questions.map((item) => item.id),
      responses,
      score,
      maxScore,
      percent: maxScore ? Math.round((score / maxScore) * 100) : 0,
      flaggedIds: [...flagged],
    };
    recordExamResult(examResult);
    setResult(examResult);
  }

  useEffect(() => {
    if (!started || result) return;
    const deadline = startedAt + EXAM_DURATION_SECONDS * 1000;
    const updateRemaining = () => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [started, result, startedAt]);

  useEffect(() => {
    if (started && !result && secondsLeft === 0) finishExam();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, started, result]);

  useEffect(() => {
    if (!started || result) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [started, result]);

  function changeResponse(response: QuestionResponse) {
    setResponses((current) => ({ ...current, [question.id]: response }));
  }

  function toggleFlag() {
    setFlagged((current) => {
      const next = new Set(current);
      if (next.has(question.id)) next.delete(question.id);
      else next.add(question.id);
      return next;
    });
  }

  if (result) {
    const topicBreakdown = new Map<string, { score: number; max: number }>();
    questions.forEach((item) => {
      const evaluation = evaluateResponse(item, result.responses[item.id] ?? null);
      const current = topicBreakdown.get(item.topicId) ?? { score: 0, max: 0 };
      current.score += evaluation.score;
      current.max += evaluation.maxScore;
      topicBreakdown.set(item.topicId, current);
    });
    return (
      <section className="page exam-results-page">
        <PageHeader
          eyebrow="EXAMINATION COMPLETE"
          title={`${result.percent}% · ${formatMarks(result.score)}/${formatMarks(result.maxScore)} marks`}
          description={`${subject.name} · ${questions.length} questions · ${Math.floor(result.durationSeconds / 60)}m ${result.durationSeconds % 60}s · Original TutorTwin practice, not an official paper.`}
          action={<button className="btn btn-primary" type="button" onClick={() => setResult(null)}>New examination</button>}
        />
        <div className="exam-score-overview card">
          <div className="exam-score-ring" style={{ "--score": `${result.percent * 3.6}deg` } as React.CSSProperties}>
            <strong>{result.percent}%</strong><span>score</span>
          </div>
          <div>
            <h2>Question review</h2>
            <p className="muted">Every mark was calculated by the deterministic assessment engine. Use the review below to correct mistakes, then revisit them in your mistake notebook.</p>
            <div className="row-actions">
              <button className="btn btn-secondary" type="button" onClick={() => navigate("/mistakes")}>Open mistake notebook</button>
              <button className="btn btn-ghost" type="button" onClick={() => navigate("/revision")}>Go to revision</button>
            </div>
          </div>
        </div>
        <section className="card exam-topic-breakdown">
          <div className="section-head"><div><p className="eyebrow">DIAGNOSTIC</p><h2>Topic performance</h2></div></div>
          <div className="exam-topic-list">
            {[...topicBreakdown.entries()].map(([topicId, value]) => {
              const entry = findTopic(topicId);
              const percent = value.max ? Math.round((value.score / value.max) * 100) : 0;
              return (
                <button key={topicId} type="button" onClick={() => navigate(`/learn/${topicId}`)}>
                  <span>{entry?.topic.title ?? topicId}</span>
                  <span className="mastery-bar"><i style={{ width: `${percent}%` }} /></span>
                  <strong>{formatMarks(value.score)}/{formatMarks(value.max)}</strong>
                </button>
              );
            })}
          </div>
        </section>
        <div className="exam-review-list">
          {questions.map((item, index) => {
            const response = result.responses[item.id] ?? null;
            const evaluation = evaluateResponse(item, response);
            return (
              <article key={item.id} className="card exam-review-item">
                <div className="exam-review-head">
                  <span className="opt-letter">{index + 1}</span>
                  <div><small>{findTopic(item.topicId)?.topic.title ?? item.topicId}</small><h3>{item.prompt}</h3></div>
                  <span className={`score-pill ${evaluation.correct ? "good" : ""}`}>{formatMarks(evaluation.score)}/{formatMarks(evaluation.maxScore)}</span>
                </div>
                <div className="exam-answer-line"><span>Your answer</span><strong>{responseLabel(item, response)}</strong></div>
                {!evaluation.correct && <div className="exam-answer-line"><span>Correct answer</span><strong>{correctAnswerLabel(item)}</strong></div>}
                <EvaluationFeedback evaluation={evaluation} question={item} />
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  if (!started) {
    return (
      <section className="page exam-page">
        <PageHeader
          eyebrow="EXAMINATION SIMULATOR"
          title="Practice under real constraints"
          description="A timed, original practice examination with question navigation, flags and deterministic marks. This is not an official examination paper."
        />
        <div className="exam-setup card">
          <label className="field-label" htmlFor="exam-subject">Qualification and subject</label>
          <select id="exam-subject" className="select-full" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            {SUBJECTS.map((item) => (
              <option key={item.id} value={item.id}>{item.board} · {item.name}</option>
            ))}
          </select>
          <div className="exam-rules">
            <div><Icon name="clock" size={18} /><span><strong>15 minutes</strong><small>Visible countdown timer</small></span></div>
            <div><Icon name="file" size={18} /><span><strong>Up to 10 questions</strong><small>{available.length} validated questions in this bank</small></span></div>
            <div><Icon name="check" size={18} /><span><strong>Deterministic marking</strong><small>No AI needed to calculate your result</small></span></div>
            <div><Icon name="bookmark" size={18} /><span><strong>Flag and navigate</strong><small>Review before you submit</small></span></div>
          </div>
          <button className="btn btn-primary btn-wide" type="button" onClick={startExam} disabled={!available.length}>
            Start examination <Icon name="arrow-right" size={16} />
          </button>
        </div>
      </section>
    );
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  return (
    <section className="page exam-session-page">
      <header className="exam-session-header">
        <div>
          <p className="eyebrow">ORIGINAL PRACTICE · {subject.name}</p>
          <h1>{findTopic(question.topicId)?.topic.title ?? subject.name}</h1>
        </div>
        <div className={`exam-timer ${secondsLeft <= 60 ? "urgent" : ""}`} role="timer" aria-live="polite">
          <Icon name="clock" size={16} /> {minutes}:{String(seconds).padStart(2, "0")}
        </div>
      </header>

      <div className="exam-session-layout">
        <main className="card exam-question-panel">
          <div className="exam-question-meta">
            <span>Question {currentIndex + 1} of {questions.length}</span>
            <button type="button" className={`flag-button ${flagged.has(question.id) ? "active" : ""}`} onClick={toggleFlag} aria-pressed={flagged.has(question.id)}>
              <Icon name="bookmark" size={15} /> {flagged.has(question.id) ? "Flagged" : "Flag"}
            </button>
          </div>
          <h2>{question.prompt}</h2>
          <QuestionRenderer
            question={question}
            value={responses[question.id] ?? blankResponse(question)}
            onChange={changeResponse}
          />
          <div className="exam-nav-actions">
            <button className="btn btn-secondary" type="button" disabled={currentIndex === 0} onClick={() => setCurrentIndex((current) => current - 1)}>
              <Icon name="arrow-left" size={15} /> Previous
            </button>
            {currentIndex < questions.length - 1 ? (
              <button className="btn btn-primary" type="button" onClick={() => setCurrentIndex((current) => current + 1)}>
                Next <Icon name="arrow-right" size={15} />
              </button>
            ) : (
              <button className="btn btn-primary" type="button" onClick={finishExam}>Submit examination</button>
            )}
          </div>
        </main>

        <aside className="card exam-navigator">
          <div className="section-head"><div><p className="eyebrow">NAVIGATOR</p><h2>{answeredCount}/{questions.length} answered</h2></div></div>
          <div className="exam-question-grid">
            {questions.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`${index === currentIndex ? "current" : ""} ${responses[item.id] ? "answered" : ""} ${flagged.has(item.id) ? "flagged" : ""}`}
                onClick={() => setCurrentIndex(index)}
                aria-label={`Question ${index + 1}${responses[item.id] ? ", answered" : ""}${flagged.has(item.id) ? ", flagged" : ""}`}
              >
                {index + 1}
              </button>
            ))}
          </div>
          <div className="exam-legend">
            <span><i className="answered" /> Answered</span>
            <span><i className="flagged" /> Flagged</span>
            <span><i /> Unanswered</span>
          </div>
          <button className="btn btn-secondary btn-wide" type="button" onClick={() => setCurrentIndex(questions.findIndex((item) => !responses[item.id]) >= 0 ? questions.findIndex((item) => !responses[item.id]) : currentIndex)}>
            Jump to unanswered
          </button>
          <button className="btn btn-primary btn-wide" type="button" onClick={finishExam}>Finish now</button>
        </aside>
      </div>
    </section>
  );
}
