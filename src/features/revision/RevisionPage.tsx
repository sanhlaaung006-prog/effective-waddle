import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { ALL_TOPICS } from "../../data/curriculum";
import {
  calculateMastery,
  dueObjectives,
  retentionEstimate,
  upcomingObjectives,
  weakObjectives,
  type ObjectiveMastery,
} from "../learning/engine";
import { useLearningData } from "../learning/LearningDataContext";

function topicEntry(topicId: string) {
  return ALL_TOPICS.find(({ topic }) => topic.id === topicId);
}

function dueLabel(timestamp: number | null, now: number): string {
  if (!timestamp) return "Not scheduled";
  const difference = timestamp - now;
  if (difference <= 0) {
    const days = Math.floor(Math.abs(difference) / 86_400_000);
    return days > 0 ? `${days} day${days === 1 ? "" : "s"} overdue` : "Due now";
  }
  const days = Math.ceil(difference / 86_400_000);
  if (days <= 1) return "Tomorrow";
  return `In ${days} days`;
}

function groupByTopic(masteries: ObjectiveMastery[]): { topicId: string; masteries: ObjectiveMastery[] }[] {
  const groups = new Map<string, ObjectiveMastery[]>();
  masteries.forEach((mastery) => {
    groups.set(mastery.topicId, [...(groups.get(mastery.topicId) ?? []), mastery]);
  });
  return [...groups.entries()].map(([topicId, items]) => ({ topicId, masteries: items }));
}

export function RevisionPage() {
  const navigate = useNavigate();
  const { snapshot, hydrated, topicMasteryFor } = useLearningData();
  const now = Date.now();
  const due = useMemo(() => dueObjectives(snapshot, now), [snapshot, now]);
  const upcoming = useMemo(() => upcomingObjectives(snapshot, now), [snapshot, now]);
  const weak = useMemo(() => weakObjectives(snapshot), [snapshot]);
  const dueGroups = useMemo(() => groupByTopic(due), [due]);
  const upcomingGroups = useMemo(() => groupByTopic(upcoming).slice(0, 6), [upcoming]);
  const overdue = due.filter((mastery) => (mastery.nextReviewAt ?? now) < now - 86_400_000).length;
  const mastered = Object.values(snapshot.objectives).filter((mastery) => calculateMastery(mastery) >= 85);

  function startReview(topicId: string) {
    navigate(`/quiz/${topicId}?mode=revision`);
  }

  return (
    <section className="page revision-page">
      <PageHeader
        eyebrow="SPACED REPETITION"
        title="Revision that arrives when you need it"
        description="Short retrieval sessions are scheduled from your actual answers, confidence and recall history."
        action={
          <div className="row-actions">
            <button className="btn btn-secondary" type="button" onClick={() => navigate("/mistakes")}>
              Mistake notebook
            </button>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!dueGroups.length}
              onClick={() => dueGroups[0] && startReview(dueGroups[0].topicId)}
            >
              Review {dueGroups.length ? `${dueGroups.length} topic${dueGroups.length === 1 ? "" : "s"}` : "now"}
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
        }
      />

      {!hydrated ? (
        <div className="card empty-state"><span className="skeleton skeleton-card" /> Loading your revision schedule…</div>
      ) : (
        <>
          <div className="learning-stat-grid">
            <article className="learning-stat"><span>Due now</span><strong>{due.length}</strong><small>learning objectives</small></article>
            <article className="learning-stat"><span>Overdue</span><strong>{overdue}</strong><small>need a shorter interval</small></article>
            <article className="learning-stat"><span>Upcoming</span><strong>{upcoming.length}</strong><small>already scheduled</small></article>
            <article className="learning-stat"><span>Strong recall</span><strong>{mastered.length}</strong><small>objectives at 85%+</small></article>
          </div>

          {dueGroups.length === 0 && Object.keys(snapshot.lessons).length === 0 && snapshot.attempts.length === 0 ? (
            <div className="card empty-state">
              <Icon name="clock" size={28} />
              <h2>Your schedule starts with real learning</h2>
              <p>Complete a lesson or answer a quiz. TutorTwin will schedule the next retrieval from what you actually did.</p>
              <button className="btn btn-primary" type="button" onClick={() => navigate("/learn")}>Start a lesson</button>
            </div>
          ) : (
            <div className="revision-layout">
              <section className="card revision-panel">
                <div className="section-head">
                  <div><p className="eyebrow">QUEUE</p><h2>Due and overdue</h2></div>
                  <span className="count-pill">{dueGroups.length}</span>
                </div>
                {dueGroups.length ? (
                  <div className="revision-list">
                    {dueGroups.map(({ topicId, masteries }) => {
                      const entry = topicEntry(topicId);
                      if (!entry) return null;
                      const retention = Math.round(
                        masteries.reduce((sum, mastery) => sum + retentionEstimate(mastery, now), 0) / masteries.length * 100
                      );
                      const earliest = Math.min(...masteries.map((mastery) => mastery.nextReviewAt ?? now));
                      return (
                        <article key={topicId} className="revision-item">
                          <span className="revision-item-icon"><Icon name="clock" size={17} /></span>
                          <div className="revision-item-copy">
                            <small>{entry.subject.name} · {entry.subject.board}</small>
                            <strong>{entry.topic.title}</strong>
                            <span>{dueLabel(earliest, now)} · {retention}% estimated retention · {topicMasteryFor(topicId)}% mastery</span>
                          </div>
                          <button className="btn btn-small btn-secondary" type="button" onClick={() => startReview(topicId)}>
                            Review <Icon name="arrow-right" size={14} />
                          </button>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state compact">
                    <Icon name="check" size={24} />
                    <h3>Nothing due right now</h3>
                    <p>Your next scheduled reviews are listed below. You can still practise any topic early.</p>
                  </div>
                )}
              </section>

              <aside className="revision-side">
                <section className="card revision-panel">
                  <div className="section-head"><div><p className="eyebrow">UPCOMING</p><h2>Next reviews</h2></div></div>
                  {upcomingGroups.length ? (
                    <div className="compact-list">
                      {upcomingGroups.map(({ topicId, masteries }) => {
                        const entry = topicEntry(topicId);
                        if (!entry) return null;
                        return (
                          <button key={topicId} type="button" onClick={() => navigate(`/learn/${topicId}`)}>
                            <span>{entry.topic.title}</span>
                            <small>{dueLabel(masteries[0].nextReviewAt, now)}</small>
                          </button>
                        );
                      })}
                    </div>
                  ) : <p className="muted">No upcoming reviews yet.</p>}
                </section>

                <section className="card revision-panel">
                  <div className="section-head"><div><p className="eyebrow">WEAK CONCEPTS</p><h2>Needs attention</h2></div></div>
                  {weak.length ? (
                    <div className="compact-list">
                      {weak.slice(0, 5).map((mastery) => {
                        const entry = topicEntry(mastery.topicId);
                        if (!entry) return null;
                        return (
                          <button key={mastery.objectiveId} type="button" onClick={() => startReview(mastery.topicId)}>
                            <span>{entry.topic.title}</span>
                            <small>{calculateMastery(mastery)}% mastery</small>
                          </button>
                        );
                      })}
                    </div>
                  ) : <p className="muted">Weak concepts appear here after you answer questions.</p>}
                </section>
              </aside>
            </div>
          )}
        </>
      )}
    </section>
  );
}
