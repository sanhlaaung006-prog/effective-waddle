import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, subjectProgress, type ExamBoard } from "../../data/curriculum";
import { Icon, SubjectIcon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";

export function HomePage() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<ExamBoard>("IGCSE");
  const {
    completed,
    quizBest,
    knownCount,
    docs,
    totalTopics,
    doneTopics,
    chunkCount,
    connectionName,
  } = useStudyData();

  const bestScores = Object.values(quizBest);
  const avgBest = bestScores.length
    ? Math.round(bestScores.reduce((sum, score) => sum + score, 0) / bestScores.length)
    : 0;

  function continueLearning() {
    const next = SUBJECTS.flatMap((subject) =>
      subject.topics.map((topic) => ({ subject, topic }))
    ).find(({ topic }) => !completed[topic.id]);
    navigate(next ? `/learn/${next.topic.id}` : "/learn");
  }

  return (
    <section className="page">
      <div className="hero">
        <div className="hero-copy">
          <p className="eyebrow">GED AND IGCSE, IN ONE PLACE</p>
          <h1>A clearer way to prepare for your exams.</h1>
          <p className="hero-sub">
            Focused lessons, deliberate practice and a two-layer AI tutor grounded in your
            curriculum and notes. Currently using {connectionName.toLowerCase()}.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" type="button" onClick={continueLearning}>
              Continue learning <Icon name="arrow-right" size={16} />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => navigate("/tutor")}>
              Ask the tutor
            </button>
          </div>
        </div>
        <div className="hero-panel" aria-label="Your study progress">
          <div className="hero-panel-head">
            <span>Your progress</span>
            <Icon name="clock" size={17} />
          </div>
          <strong>{Math.round((doneTopics / totalTopics) * 100)}%</strong>
          <p>{doneTopics} of {totalTopics} topics complete</p>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(doneTopics / totalTopics) * 100}%` }} />
          </div>
          <button type="button" className="text-link" onClick={continueLearning}>
            Pick up where you left off <Icon name="arrow-right" size={14} />
          </button>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat card"><strong>{doneTopics}/{totalTopics}</strong><span>Topics completed</span></div>
        <div className="stat card"><strong>{bestScores.length ? `${avgBest}%` : "—"}</strong><span>Best quiz average</span></div>
        <div className="stat card"><strong>{knownCount}</strong><span>Flashcards known</span></div>
        <div className="stat card"><strong>{docs.length}</strong><span>Papers imported · {chunkCount} chunks</span></div>
      </div>

      <div className="how-grid">
        <div className="card how">
          <span className="how-num">01</span>
          <h3>Learn the essentials</h3>
          <p>Concise lessons, formulas and worked examples for each examined topic.</p>
        </div>
        <div className="card how">
          <span className="how-num">02</span>
          <h3>Practice and retain</h3>
          <p>Check your understanding with topic quizzes and revision cards.</p>
        </div>
        <div className="card how">
          <span className="how-num">03</span>
          <h3>Ask your AI tutor</h3>
          <p>Fast answers for routine questions, with a second pass for difficult problems.</p>
        </div>
      </div>

      <div className="section-head">
        <h2>Subjects</h2>
        <div className="segmented" aria-label="Exam board">
          {(["IGCSE", "GED"] as ExamBoard[]).map((item) => (
            <button key={item} type="button" className={board === item ? "active" : ""} onClick={() => setBoard(item)}>
              {item}
            </button>
          ))}
        </div>
      </div>

      <div className="subject-grid">
        {SUBJECTS.filter((subject) => subject.board === board).map((subject) => {
          const percent = subjectProgress(subject, completed);
          return (
            <article key={subject.id} className="card subject-card">
              <div className="subject-top">
                <span className="subject-icon" style={{ color: subject.color }}><SubjectIcon name={subject.icon} /></span>
                <span className="code-badge">{subject.code}</span>
              </div>
              <h3>{subject.name}</h3>
              <p>{subject.description}</p>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${percent}%` }} />
              </div>
              <div className="subject-foot">
                <small>{subject.topics.length} topics · {percent}% done</small>
                <button className="text-link" type="button" onClick={() => navigate(`/learn/${subject.topics[0].id}`)}>
                  Open subject <Icon name="arrow-right" size={14} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
