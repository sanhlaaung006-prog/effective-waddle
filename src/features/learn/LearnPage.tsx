import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ALL_TOPICS, SUBJECTS, type ExamBoard } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";

export function LearnPage() {
  const { topicId } = useParams();
  const navigate = useNavigate();
  const { completed, quizBest, toggleTopic } = useStudyData();
  const activeEntry = ALL_TOPICS.find(({ topic }) => topic.id === topicId) ?? ALL_TOPICS[0];
  const activeSubject = activeEntry.subject;
  const [board, setBoard] = useState<ExamBoard>(activeSubject.board);

  useEffect(() => {
    setBoard(activeSubject.board);
  }, [activeSubject.board]);

  function selectSubject(subjectId: string) {
    const subject = SUBJECTS.find((item) => item.id === subjectId);
    if (subject) navigate(`/learn/${subject.topics[0].id}`);
  }

  return (
    <section className="page">
      <div className="section-head">
        <div>
          <h2>Learn</h2>
          <p className="muted">Pick a subject, work through the example, then test yourself.</p>
        </div>
        <div className="segmented" aria-label="Exam board">
          {(["IGCSE", "GED"] as ExamBoard[]).map((item) => (
            <button
              key={item}
              type="button"
              className={board === item ? "active" : ""}
              onClick={() => {
                setBoard(item);
                const first = SUBJECTS.find((subject) => subject.board === item);
                if (first) navigate(`/learn/${first.topics[0].id}`);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="chip-row">
        {SUBJECTS.filter((subject) => subject.board === board).map((subject) => (
          <button
            key={subject.id}
            type="button"
            className={`chip ${activeSubject.id === subject.id ? "active" : ""}`}
            onClick={() => selectSubject(subject.id)}
          >
            {subject.name}
          </button>
        ))}
      </div>

      <div className="learn-grid">
        <aside className="topic-list card" aria-label="Topics">
          <h3>{activeSubject.name}</h3>
          <small className="muted">{activeSubject.code}</small>
          {activeSubject.topics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className={`topic-row ${activeEntry.topic.id === topic.id ? "active" : ""}`}
              onClick={() => navigate(`/learn/${topic.id}`)}
            >
              <span className={`topic-check ${completed[topic.id] ? "done" : ""}`}>
                {completed[topic.id] && <Icon name="check" size={13} />}
              </span>
              <span className="topic-row-title">{topic.title}</span>
              {quizBest[topic.id] !== undefined && <span className="best-badge">{quizBest[topic.id]}%</span>}
            </button>
          ))}
        </aside>

        <article className="card lesson" key={activeEntry.topic.id}>
          <div className="lesson-head">
            <div>
              <h3>{activeEntry.topic.title}</h3>
              <p className="muted">{activeSubject.name} · {activeSubject.code}</p>
            </div>
            <span className={`done-pill ${completed[activeEntry.topic.id] ? "on" : ""}`}>
              {completed[activeEntry.topic.id] ? <><Icon name="check" size={13} /> Completed</> : "Not completed"}
            </span>
          </div>
          <p className="lesson-summary">{activeEntry.topic.summary}</p>

          <h4>Key points</h4>
          <ul className="keypoints">
            {activeEntry.topic.keyPoints.map((point) => <li key={point}>{point}</li>)}
          </ul>

          {activeEntry.topic.formulas.length > 0 && (
            <>
              <h4>Must-know formulas</h4>
              <div className="formula-row">
                {activeEntry.topic.formulas.map((formula) => <code key={formula} className="formula-chip">{formula}</code>)}
              </div>
            </>
          )}

          <h4>Worked example</h4>
          <div className="example-box">
            <p className="example-q">{activeEntry.topic.example.question}</p>
            <ol>
              {activeEntry.topic.example.working.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <p className="example-a">Answer: <strong>{activeEntry.topic.example.answer}</strong></p>
          </div>

          <div className="lesson-actions">
            <button className="btn btn-primary" type="button" onClick={() => toggleTopic(activeEntry.topic.id)}>
              {completed[activeEntry.topic.id] ? "Mark as incomplete" : "Mark as complete"}
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => navigate(`/quiz/${activeEntry.topic.id}`)}>
              <Icon name="play" size={14} /> Practice quiz
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => navigate("/tutor", { state: { prompt: `Explain "${activeEntry.topic.title}" (${activeSubject.name}) with a simple example` } })}
            >
              <Icon name="tutor" size={16} /> Ask about this topic
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
