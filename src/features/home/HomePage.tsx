import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, type ExamBoard, type Subject } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { ProgressRing } from "../../components/ui/ProgressRing";
import { ExamBoardSwitch, SubjectGrid } from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";

const QUICK_ACTIONS = [
  {
    to: "/quiz",
    icon: "quiz" as const,
    title: "Quick quiz",
    text: "A few questions with instant feedback",
    label: "Practice",
    tone: "primary",
  },
  {
    to: "/cards",
    icon: "cards" as const,
    title: "Memory review",
    text: "Flip through your essential flashcards",
    label: "Review",
    tone: "secondary",
  },
  {
    to: "/tutor",
    icon: "tutor" as const,
    title: "Ask the tutor",
    text: "Work through a problem step by step",
    label: "Get help",
    tone: "tertiary",
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const [board, setBoard] = useState<ExamBoard>("IGCSE");
  const { completed, quizBest, knownCount, totalTopics, doneTopics } = useStudyData();

  const nextEntry = useMemo(
    () =>
      SUBJECTS.flatMap((subject) =>
        subject.topics.map((topic, index) => ({ subject, topic, index }))
      ).find(({ topic }) => !completed[topic.id]),
    [completed]
  );

  const bestScores = Object.values(quizBest);
  const avgBest = bestScores.length
    ? Math.round(bestScores.reduce((sum, score) => sum + score, 0) / bestScores.length)
    : 0;
  const percent = totalTopics ? Math.round((doneTopics / totalTopics) * 100) : 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  function continueLearning() {
    navigate(nextEntry ? `/learn/${nextEntry.topic.id}` : "/learn");
  }

  function selectSubject(subject: Subject) {
    navigate(`/learn/subject/${subject.id}`);
  }

  return (
    <section className="page home-dashboard">
      <header className="home-intro">
        <div>
          <p className="eyebrow">{today.toUpperCase()}</p>
          <h1>{greeting}.</h1>
        </div>
        <p>One focused session is enough to move forward. Choose what feels useful today.</p>
      </header>

      <div className="home-bento">
        <article
          className="continue-card"
          style={{ "--subject-color": nextEntry?.subject.color ?? "#d4d4d4" } as React.CSSProperties}
        >
          <div className="continue-card-content">
            <span className="continue-badge">
              {nextEntry ? `UP NEXT · ${nextEntry.subject.board}` : "YOUR STUDY PATH"}
            </span>
            <h2>{nextEntry ? nextEntry.topic.title : "You’ve completed every topic."}</h2>
            <p>
              {nextEntry
                ? `${nextEntry.subject.name} · Topic ${nextEntry.index + 1} of ${nextEntry.subject.topics.length}`
                : "Revisit a lesson, practise a quiz, or review your flashcards."}
            </p>
            <div className="continue-actions">
              <button className="btn btn-primary" type="button" onClick={continueLearning}>
                {nextEntry ? "Start this lesson" : "Review subjects"}
                <Icon name="arrow-right" size={16} />
              </button>
              <span className="lesson-time"><Icon name="clock" size={14} /> About 5 minutes</span>
            </div>
          </div>
          <div className="continue-visual" aria-hidden="true">
            <span className="continue-orbit orbit-one" />
            <span className="continue-orbit orbit-two" />
            <span className="continue-symbol">
              {nextEntry ? <Icon name="play" size={25} /> : <Icon name="check" size={28} />}
            </span>
          </div>
        </article>

        <aside className="mastery-card" aria-label="Your study progress">
          <div className="mastery-head">
            <div>
              <p className="eyebrow">OVERVIEW</p>
              <h2>Your progress</h2>
            </div>
            <button className="icon-button" type="button" onClick={() => navigate("/learn")} aria-label="View all subjects">
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
          <div className="mastery-ring">
            <ProgressRing value={percent} label="course complete" />
          </div>
          <div className="mastery-stats">
            <span><strong>{doneTopics}/{totalTopics}</strong> topics</span>
            <span><strong>{bestScores.length ? `${avgBest}%` : "—"}</strong> quiz best</span>
            <span><strong>{knownCount}</strong> cards known</span>
          </div>
        </aside>
      </div>

      <div className="home-quick-actions" aria-label="Quick actions">
        {QUICK_ACTIONS.map((action) => (
          <button
            key={action.to}
            type="button"
            className={`home-action ${action.tone}`}
            onClick={() => navigate(action.to)}
          >
            <span className="home-action-icon"><Icon name={action.icon} size={19} /></span>
            <span className="home-action-copy">
              <small>{action.label}</small>
              <strong>{action.title}</strong>
              <span>{action.text}</span>
            </span>
            <span className="home-action-arrow"><Icon name="arrow-right" size={16} /></span>
          </button>
        ))}
      </div>

      <section className="catalog-section" aria-labelledby="subjects-heading">
        <div className="section-head">
          <div>
            <p className="eyebrow">YOUR SUBJECTS</p>
            <h2 id="subjects-heading">Choose where to focus</h2>
          </div>
          <ExamBoardSwitch value={board} onChange={setBoard} />
        </div>
        <SubjectGrid board={board} onSelect={selectSubject} />
      </section>
    </section>
  );
}
