import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { findQuestion, type QuestionResponse } from "../../data/curriculum-registry";
import { evaluateResponse, responseLabel, correctAnswerLabel } from "../../lib/assessment/evaluator";
import { EvaluationFeedback, QuestionRenderer } from "../../components/assessment/QuestionRenderer";
import { useLearningData } from "../learning/LearningDataContext";
import type { MistakeRecord } from "../learning/engine";

function questionFor(mistake: MistakeRecord) {
  return mistake.question ?? findQuestion(mistake.questionId);
}

export function MistakesPage() {
  const navigate = useNavigate();
  const { snapshot, recordAttempt } = useLearningData();
  const [showResolved, setShowResolved] = useState(false);
  const [active, setActive] = useState<MistakeRecord | null>(null);
  const [response, setResponse] = useState<QuestionResponse | null>(null);
  const [checked, setChecked] = useState<ReturnType<typeof evaluateResponse> | null>(null);

  const mistakes = useMemo(() => {
    const all = Object.values(snapshot.mistakes).sort((a, b) => b.lastWrongAt - a.lastWrongAt);
    return all.filter((mistake) => showResolved || !mistake.resolvedAt);
  }, [snapshot.mistakes, showResolved]);

  const unresolved = Object.values(snapshot.mistakes).filter((mistake) => !mistake.resolvedAt).length;
  const resolved = Object.values(snapshot.mistakes).filter((mistake) => mistake.resolvedAt).length;

  function openMistake(mistake: MistakeRecord) {
    setActive(mistake);
    setResponse(null);
    setChecked(null);
  }

  function checkAnswer() {
    if (!active || !response) return;
    const question = questionFor(active);
    if (!question) return;
    const evaluation = evaluateResponse(question, response);
    setChecked(evaluation);
    recordAttempt({
      question,
      response,
      source: "mistake-notebook",
      hintsUsed: 0,
      durationMs: 0,
      policyVersion: question.policyVersion,
    });
  }

  function nextMistake() {
    if (!active) return;
    const index = mistakes.findIndex((mistake) => mistake.questionId === active.questionId);
    const next = mistakes[index + 1] ?? mistakes[0];
    if (next) openMistake(next);
  }

  return (
    <section className="page mistakes-page">
      <PageHeader
        eyebrow="ERROR-DRIVEN LEARNING"
        title="Mistake notebook"
        description="Every incorrect answer is saved once, then resolved only when you get it right again."
        action={
          <button className="btn btn-secondary" type="button" onClick={() => setShowResolved((current) => !current)}>
            {showResolved ? "Hide resolved" : "Show resolved"}
          </button>
        }
      />

      <div className="learning-stat-grid">
        <article className="learning-stat"><span>To resolve</span><strong>{unresolved}</strong><small>active mistakes</small></article>
        <article className="learning-stat"><span>Resolved</span><strong>{resolved}</strong><small>proven again</small></article>
        <article className="learning-stat"><span>Total saved</span><strong>{Object.keys(snapshot.mistakes).length}</strong><small>unique questions</small></article>
      </div>

      {mistakes.length === 0 ? (
        <div className="card empty-state">
          <Icon name="check" size={28} />
          <h2>{showResolved ? "No mistakes recorded yet" : "Nothing left to resolve"}</h2>
          <p>{showResolved ? "Answer a quiz and any incorrect question will appear here for later practice." : "Your current mistakes are resolved. Keep that recall strong with smart review."}</p>
          <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Go to lessons</button>
        </div>
      ) : (
        <div className="mistake-layout">
          <div className="mistake-list">
            {mistakes.map((mistake) => {
              const question = questionFor(mistake);
              return (
                <button
                  key={mistake.questionId}
                  type="button"
                  className={`mistake-item ${active?.questionId === mistake.questionId ? "active" : ""} ${mistake.resolvedAt ? "resolved" : ""}`}
                  onClick={() => openMistake(mistake)}
                >
                  <span className={`mistake-status ${mistake.resolvedAt ? "resolved" : ""}`}>
                    <Icon name={mistake.resolvedAt ? "check" : "x"} size={14} />
                  </span>
                  <span className="mistake-item-copy">
                    <strong>{question?.prompt ?? "Saved question"}</strong>
                    <small>{mistake.question?.id.startsWith("generated:") ? "Generated variation · " : ""}{mistake.wrongCount} miss{mistake.wrongCount === 1 ? "" : "es"} · last answer: {mistake.lastAnswer}</small>
                  </span>
                  <Icon name="chevron-right" size={15} />
                </button>
              );
            })}
          </div>

          <section className="card mistake-practice">
            {active ? (
              (() => {
                const question = questionFor(active);
                if (!question) return <p className="muted">This question is no longer available in the current curriculum package.</p>;
                return (
                  <>
                    <p className="eyebrow">RETRY</p>
                    <h2>{question.prompt}</h2>
                    <QuestionRenderer
                      question={question}
                      value={response}
                      onChange={(next) => { setResponse(next); setChecked(null); }}
                      disabled={Boolean(checked)}
                      evaluation={checked}
                    />
                    {checked && <EvaluationFeedback evaluation={checked} question={question} showCompanion />}
                    <div className="row-actions">
                      {!checked ? (
                        <button className="btn btn-primary" type="button" onClick={checkAnswer} disabled={!response}>
                          Check answer
                        </button>
                      ) : (
                        <button className="btn btn-primary" type="button" onClick={nextMistake}>
                          Next mistake <Icon name="arrow-right" size={15} />
                        </button>
                      )}
                      <button
                        className="btn btn-ghost"
                        type="button"
                        onClick={() => navigate("/tutor", { state: { prompt: `Help me understand this question without giving the answer away: ${question.prompt}` } })}
                      >
                        <Icon name="tutor" size={15} /> Ask tutor
                      </button>
                    </div>
                  </>
                );
              })()
            ) : (
              <div className="empty-state compact">
                <Icon name="arrow-left" size={22} />
                <h3>Choose a saved mistake</h3>
                <p>Answer it again without hints. A correct retry marks it resolved.</p>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
