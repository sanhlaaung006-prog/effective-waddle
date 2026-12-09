import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SUBJECTS, type ExamBoard, type Subject } from "../../data/curriculum";
import { Icon } from "../../components/ui/Icon";
import { ProgressRing } from "../../components/ui/ProgressRing";
import { ExamBoardSwitch, SubjectGrid } from "../../components/study/StudyCatalog";
import { useStudyData } from "../../state/StudyDataContext";
import { useLearningData } from "../learning/LearningDataContext";
import { subjectMastery } from "../learning/engine";
import { CHARACTERS, characterFor, type CharacterMood } from "../characters/character-data";
import { CharacterAvatar } from "../characters/StudyCharacters";

const STUDY_TOOLS = [
  {
    label: "Practice",
    title: "Quick quiz",
    icon: "quiz" as const,
    to: "/quiz",
    detail: () => "Adaptive · five questions",
  },
  {
    label: "Create",
    title: "Content Lab",
    icon: "shuffle" as const,
    to: "/generator",
    detail: () => "Fresh practice, verified",
  },
  {
    label: "Recovery",
    title: "Mistake notebook",
    icon: "x" as const,
    to: "/mistakes",
    detail: (mistakeCount: number) => mistakeCount ? `${mistakeCount} to resolve` : "No active mistakes",
  },
  {
    label: "Exam",
    title: "Mock examination",
    icon: "file" as const,
    to: "/exam",
    detail: () => "Timed · 15 minutes",
  },
];

export function HomePage() {
  const navigate = useNavigate();
  const { completed, doneTopics, totalTopics, online } = useStudyData();
  const {
    snapshot,
    preferences,
    setPreferences,
    recommendations,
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
  const companion = characterFor(preferences.companion);
  const companionMood: CharacterMood = !hasLearningData
    ? "wave"
    : mistakeCount > 0
      ? "thinking"
      : "happy";
  const guideMessage = mistakeCount > 0
    ? `${mistakeCount} tricky question${mistakeCount === 1 ? "" : "s"} are waiting for a retry.`
    : hasLearningData
      ? "Your next step comes from prerequisite readiness, expected learning value and retention risk."
      : "Pick a subject. We will start with one short, focused lesson.";
  const nextTitle = primaryRecommendation?.title
    ?? (nextEntry ? nextEntry.topic.title : "You’ve completed every topic.");
  const nextReason = primaryRecommendation?.reason
    ?? (nextEntry
      ? `${nextEntry.subject.name} · Topic ${nextEntry.index + 1} of ${nextEntry.subject.topics.length}`
      : "Choose a subject to begin a new learning loop.");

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
          <p className="eyebrow">{today}</p>
          <h1>{greeting}.</h1>
        </div>
        <div className="home-intro-status">
          <span className={`connection-pill ${online ? "online" : ""}`}>
            <span className="status-dot" aria-hidden="true" />
            {online ? "Synced locally" : "Offline · still ready"}
          </span>
          <p>
            {hasLearningData
              ? `${streak} day${streak === 1 ? "" : "s"} of momentum · keep the streak going`
              : "Learn the idea, try it yourself, then make it stick with smart practice."}
          </p>
        </div>
      </header>

      {!preferences.onboarded && (
        <div className="qualification-banner">
          <div>
            <p className="eyebrow">PERSONALISE YOUR PATH</p>
            <h2>Which qualification are you preparing for?</h2>
            <p>You can change this at any time in Settings.</p>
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
          style={{ "--subject-color": nextEntry?.subject.color ?? "#8b5cf6" } as React.CSSProperties}
        >
          <div className="continue-card-content">
            <span className="continue-badge">
              <i aria-hidden="true" />
              {primaryRecommendation
                ? primaryRecommendation.type === "revision" ? "smart review" : primaryRecommendation.type.replace("-", " ")
                : nextEntry
                  ? `Up next · ${nextEntry.subject.board}`
                  : "Your study path"}
            </span>
            <h2>{nextTitle}</h2>
            <p>{nextReason}</p>
            <div className="continue-actions">
              <button className="btn btn-primary" type="button" onClick={continueLearning}>
                {primaryRecommendation?.type === "revision"
                  ? "Start smart review"
                  : primaryRecommendation?.type === "lesson"
                    ? "Open recommended lesson"
                    : primaryRecommendation
                      ? "Start practice"
                      : nextEntry
                        ? "Start this lesson"
                        : "Review subjects"}
                <Icon name="arrow-right" size={16} />
              </button>
              <span className="lesson-time"><Icon name="clock" size={14} /> About 5 minutes</span>
            </div>
          </div>
          <div className="continue-visual" aria-hidden="true">
            <span className="continue-index">{String(snapshot.attempts.length + 1).padStart(2, "0")}</span>
            <span className="continue-symbol companion-character">
              <CharacterAvatar character={companion.id} mood={companionMood} size={94} />
            </span>
            <small>{companion.name} is with you</small>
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
          <div className="mastery-overview">
            <div className="mastery-ring">
              <ProgressRing value={boardMastery} size={108} strokeWidth={8} label="success estimate" />
            </div>
            <div className="mastery-track">
              <span>{board} track</span>
              <strong>{boardMastery < 35 ? "Building foundations" : boardMastery < 70 ? "Gaining momentum" : "Ready to stretch"}</strong>
              <small>Based on evidence across {boardSubjects.length} subjects.</small>
            </div>
          </div>
          <div className="mastery-stats">
            <span><strong>{doneTopics}/{totalTopics}</strong> lessons</span>
            <span><strong>{todayXp}/{preferences.dailyGoalXp}</strong> daily XP</span>
            <span><strong>{mistakeCount}</strong> to resolve</span>
          </div>
          <div className="daily-goal-row">
            <span>Daily goal</span>
            <span>{goalPercent}%</span>
          </div>
          <div className="daily-goal" aria-label={`Daily goal ${goalPercent}% complete`}>
            <span style={{ width: `${goalPercent}%` }} />
          </div>
        </aside>
      </div>

      <div className="home-feature-grid" aria-label="Learning tools">
        {STUDY_TOOLS.map((tool, index) => (
          <button key={tool.to} type="button" className="console-card" onClick={() => navigate(tool.to)}>
            <span className="module-number">{String(index + 1).padStart(2, "0")}</span>
            <span className="home-action-icon"><Icon name={tool.icon} size={18} /></span>
            <span className="home-action-copy">
              <small>{tool.label}</small>
              <strong>{tool.title}</strong>
              <span>{tool.detail(mistakeCount)}</span>
            </span>
            <Icon name="arrow-right" size={16} />
          </button>
        ))}
      </div>

      {recommendations.length > 1 && (
        <section className="recommendation-section home-queue" aria-labelledby="recommended-heading">
          <div className="section-head">
            <div>
              <p className="eyebrow">ADAPTIVE QUEUE</p>
              <h2 id="recommended-heading">Also ready when you are</h2>
            </div>
            <span className="count-pill">{recommendations.length - 1}</span>
          </div>
          <div className="recommendation-list">
            {recommendations.slice(1, 4).map((recommendation) => (
              <button key={recommendation.id} type="button" onClick={() => navigate(recommendation.to)}>
                <span className="recommendation-type">{recommendation.type === "revision" ? "smart review" : recommendation.type.replace("-", " ")}</span>
                <strong>{recommendation.title}</strong>
                <span>{recommendation.reason}</span>
                <Icon name="arrow-right" size={16} />
              </button>
            ))}
          </div>
        </section>
      )}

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

      <div className="home-secondary-grid">
        <section className="companion-panel" aria-labelledby="companion-heading">
          <button
            className="companion-stage"
            type="button"
            onClick={() => navigate("/tutor")}
            aria-label={`Ask ${companion.name} in the AI tutor`}
          >
            <CharacterAvatar character={companion.id} mood="wave" size={84} />
            <span>Ask {companion.name} <Icon name="arrow-right" size={14} /></span>
          </button>
          <div className="companion-copy">
            <p className="eyebrow">YOUR STUDY CREW</p>
            <h2 id="companion-heading">Learn with {companion.name}.</h2>
            <p>{guideMessage}</p>
            <button className="companion-sheet-link" type="button" onClick={() => navigate("/characters")}>
              Meet the crew <Icon name="arrow-right" size={12} />
            </button>
          </div>
          <div className="companion-switcher" role="radiogroup" aria-label="Choose study companion">
            {CHARACTERS.map((character) => (
              <button
                key={character.id}
                type="button"
                role="radio"
                aria-checked={preferences.companion === character.id}
                className={preferences.companion === character.id ? "active" : ""}
                onClick={() => setPreferences({ companion: character.id })}
                aria-label={`${character.name}, ${character.role}`}
              >
                <CharacterAvatar character={character.id} mood={preferences.companion === character.id ? "happy" : "idle"} size={38} />
                <span>{character.name}</span>
              </button>
            ))}
          </div>
        </section>

        <button type="button" className="generator-teaser" onClick={() => navigate("/generator")}>
          <span className="generator-teaser-icon"><Icon name="shuffle" size={22} /></span>
          <span className="generator-teaser-copy">
            <small>PROCEDURAL CONTENT LAB</small>
            <strong>Make practice that has never existed before.</strong>
            <span>Shape themes, response formats and transformations. Every answer stays independently verified.</span>
          </span>
          <span className="generator-teaser-action">Open the lab <Icon name="arrow-right" size={16} /></span>
        </button>
      </div>

      <footer className="system-footer">
        <span><i aria-hidden="true" /> Adaptive engine ready</span>
        <span>Deterministic answer verification</span>
        <span>Local-first · Private by design</span>
      </footer>
    </section>
  );
}
