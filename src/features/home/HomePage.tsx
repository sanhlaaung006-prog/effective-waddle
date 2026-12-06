import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, type ExamBoard, type Subject } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { ProgressRing } from "../../components/ui/ProgressRing";
import { ExamBoardSwitch, SubjectGrid } from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import { useLearningData } from "../learning/LearningDataContext";
import { subjectMastery } from "../learning/engine";

export function HomePage() {
  const navigate = useNavigate();
  const { completed, doneTopics, totalTopics } = useStudyData();
  const {
    snapshot,
    preferences,
    setPreferences,
    recommendations,
    dueCount,
    todayXp,
    streak,
    mistakeCount,
  } = useLearningData();
  const [board, setBoard] = useState<ExamBoard>(preferences.qualification);

  const boardSubjects = SUBJECTS.filter((subject) => subject.board === board);
  const boardMastery = boardSubjects.length
    ? Math.round(boardSubjects.reduce((sum, subject) => sum + subjectMastery(snapshot, subject.id), 0) / boardSubjects.length)
    : 0;
  const primaryRecommendation = recommendations[0];
  const nextEntry = useMemo(
    () =>
      SUBJECTS.flatMap((subject) =>
        subject.topics.map((topic, index) => ({ subject, topic, index }))
      ).find(({ subject, topic }) => subject.board === board && !completed[topic.id]),
    [completed, board]
  );
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const goalPercent = Math.min(100, Math.round((todayXp / preferences.dailyGoalXp) * 100));
  const hasLearningData = snapshot.attempts.length > 0 || Object.keys(snapshot.lessons).length > 0;

  function chooseBoard(nextBoard: ExamBoard) {
    setBoard(nextBoard);
    setPreferences({ qualification: nextBoard, onboarded: true });
  }

  function continueLearning() {
    if (primaryRecommendation) {
      navigate(primaryRecommendation.to);
      return;
    }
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
        <p>
          {hasLearningData
            ? `${streak} day${streak === 1 ? "" : "s"} of momentum · ${dueCount} review${dueCount === 1 ? "" : "s"} due`
            : "Learn the idea, try it yourself, then let spaced revision make it stick."}
        </p>
      </header>

      {!preferences.onboarded && (
        <div className="qualification-banner">
          <div>
            <p className="eyebrow">PERSONALISE YOUR PATH</p>
            <h2>Which qualification are you preparing for?</h2>
          </div>
          <div className="qualification-actions">
            <button type="button" onClick={() => chooseBoard("GED")}><strong>GED</strong><span>Mathematical Reasoning first</span></button>
            <button type="button" onClick={() => chooseBoard("IGCSE")}><strong>Cambridge IGCSE</strong><span>Mathematics and Computer Science</span></button>
          </div>
        </div>
      )}

      <div className="home-bento">
        <article
          className="continue-card"
          style={{ "--subject-color": nextEntry?.subject.color ?? "#d4d4d4" } as React.CSSProperties}
        >
          <div className="continue-card-content">
            <span className="continue-badge">
              {primaryRecommendation
                ? primaryRecommendation.type.replace("-", " ").toUpperCase()
                : nextEntry
                  ? `UP NEXT · ${nextEntry.subject.board}`
                  : "YOUR STUDY PATH"}
            </span>
            <h2>{primaryRecommendation?.title ?? (nextEntry ? nextEntry.topic.title : "You’ve completed every topic.")}</h2>
            <p>
              {primaryRecommendation?.reason ?? (nextEntry
                ? `${nextEntry.subject.name} · Topic ${nextEntry.index + 1} of ${nextEntry.subject.topics.length}`
                : "Choose a subject to begin a new learning loop.")}
            </p>
            <div className="continue-actions">
              <button className="btn btn-primary" type="button" onClick={continueLearning}>
                {primaryRecommendation?.type === "revision"
                  ? "Start revision"
                  : primaryRecommendation?.type === "lesson"
                    ? "Open recommended lesson"
                    : primaryRecommendation
                      ? "Start practice"
                      : nextEntry
                        ? "Start this lesson"
                        : "Review subjects"}
                <Icon name="arrow-right" size={16} />
              </button>
              <span className="lesson-time"><Icon name="clock" size={14} /> {dueCount ? `${dueCount} due` : "About 5 minutes"}</span>
            </div>
          </div>
          <div className="continue-visual" aria-hidden="true">
            <span className="continue-orbit orbit-one" />
            <span className="continue-orbit orbit-two" />
            <span className="continue-symbol">
              <Icon name={primaryRecommendation?.type === "revision" ? "clock" : "play"} size={25} />
            </span>
          </div>
        </article>

        <aside className="mastery-card" aria-label="Your learning progress">
          <div className="mastery-head">
            <div>
              <p className="eyebrow">OVERVIEW</p>
              <h2>Your mastery</h2>
            </div>
            <button className="icon-button" type="button" onClick={() => navigate("/analytics")} aria-label="Open learning analytics">
              <Icon name="chart" size={16} />
            </button>
          </div>
          <div className="mastery-ring">
            <ProgressRing value={boardMastery} label="objective mastery" />
          </div>
          <div className="mastery-stats">
            <span><strong>{doneTopics}/{totalTopics}</strong> lessons</span>
            <span><strong>{todayXp}/{preferences.dailyGoalXp}</strong> daily XP</span>
            <span><strong>{mistakeCount}</strong> to resolve</span>
          </div>
          <div className="daily-goal" aria-label={`Daily goal ${goalPercent}% complete`}>
            <span style={{ width: `${goalPercent}%` }} />
          </div>
        </aside>
      </div>

      <div className="home-feature-grid" aria-label="Learning tools">
        <button type="button" onClick={() => navigate("/revision")}>
          <span className="home-action-icon"><Icon name="clock" size={19} /></span>
          <span className="home-action-copy"><small>MEMORY</small><strong>Spaced revision</strong><span>{dueCount ? `${dueCount} objectives due` : "Nothing due right now"}</span></span>
          <Icon name="arrow-right" size={16} />
        </button>
        <button type="button" onClick={() => navigate("/mistakes")}>
          <span className="home-action-icon"><Icon name="x" size={19} /></span>
          <span className="home-action-copy"><small>ERROR-DRIVEN</small><strong>Mistake notebook</strong><span>{mistakeCount ? `${mistakeCount} to resolve` : "No active mistakes"}</span></span>
          <Icon name="arrow-right" size={16} />
        </button>
        <button type="button" onClick={() => navigate("/exam")}>
          <span className="home-action-icon"><Icon name="file" size={19} /></span>
          <span className="home-action-copy"><small>TIMED PRACTICE</small><strong>Mock examination</strong><span>Original questions · 15 min</span></span>
          <Icon name="arrow-right" size={16} />
        </button>
        <button type="button" onClick={() => navigate("/analytics")}>
          <span className="home-action-icon"><Icon name="chart" size={19} /></span>
          <span className="home-action-copy"><small>EVIDENCE</small><strong>Learning analytics</strong><span>Mastery by objective</span></span>
          <Icon name="arrow-right" size={16} />
        </button>
      </div>

      {recommendations.length > 1 && (
        <section className="recommendation-section" aria-labelledby="recommended-heading">
          <div className="section-head">
            <div><p className="eyebrow">ADAPTIVE PATH</p><h2 id="recommended-heading">Recommended next</h2></div>
            <span className="count-pill">{recommendations.length}</span>
          </div>
          <div className="recommendation-list">
            {recommendations.slice(1, 4).map((recommendation) => (
              <button key={recommendation.id} type="button" onClick={() => navigate(recommendation.to)}>
                <span className="recommendation-type">{recommendation.type.replace("-", " ")}</span>
                <strong>{recommendation.title}</strong>
                <span>{recommendation.reason}</span>
                <Icon name="arrow-right" size={16} />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="home-quick-actions" aria-label="Quick actions">
        <button type="button" className="home-action primary" onClick={() => navigate("/quiz")}>
          <span className="home-action-icon"><Icon name="quiz" size={19} /></span>
          <span className="home-action-copy"><small>PRACTICE</small><strong>Quick quiz</strong><span>Instant deterministic feedback</span></span>
          <span className="home-action-arrow"><Icon name="arrow-right" size={16} /></span>
        </button>
        <button type="button" className="home-action secondary" onClick={() => navigate("/cards")}>
          <span className="home-action-icon"><Icon name="cards" size={19} /></span>
          <span className="home-action-copy"><small>RETRIEVAL</small><strong>Flashcards</strong><span>Review essential recall</span></span>
          <span className="home-action-arrow"><Icon name="arrow-right" size={16} /></span>
        </button>
        <button type="button" className="home-action tertiary" onClick={() => navigate("/tutor")}>
          <span className="home-action-icon"><Icon name="tutor" size={19} /></span>
          <span className="home-action-copy"><small>TWO-LAYER TUTORING</small><strong>Ask the tutor</strong><span>Work through a problem step by step</span></span>
          <span className="home-action-arrow"><Icon name="arrow-right" size={16} /></span>
        </button>
      </div>

      <section className="catalog-section" aria-labelledby="subjects-heading">
        <div className="section-head">
          <div>
            <p className="eyebrow">YOUR SUBJECTS</p>
            <h2 id="subjects-heading">Choose where to focus</h2>
          </div>
          <ExamBoardSwitch value={board} onChange={chooseBoard} />
        </div>
        <SubjectGrid board={board} onSelect={selectSubject} />
      </section>
    </section>
  );
}
