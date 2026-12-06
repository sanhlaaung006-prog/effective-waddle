import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { SUBJECTS } from "../../data/curriculum";
import { findTopic } from "../../components/study/StudyCatalog";
import { objectivesForTopic } from "../../data/curriculum-registry";
import {
  buildAchievements,
  calculateMastery,
  calculateStreak,
  masteryLevel,
  subjectMastery,
  topicMastery,
} from "../learning/engine";
import { useLearningData } from "../learning/LearningDataContext";

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { snapshot, hydrated } = useLearningData();
  const now = Date.now();
  const achievements = useMemo(() => buildAchievements(snapshot, now), [snapshot, now]);
  const streak = calculateStreak(snapshot.xpByDate, now);
  const daily = useMemo(() => {
    return Array.from({ length: 7 }, (_, reverseIndex) => {
      const date = new Date(now - (6 - reverseIndex) * 86_400_000);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      return { key, label: date.toLocaleDateString(undefined, { weekday: "short" }), xp: snapshot.xpByDate[key] ?? 0 };
    });
  }, [snapshot.xpByDate, now]);
  const maxDaily = Math.max(1, ...daily.map((day) => day.xp));
  const objectiveRows = Object.values(snapshot.objectives)
    .map((mastery) => ({ mastery, score: calculateMastery(mastery), entry: findTopic(mastery.topicId) }))
    .filter((row) => row.entry)
    .sort((a, b) => a.score - b.score);

  return (
    <section className="page analytics-page">
      <PageHeader
        eyebrow="LEARNING ANALYTICS"
        title="Progress you can actually explain"
        description="Mastery is calculated from independent answers, difficulty, variety, hints and delayed recall—not just a raw quiz percentage."
      />

      {!hydrated ? (
        <div className="card empty-state"><span className="skeleton skeleton-card" /> Loading your learning record…</div>
      ) : (
        <>
          <div className="learning-stat-grid">
            <article className="learning-stat"><span>Total XP</span><strong>{snapshot.totalXp}</strong><small>earned through learning</small></article>
            <article className="learning-stat"><span>Day streak</span><strong>{streak}</strong><small>consecutive active days</small></article>
            <article className="learning-stat"><span>Answers</span><strong>{snapshot.attempts.length}</strong><small>saved in this browser</small></article>
            <article className="learning-stat"><span>Exams</span><strong>{snapshot.examResults.length}</strong><small>completed simulations</small></article>
          </div>

          <div className="analytics-layout">
            <section className="card analytics-panel weekly-panel">
              <div className="section-head"><div><p className="eyebrow">LAST 7 DAYS</p><h2>Learning activity</h2></div></div>
              {snapshot.attempts.length === 0 && Object.keys(snapshot.lessons).length === 0 ? (
                <div className="empty-state compact"><Icon name="chart" size={24} /><h3>No activity yet</h3><p>Complete a lesson or answer a question to start a real activity history.</p></div>
              ) : (
                <div className="weekly-bars" aria-label="XP earned over the last seven days">
                  {daily.map((day) => (
                    <div key={day.key} className="weekly-bar-column">
                      <span className="weekly-bar-value">{day.xp || ""}</span>
                      <div className="weekly-bar-track"><span style={{ height: `${Math.max(3, (day.xp / maxDaily) * 100)}%` }} /></div>
                      <small>{day.label}</small>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card analytics-panel">
              <div className="section-head"><div><p className="eyebrow">QUALIFICATIONS</p><h2>Subject mastery</h2></div></div>
              <div className="subject-mastery-list">
                {SUBJECTS.map((subject) => {
                  const mastery = subjectMastery(snapshot, subject.id);
                  return (
                    <button key={subject.id} type="button" onClick={() => navigate("/learn")}>
                      <span className="subject-mastery-icon"><Icon name={subject.id === "math" ? "math" : "cs"} size={17} /></span>
                      <span><strong>{subject.name}</strong><small>{subject.board} · {masteryLevel(mastery)}</small></span>
                      <span className="mastery-bar"><i style={{ width: `${mastery}%` }} /></span>
                      <b>{mastery}%</b>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="card analytics-panel">
            <div className="section-head"><div><p className="eyebrow">OBJECTIVE MAP</p><h2>Where your understanding stands</h2></div></div>
            {objectiveRows.length === 0 ? (
              <div className="empty-state compact"><Icon name="book" size={24} /><h3>No objective evidence yet</h3><p>Mastery appears after you answer validated questions tied to curriculum objectives.</p></div>
            ) : (
              <div className="objective-mastery-list">
                {objectiveRows.map(({ mastery, score, entry }) => (
                  <button key={mastery.objectiveId} type="button" onClick={() => navigate(`/quiz/${mastery.topicId}`)}>
                    <span className="objective-copy"><small>{entry?.subject.board} · {entry?.topic.title}</small><strong>{objectivesForTopic(mastery.topicId).find((item) => item.id === mastery.objectiveId)?.statement ?? mastery.objectiveId}</strong></span>
                    <span className="mastery-bar"><i style={{ width: `${score}%` }} /></span>
                    <span className={`mastery-score ${score < 50 ? "weak" : score >= 85 ? "strong" : ""}`}>{score}%</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card analytics-panel">
            <div className="section-head"><div><p className="eyebrow">MILESTONES</p><h2>Achievements</h2></div></div>
            <div className="achievement-grid">
              {achievements.map((achievement) => (
                <article key={achievement.id} className={`achievement ${achievement.earned ? "earned" : ""}`}>
                  <span className="achievement-icon"><Icon name={achievement.earned ? "trophy" : "lock"} size={18} /></span>
                  <div><strong>{achievement.title}</strong><p>{achievement.description}</p><small>{achievement.progress}/{achievement.target}</small></div>
                </article>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
