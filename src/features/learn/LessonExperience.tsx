import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import type { AssessmentQuestion, QuestionResponse } from "../../data/curriculum-registry";
import { Icon } from "../../components/ui/Icon";
import { QuestionRenderer } from "../../components/assessment/QuestionRenderer";
import { findTopic } from "../../components/study/StudyCatalog";
import { CharacterAvatar } from "../characters/StudyCharacters";
import { characterFor } from "../characters/character-data";
import { estimateMastery } from "../../domain/learning/model";
import type { LessonPlan } from "../../domain/learning/lesson-policy";
import { findSkill, prerequisitesFor, type SkillDefinition } from "../../domain/learning/skills";
import { correctAnswerLabel, evaluateResponse, formatMarks, type EvaluationResult } from "../../lib/assessment/evaluator";
import { useLearningData } from "../learning/LearningDataContext";

export function initialResponse(question: AssessmentQuestion): QuestionResponse | null {
  if (question.type === "matching") return { type: "matching", matches: question.prompts.map(() => -1) };
  if (question.type === "ordering") return { type: "ordering", order: question.items.map((_, index) => index) };
  return null;
}

export function responseReady(response: QuestionResponse | null): boolean {
  if (!response) return false;
  if (response.type === "multiple-select") return response.indices.length > 0;
  if (response.type === "numeric" || response.type === "short-text") return response.value.trim().length > 0;
  if (response.type === "matching") return response.matches.every((match) => match >= 0);
  return true;
}

function instructionFor(question: AssessmentQuestion): string {
  if (question.type === "multiple-choice") return "Choose one answer.";
  if (question.type === "multiple-select") return "Select every answer that applies.";
  if (question.type === "true-false") return "Decide whether the statement is true or false.";
  if (question.type === "matching") return "Match each prompt to the right answer.";
  if (question.type === "ordering") return "Put the steps in the right order.";
  return "Type your answer, then check it.";
}

export function LessonMission({
  skill,
  onContinue,
  nextLabel,
}: {
  skill: SkillDefinition;
  onContinue: () => void;
  nextLabel: string;
}) {
  const { snapshot, preferences } = useLearningData();
  const estimate = estimateMastery(snapshot.skills[skill.id]);
  const prerequisites = prerequisitesFor(skill);
  const companion = characterFor(preferences.companion);

  return (
    <section className="lesson-section lesson-stage lesson-mission">
      <div className="mission-hero">
        <div className="mission-avatar" aria-hidden="true">
          <CharacterAvatar character={companion.id} mood="wave" size={112} />
        </div>
        <div className="mission-copy">
          <p className="eyebrow">YOUR MISSION · AUTHORED PERFORMANCE</p>
          <h2>{skill.title}</h2>
          <p className="mission-performance">{skill.performance}</p>
        </div>
      </div>

      <div className="mission-meta" aria-label="Lesson details">
        <span><Icon name="clock" size={15} /> About 5 min</span>
        <span><Icon name="shuffle" size={15} /> Adapts to you</span>
        <span><Icon name="trophy" size={15} /> Evidence, not guesswork</span>
      </div>

      <ol className="mission-loop" aria-label="Learning loop">
        <li><span>1</span><strong>Discover</strong><small>See the idea</small></li>
        <li><span>2</span><strong>Try it</strong><small>Get instant feedback</small></li>
        <li><span>3</span><strong>Prove it</strong><small>Answer independently</small></li>
      </ol>

      <details className="lesson-details">
        <summary>Why this lesson and your starting point</summary>
        <div className="lesson-evidence-grid">
          <span><strong>{estimate.evidenceCount ? `${Math.round(estimate.probability * 100)}%` : "—"}</strong><small>success estimate</small></span>
          <span><strong>{estimate.confidenceLabel}</strong><small>model confidence</small></span>
          <span><strong>{estimate.evidenceCount ? `${Math.round(estimate.retrievability * 100)}%` : "—"}</strong><small>current recall</small></span>
        </div>
        {prerequisites.length > 0 && (
          <div className="prerequisite-list">
            <strong>Prerequisites</strong>
            {prerequisites.map((prerequisite) => {
              const ready = estimateMastery(snapshot.skills[prerequisite.id]).probability >= 0.72;
              return <span key={prerequisite.id} className={ready ? "ready" : ""}>{ready ? "✓" : "○"} {prerequisite.title}</span>;
            })}
          </div>
        )}
        {skill.misconceptions[0] && (
          <p className="detail-note"><strong>Common trap:</strong> {skill.misconceptions[0].label}</p>
        )}
      </details>

      <button className="btn btn-primary btn-big mission-cta" type="button" onClick={onContinue}>
        {nextLabel} <Icon name="arrow-right" size={17} />
      </button>
    </section>
  );
}

export function LessonModel({
  skill,
  topicId,
  onContinue,
}: {
  skill: SkillDefinition;
  topicId: string;
  onContinue: () => void;
}) {
  const entry = findTopic(topicId);
  const [phase, setPhase] = useState(0);
  const [revealed, setRevealed] = useState(1);
  const [trapOpen, setTrapOpen] = useState(false);
  if (!entry) return null;
  const { topic } = entry;
  const misconception = skill.misconceptions[0];
  const phaseCount = misconception ? 3 : 2;
  const working = topic.example.working;
  const allRevealed = revealed >= working.length;
  const phaseLabels = ["The idea", "Worked example", ...(misconception ? ["Spot the trap"] : [])];

  function continueFromExample() {
    if (misconception) setPhase(2);
    else onContinue();
  }

  return (
    <section className="lesson-section lesson-stage interactive-model">
      <div className="micro-progress" aria-label="Concept steps">
        {phaseLabels.map((label, index) => (
          <button
            key={label}
            type="button"
            className={index === phase ? "active" : index < phase ? "done" : ""}
            onClick={() => index < phase && setPhase(index)}
            disabled={index > phase}
            aria-current={index === phase ? "step" : undefined}
          >
            <span>{index < phase ? "✓" : index + 1}</span>
            {label}
          </button>
        ))}
      </div>

      <div className="model-phase" key={phase}>
        {phase === 0 && (
          <>
            <div className="concept-visual" aria-hidden="true">
              <span className="concept-ring ring-one" />
              <span className="concept-ring ring-two" />
              <span className="concept-core"><Icon name="book" size={30} /></span>
              <i className="concept-dot dot-one" />
              <i className="concept-dot dot-two" />
              <i className="concept-dot dot-three" />
            </div>
            <p className="eyebrow">THE BIG IDEA · {skill.title.toUpperCase()}</p>
            <h2>{skill.teachingFocus}</h2>
            <p className="model-supporting-copy">{topic.summary}</p>
            {topic.formulas.length > 0 && (
              <div className="formula-row">
                {topic.formulas.map((formula) => <code key={formula} className="formula-chip">{formula}</code>)}
              </div>
            )}
            <button className="btn btn-primary btn-big" type="button" onClick={() => setPhase(1)}>
              See it in action <Icon name="arrow-right" size={17} />
            </button>
          </>
        )}

        {phase === 1 && (
          <>
            <p className="eyebrow">WORKED EXAMPLE · REVEAL EACH MOVE</p>
            <h2>{topic.example.question}</h2>
            <ol className="worked-steps" aria-live="polite">
              {working.slice(0, revealed).map((line, index) => (
                <li key={`${line}-${index}`} style={{ "--step-index": index } as CSSProperties}>
                  <span>{index + 1}</span>
                  <p>{line}</p>
                </li>
              ))}
            </ol>
            {!allRevealed ? (
              <div className="model-reveal-row">
                <span>{revealed} of {working.length} steps revealed</span>
                <button className="btn btn-secondary" type="button" onClick={() => setRevealed((count) => Math.min(working.length, count + 1))}>
                  Reveal next step <Icon name="chevron-right" size={16} />
                </button>
              </div>
            ) : (
              <div className="worked-answer">
                <div>
                  <span>Answer</span>
                  <strong>{topic.example.answer}</strong>
                </div>
                <button className="btn btn-primary" type="button" onClick={continueFromExample}>
                  {misconception ? "One last thing" : "Try one yourself"} <Icon name="arrow-right" size={16} />
                </button>
              </div>
            )}
          </>
        )}

        {phase === 2 && misconception && (
          <>
            <p className="eyebrow">SPOT THE TRAP · THEN FIX IT</p>
            <h2>A common mistake to watch for</h2>
            <button
              type="button"
              className={`trap-card ${trapOpen ? "open" : ""}`}
              onClick={() => setTrapOpen(true)}
              aria-expanded={trapOpen}
            >
              <span className="trap-icon"><Icon name="x" size={19} /></span>
              <span>
                <small>THE TRAP</small>
                <strong>{misconception.label}</strong>
              </span>
              {!trapOpen && <em>Tap to reveal the fix</em>}
            </button>
            {trapOpen && (
              <div className="trap-fix">
                <span className="trap-fix-icon"><Icon name="check" size={18} /></span>
                <div>
                  <strong>A better move</strong>
                  <p>{misconception.remediation}</p>
                </div>
              </div>
            )}
            <button className="btn btn-primary btn-big" type="button" onClick={onContinue} disabled={!trapOpen}>
              {trapOpen ? "Got it — let’s practise" : "Reveal the fix to continue"} <Icon name="arrow-right" size={17} />
            </button>
          </>
        )}
      </div>
      <span className="sr-only">Concept step {phase + 1} of {phaseCount}</span>
    </section>
  );
}

function LessonFeedback({
  evaluation,
  question,
  onContinue,
  continueLabel = "Continue",
}: {
  evaluation: EvaluationResult;
  question: AssessmentQuestion;
  onContinue: () => void;
  continueLabel?: string;
}) {
  const { preferences } = useLearningData();
  const companion = characterFor(preferences.companion);
  const good = evaluation.correct;
  return (
    <div className={`lesson-feedback ${good ? "good" : "bad"}`} role="status" aria-live="polite">
      <span className="lesson-feedback-avatar">
        <CharacterAvatar character={companion.id} mood={good ? "happy" : "thinking"} size={54} />
      </span>
      <div className="lesson-feedback-copy">
        <strong>{good ? "Nice work!" : evaluation.score > 0 ? "Almost there" : "Not quite yet"}</strong>
        <p>{evaluation.feedback}</p>
        {!good && <p>Correct answer: <strong>{correctAnswerLabel(question)}</strong></p>}
      </div>
      <button className={`btn ${good ? "btn-primary" : "btn-secondary"}`} type="button" onClick={onContinue}>
        {continueLabel} <Icon name="arrow-right" size={16} />
      </button>
    </div>
  );
}

export function LessonPractice({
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
      policyVersion: question.policyVersion,
    });
  }

  return (
    <div className="lesson-practice">
      <div className="exercise-meta">
        <span className="exercise-kind">{label ?? (allowHint ? "GUIDED PRACTICE" : "YOUR TURN")}</span>
        <span className="exercise-xp"><Icon name="trophy" size={13} /> Earn XP</span>
      </div>
      <h2>{question.prompt}</h2>
      <p className="exercise-instruction">{instructionFor(question)}</p>
      <QuestionRenderer
        question={question}
        value={response}
        onChange={(next) => { setResponse(next); setEvaluation(null); }}
        disabled={Boolean(evaluation)}
        evaluation={evaluation}
      />
      {hintVisible && !evaluation && <div className="hint-box"><strong>Hint</strong> {question.hints[0]}</div>}
      {!evaluation ? (
        <div className="lesson-actionbar">
          {allowHint ? (
            <button
              className="btn btn-ghost" type="button"
              onClick={() => { setHintVisible(true); setHintsUsed(1); }}
              disabled={hintVisible}
            >
              {hintVisible ? "Hint shown" : "Need a hint?"}
            </button>
          ) : <span />}
          <button className="btn btn-primary btn-check" type="button" onClick={check} disabled={!responseReady(response)}>
            Check answer <Icon name="check" size={16} />
          </button>
        </div>
      ) : (
        <LessonFeedback evaluation={evaluation} question={question} onContinue={onContinue} />
      )}
    </div>
  );
}

export function MasteryCheck({
  questions,
  onContinue,
  onRemediate,
  diagnostic = false,
}: {
  questions: AssessmentQuestion[];
  onContinue: () => void;
  onRemediate: () => void;
  diagnostic?: boolean;
}) {
  const { recordAttempt, preferences } = useLearningData();
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<QuestionResponse | null>(() => initialResponse(questions[0]));
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [score, setScore] = useState(0);
  const [startedAt, setStartedAt] = useState(Date.now());
  const question = questions[index];
  const complete = index >= questions.length;
  const companion = characterFor(preferences.companion);

  function check() {
    if (!question || !responseReady(response)) return;
    const result = evaluateResponse(question, response);
    setEvaluation(result);
    setScore((current) => current + result.score);
    recordAttempt({
      question,
      response,
      source: "lesson",
      hintsUsed: 0,
      durationMs: Date.now() - startedAt,
      policyVersion: question.policyVersion,
    });
  }

  function next() {
    const nextIndex = index + 1;
    setIndex(nextIndex);
    setResponse(nextIndex < questions.length ? initialResponse(questions[nextIndex]) : null);
    setEvaluation(null);
    setStartedAt(Date.now());
  }

  if (complete) {
    const max = questions.reduce((sum, item) => sum + item.marks, 0);
    const successful = max > 0 && Math.abs(score - max) < 0.001;
    return (
      <section className="lesson-section lesson-stage mastery-result">
        <div className={`mastery-result-avatar ${successful ? "success" : "retry"}`}>
          <CharacterAvatar character={companion.id} mood={successful ? "celebrate" : "thinking"} size={104} />
        </div>
        <p className="eyebrow">{diagnostic ? "DIAGNOSTIC COMPLETE" : "INDEPENDENT CHECK COMPLETE"}</p>
        <h2>{successful ? "You’ve got it!" : "Let’s strengthen that"}</h2>
        <div className="result-score"><strong>{formatMarks(score)}/{formatMarks(max)}</strong><span>independent marks</span></div>
        <p className="mastery-result-copy">
          {successful
            ? "Those answers were completed without hints. The learner model will still check retention later."
            : "A quick rebuild with a different example is next. Mistakes are useful evidence, not a failure."}
        </p>
        <div className="row-actions centered">
          <button className="btn btn-primary btn-big" type="button" onClick={successful ? onContinue : onRemediate}>
            {successful ? "See my progress" : "Rebuild with a fresh example"} <Icon name="arrow-right" size={16} />
          </button>
          {!successful && <button className="btn btn-ghost" type="button" onClick={onContinue}>Continue anyway</button>}
        </div>
      </section>
    );
  }

  return (
    <section className="lesson-section lesson-stage mastery-check" key={question.id}>
      <div className="exercise-meta">
        <span className="exercise-kind">{diagnostic ? "QUICK DIAGNOSTIC" : "NO-HINT CHECK"} · {index + 1}/{questions.length}</span>
        <span className="check-dots" aria-hidden="true">
          {questions.map((item, dot) => <i key={item.id} className={dot < index ? "done" : dot === index ? "active" : ""} />)}
        </span>
      </div>
      <h2>{question.prompt}</h2>
      <p className="exercise-instruction">{instructionFor(question)}</p>
      <QuestionRenderer
        question={question}
        value={response}
        onChange={(next) => { setResponse(next); setEvaluation(null); }}
        disabled={Boolean(evaluation)}
        evaluation={evaluation}
      />
      {!evaluation ? (
        <div className="lesson-actionbar">
          <span className="no-hint-note"><Icon name="shield" size={14} /> Independent evidence</span>
          <button className="btn btn-primary btn-check" type="button" onClick={check} disabled={!responseReady(response)}>
            Check answer <Icon name="check" size={16} />
          </button>
        </div>
      ) : (
        <LessonFeedback
          evaluation={evaluation}
          question={question}
          onContinue={next}
          continueLabel={index + 1 === questions.length ? "Finish check" : "Next challenge"}
        />
      )}
    </section>
  );
}

function Celebration() {
  return (
    <div className="lesson-celebration" aria-hidden="true">
      {Array.from({ length: 16 }, (_, index) => (
        <i
          key={index}
          style={{
            "--confetti-x": `${((index % 8) - 3.5) * 28}px`,
            "--confetti-y": `${-30 - (index % 4) * 22}px`,
            "--confetti-r": `${index * 31}deg`,
            "--confetti-delay": `${(index % 5) * 45}ms`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function LessonSummary({
  plan,
  topicId,
  isDone,
  onComplete,
}: {
  plan: LessonPlan;
  topicId: string;
  isDone: boolean;
  onComplete: () => void;
}) {
  const navigate = useNavigate();
  const { snapshot } = useLearningData();
  const completionAwarded = snapshot.lessonXpAwards.includes(topicId);
  return (
    <section className="lesson-section lesson-stage lesson-summary">
      <div className="summary-hero">
        <Celebration />
        <div className="summary-trophy"><Icon name="trophy" size={30} /></div>
        <p className="eyebrow">{isDone ? "LESSON COMPLETE" : "FINISH LINE"}</p>
        <h2>{isDone ? "Brilliant work!" : "You made it through!"}</h2>
        <p>
          {isDone
            ? "Your completion and skill evidence are saved on this device."
            : "Save your completion, then come back later for a quick retrieval check."}
        </p>
      </div>

      <div className="summary-rewards">
        <span><Icon name="check" size={16} /><strong>{plan.targetSkillIds.length}</strong><small>skills practised</small></span>
        <span>
          <Icon name="trophy" size={16} />
          <strong>{isDone || completionAwarded ? "✓" : "+20"}</strong>
          <small>{isDone || completionAwarded ? "bonus earned" : "completion XP"}</small>
        </span>
        <span><Icon name="clock" size={16} /><strong>Smart</strong><small>next review</small></span>
      </div>

      <details className="lesson-details evidence-details">
        <summary>See the evidence behind your progress</summary>
        <p className="detail-note">Completion records activity. Skill estimates update only from independently answered questions.</p>
        <div className="lesson-evidence-list">
          {plan.targetSkillIds.map((skillId) => {
            const skill = findSkill(skillId);
            const estimate = estimateMastery(snapshot.skills[skillId]);
            if (!skill) return null;
            return (
              <article key={skillId}>
                <span><strong>{skill.title}</strong><small>{estimate.evidenceCount ? `${Math.round(estimate.probability * 100)}% success · ${estimate.confidenceLabel} confidence · ${Math.round(estimate.retrievability * 100)}% recall` : "No assessment evidence yet"}</small></span>
              </article>
            );
          })}
        </div>
      </details>

      <div className="summary-next-card">
        <Icon name="clock" size={19} />
        <div><strong>Your next review adapts to your memory</strong><p>The half-life model schedules each skill from real recall, not a fixed 1/3/7/14-day ladder.</p></div>
        <button className="btn btn-secondary" type="button" onClick={() => navigate(`/quiz/${topicId}`)}>Practise this topic</button>
      </div>

      <div className="lesson-footer">
        <button className="btn btn-primary btn-big" type="button" onClick={onComplete}>
          {isDone ? <><Icon name="check" size={15} /> Back to learning path</> : "Finish & collect XP"}
        </button>
        <button className="btn btn-secondary" type="button" onClick={() => navigate(`/quiz/${topicId}`)}>
          More practice <Icon name="arrow-right" size={15} />
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => navigate("/tutor", { state: { prompt: `Help me with ${plan.title}. Ask me to explain my reasoning before giving a hint.` } })}
        >
          <Icon name="tutor" size={16} /> Explain it to me
        </button>
      </div>
    </section>
  );
}

