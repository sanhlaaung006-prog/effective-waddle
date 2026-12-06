import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ALL_TOPICS, SUBJECTS } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";

export function QuizPage() {
  const { topicId } = useParams();
  const navigate = useNavigate();
  const { quizBest, recordQuiz } = useStudyData();
  const quizEntry = ALL_TOPICS.find(({ topic }) => topic.id === topicId) ?? ALL_TOPICS[0];
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setIndex(0);
    setChosen(null);
    setScore(0);
    setDone(false);
  }, [quizEntry.topic.id]);

  const question = quizEntry.topic.quiz[index];

  function answer(optionIndex: number) {
    if (chosen !== null || !question) return;
    setChosen(optionIndex);
    if (optionIndex === question.answer) setScore((current) => current + 1);
  }

  function next() {
    if (!question) return;
    if (index + 1 >= quizEntry.topic.quiz.length) {
      const percent = Math.round((score / quizEntry.topic.quiz.length) * 100);
      recordQuiz(quizEntry.topic.id, percent);
      setDone(true);
      return;
    }
    setIndex((current) => current + 1);
    setChosen(null);
  }

  return (
    <section className="page narrow">
      <div className="section-head">
        <div>
          <h2>Quiz</h2>
          <p className="muted">One question at a time, with instant feedback and explanations.</p>
        </div>
      </div>

      <label className="field-label" htmlFor="quizTopic">Topic</label>
      <select
        id="quizTopic"
        className="select-full"
        value={quizEntry.topic.id}
        onChange={(event) => navigate(`/quiz/${event.target.value}`)}
      >
        {SUBJECTS.map((subject) => (
          <optgroup key={subject.id} label={`${subject.name} (${subject.code})`}>
            {subject.topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
          </optgroup>
        ))}
      </select>

      {!done && question ? (
        <div className="card quiz-card">
          <div className="quiz-meta">
            <span>{quizEntry.subject.name} · {quizEntry.topic.title}</span>
            <span>Q{index + 1}/{quizEntry.topic.quiz.length} · Score {score}</span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${((index + (chosen !== null ? 1 : 0)) / quizEntry.topic.quiz.length) * 100}%` }}
            />
          </div>
          <h3 className="quiz-q">{question.q}</h3>
          <div className="options">
            {question.options.map((option, optionIndex) => {
              let className = "option";
              if (chosen !== null) {
                if (optionIndex === question.answer) className += " correct";
                else if (optionIndex === chosen) className += " wrong";
              }
              return (
                <button
                  key={option}
                  type="button"
                  className={className}
                  onClick={() => answer(optionIndex)}
                  disabled={chosen !== null}
                >
                  <span className="opt-letter">{"ABCD"[optionIndex]}</span>
                  {option}
                </button>
              );
            })}
          </div>
          {chosen !== null && (
            <div className={`feedback ${chosen === question.answer ? "good" : "bad"}`}>
              <strong>{chosen === question.answer ? "Correct" : "Not quite"}</strong>{" "}
              {question.explanation}
            </div>
          )}
          {chosen !== null && (
            <button className="btn btn-primary" type="button" onClick={next}>
              {index + 1 >= quizEntry.topic.quiz.length ? "See results" : "Next question"}
              <Icon name="arrow-right" size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="card quiz-result">
          <div className="result-score">
            <strong>{Math.round((score / quizEntry.topic.quiz.length) * 100)}%</strong>
            <span>your score</span>
          </div>
          <p className="eyebrow">QUIZ COMPLETE</p>
          <h3>{score} of {quizEntry.topic.quiz.length} correct</h3>
          <p className="muted">Best score for “{quizEntry.topic.title}”: {quizBest[quizEntry.topic.id] ?? 0}%</p>
          <div className="lesson-actions center">
            <button className="btn btn-primary" type="button" onClick={() => {
              setIndex(0);
              setChosen(null);
              setScore(0);
              setDone(false);
            }}>
              <Icon name="shuffle" size={15} /> Retry topic
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => navigate("/tutor", { state: { prompt: `I scored ${score}/${quizEntry.topic.quiz.length} on ${quizEntry.topic.title}. Explain the topic again with different examples and common mistakes.` } })}
            >
              <Icon name="tutor" size={16} /> Review with tutor
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => navigate(`/learn/${quizEntry.topic.id}`)}>
              Back to Learn
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
