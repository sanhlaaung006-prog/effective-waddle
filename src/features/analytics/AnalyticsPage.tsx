import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { SUBJECTS } from "../../data/curriculum";
import { findTopic } from "../../components/study/StudyCatalog";
import { SKILLS } from "../../domain/learning/skills";
import { aggregateSkillEstimate, estimateMastery } from "../../domain/learning/model";
import {
  buildAchievements,
  calculateStreak,
  subjectMastery,
} from "../learning/engine";
import { useLearningData } from "../learning/LearningDataContext";

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { snapshot, hydrated, preferences } = useLearningData();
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
  const qualificationSkills = useMemo(
    () => SKILLS.filter((skill) => skill.qualification === preferences.qualification),
    [preferences.qualification]
  );
  const aggregate = useMemo(
    () => aggregateSkillEstimate(qualificationSkills.map((skill) => snapshot.skills[skill.id]), now),
    [qualificationSkills, snapshot.skills, now]
  );
  const skillRows = useMemo(
    () => qualificationSkills
      .map((skill) => ({ skill, state: snapshot.skills[skill.id], estimate: estimateMastery(snapshot.skills[skill.id], now) }))
      .sort((a, b) => {
        if (a.estimate.evidenceCount === 0 && b.estimate.evidenceCount > 0) return 1;
        if (b.estimate.evidenceCount === 0 && a.estimate.evidenceCount > 0) return -1;
        return a.estimate.probability - b.estimate.probability;
      }),
    [qualificationSkills, snapshot.skills, now]
  );
  const modelConfidence = Math.round(aggregate.confidence * 100);

  return (
    <section className="page analytics-page">
      <PageHeader
        eyebrow="LEARNER MODEL"
        title="Evidence, uncertainty and retention"
        description="Acquisition uses a Bayesian item-response model; retention uses a per-skill half-life. Lesson completion and XP never count as mastery."
      />

      {!hydrated ? (
        <div className="card empty-state"><span className="skeleton skeleton-card" /> Loading your learning record…</div>
      ) : (
        <>
          <div className="learning-stat-grid">
            <article className="learning-stat"><span>Skill coverage</span><strong>{Math.round(aggregate.coverage * 100)}%</strong><small>{skillRows.filter((row) => row.estimate.evidenceCount > 0).length} of {qualificationSkills.length} sampled</small></article>
            <article className="learning-stat"><span>Secure skills</span><strong>{aggregate.secureCount}</strong><small>uncertainty-aware estimate</small></article>
            <article className="learning-stat"><span>Model confidence</span><strong>{modelConfidence}%</strong><small>aggregate interval width</small></article>
            <article className="learning-stat"><span>Evidence events</span><strong>{snapshot.events.length}</strong><small>rebuildable learning history</small></article>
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
              <div className="section-head"><div><p className="eyebrow">QUALIFICATIONS</p><h2>Estimated independent success</h2></div></div>
              <div className="subject-mastery-list">
                {SUBJECTS.filter((subject) => subject.board === preferences.qualification).map((subject) => {
                  const mastery = subjectMastery(snapshot, subject.id, now);
                  const subjectSkills = SKILLS.filter((skill) => skill.subjectId === subject.id);
                  const subjectAggregate = aggregateSkillEstimate(
                    subjectSkills.map((skill) => snapshot.skills[skill.id]),
                    now
                  );
                  return (
                    <button key={subject.id} type="button" onClick={() => navigate("/learn")}>
                      <span className="subject-mastery-icon"><Icon name={subject.id.includes("math") ? "math" : "cs"} size={17} /></span>
                      <span>
                        <strong>{subject.name}</strong>
                        <small>
                          {subject.board} · {subjectAggregate.secureCount}/{subjectSkills.length} secure · {Math.round(subjectAggregate.coverage * 100)}% sampled
                        </small>
                      </span>
                      <span className="mastery-bar"><i style={{ width: `${mastery}%` }} /></span>
                      <b>{mastery}%</b>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <section className="card analytics-panel">
            <div className="section-head">
              <div><p className="eyebrow">SKILL MAP</p><h2>Where your evidence is strong—or still uncertain</h2></div>
              <span className="count-pill">{preferences.qualification}</span>
            </div>
            <p className="field-help">Success probability is shown separately from current recall and confidence. A high score with little evidence is not labelled secure.</p>
            {skillRows.every((row) => row.estimate.evidenceCount === 0) ? (
              <div className="empty-state compact"><Icon name="book" size={24} /><h3>No assessment evidence yet</h3><p>Answer an independently scored question. The model will show its estimate and uncertainty here.</p></div>
            ) : (
              <div className="objective-mastery-list skill-evidence-list">
                {skillRows.map(({ skill, estimate }) => {
                  const entry = findTopic(skill.topicId);
                  const percent = Math.round(estimate.probability * 100);
                  const recall = Math.round(estimate.recallProbability * 100);
                  return (
                    <button key={skill.id} type="button" onClick={() => navigate(`/learn/${skill.topicId}?skill=${encodeURIComponent(skill.id)}`)}>
                      <span className="objective-copy">
                        <small>{entry?.topic.title} · {skill.title}</small>
                        <strong>{skill.performance}</strong>
                        <small>{estimate.evidenceCount} item{estimate.evidenceCount === 1 ? "" : "s"} · {estimate.confidenceLabel} confidence · {recall}% current recall</small>
                      </span>
                      <span className="mastery-bar"><i style={{ width: `${percent}%` }} /></span>
                      <span className={`mastery-score ${percent < 50 ? "weak" : percent >= 80 ? "strong" : ""}`}>{estimate.evidenceCount ? `${percent}%` : "—"}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card analytics-panel">
            <div className="section-head"><div><p className="eyebrow">MODEL GOVERNANCE</p><h2>How to read this model</h2></div></div>
            <div className="settings-note-list">
              <div><strong>Acquisition</strong><span>Bayesian item-response updates account for task difficulty, partial credit, hints, elapsed time and repeated questions.</span></div>
              <div><strong>Retention</strong><span>A per-skill half-life estimates when recall falls below 85%. Same-session answers do not count as delayed recall.</span></div>
              <div><strong>Uncertainty</strong><span>Confidence comes from the posterior interval and evidence count. Two answers cannot produce a “secure” label.</span></div>
              <div><strong>Auditability</strong><span>{snapshot.events.length} canonical events can rebuild attempts, mistakes, XP, lessons and skill state. The current policy is deterministic and versioned.</span></div>
            </div>
          </section>

          <section className="card analytics-panel">
            <div className="section-head">
              <div><p className="eyebrow">POLICY AUDIT</p><h2>Why the next work was selected</h2></div>
              <span className="count-pill">{snapshot.policyDecisions.length} saved</span>
            </div>
            {snapshot.policyDecisions.length === 0 ? (
              <p className="muted">Complete an adaptive assessment to save candidate scores, constraints and the selected action.</p>
            ) : (
              <div className="settings-note-list">
                {snapshot.policyDecisions.slice(-5).reverse().map((decision) => {
                  const skill = SKILLS.find((item) => item.id === decision.selectedSkillId);
                  return (
                    <div key={decision.id}>
                      <strong>{skill?.title ?? decision.selectedSkillId} · {decision.selectedAction}</strong>
                      <span>{decision.reason}</span>
                      <small>
                        {decision.policyVersion} · {decision.candidateScores.length} candidates scored · {decision.constraints.slice(0, 3).join(" · ")}
                      </small>
                    </div>
                  );
                })}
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
