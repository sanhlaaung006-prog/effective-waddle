import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, type ExamBoard, type Subject } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { ExamBoardSwitch, SubjectGrid } from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";

const QUICK_ACTIONS = [
  { to: "/quiz", icon: "quiz" as const, title: "Quick quiz", text: "Five minutes of practice" },
  { to: "/cards", icon: "cards" as const, title: "Review cards", text: "Keep key ideas fresh" },
  { to: "/tutor", icon: "tutor" as const, title: "Ask a question", text: "Get a step-by-step answer" },
];

export function HomePage() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<ExamBoard>("IGCSE");
  const { completed, quizBest, knownCount, totalTopics, doneTopics } = useStudyData();

  const bestScores = Object.values(quizBest);
  const avgBest = bestScores.length
    ? Math.round(bestScores.reduce((sum, score) => sum + score, 0) / bestScores.length)
    : 0;
  const percent = totalTopics ? Math.round((doneTopics / totalTopics) * 100) : 0;

  function continueLearning() {
    const next = SUBJECTS.flatMap((subject) =>
      subject.topics.map((topic) => ({ subject, topic }))
    ).find(({ topic }) => !completed[topic.id]);
    navigate(next ? `/learn/${next.topic.id}` : "/learn");
  }

  function selectSubject(subject: Subject) {
    navigate(`/learn/subject/${subject.id}`);
  }

  return (
    <section className="page">
      <div className="hero">
        <div className="hero-copy">
          <p className="eyebrow">YOUR STUDY SPACE</p>
          <h1>Learn one clear idea at a time.</h1>
          <p className="hero-sub">
            Short lessons, focused practice and a tutor who explains the steps. Pick up wherever
            you left off.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" type="button" onClick={continueLearning}>
              {doneTopics ? "Continue learning" : "Start learning"}
              <Icon name="arrow-right" size={16} />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => navigate("/learn")}>
              Browse subjects
            </button>
          </div>
        </div>

        <aside className="study-progress" aria-label="Your study progress">
          <div className="study-progress-head">
            <span>Your progress</span>
            <span className="progress-value">{percent}%</span>
          </div>
          <div className="progress-track"><div className="progress-fill" style={{ width: `${percent}%` }} /></div>
          <p>{doneTopics} of {totalTopics} topics complete</p>
          <div className="progress-details">
            <span><strong>{bestScores.length ? `${avgBest}%` : "—"}</strong> quiz best</span>
            <span><strong>{knownCount}</strong> cards known</span>
          </div>
        </aside>
      </div>

      <div className="quick-actions" aria-label="Quick actions">
        {QUICK_ACTIONS.map((action) => (
          <button key={action.to} type="button" className="quick-action" onClick={() => navigate(action.to)}>
            <span className="quick-action-icon"><Icon name={action.icon} size={19} /></span>
            <span>
              <strong>{action.title}</strong>
              <small>{action.text}</small>
            </span>
            <Icon name="arrow-right" size={15} />
          </button>
        ))}
      </div>

      <section className="catalog-section" aria-labelledby="subjects-heading">
        <div className="section-head">
          <div>
            <p className="eyebrow">CHOOSE YOUR PATH</p>
            <h2 id="subjects-heading">What would you like to study?</h2>
          </div>
          <ExamBoardSwitch value={board} onChange={setBoard} />
        </div>
        <SubjectGrid board={board} onSelect={selectSubject} />
      </section>
    </section>
  );
}