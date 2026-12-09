import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { ProviderBadge, ReadinessBadge } from "../../components/openstart/CatalogBits";
import { SourceNotice } from "../../components/openstart/SourceCard";
import { LEARNER_STAGES } from "../../lib/open-course";
import { useLearningPath } from "../path/LearningPathContext";

export function PathPage() {
  const { saved, stage, removeSaved, toggleCompleted, clearPath } = useLearningPath();
  const completed = saved.filter((item) => item.completedAt).length;
  const progress = saved.length ? Math.round((completed / saved.length) * 100) : 0;
  const stageLabel = LEARNER_STAGES.find((option) => option.id === stage)?.label ?? "Your path";
  const ordered = [...saved].sort((a, b) => Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)));

  function exportPath() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), stage, courses: saved }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "openstart-learning-path.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="page path-page">
      <header className="path-page-header">
        <div>
          <p className="eyebrow">YOUR LEARNING PATH · {stageLabel.toUpperCase()}</p>
          <h1>Small steps still count.</h1>
          <p>Save open courses, build the missing foundations and finish at a pace that works around real life.</p>
        </div>
        {saved.length > 0 && (
          <div className="path-progress-summary">
            <strong>{completed}/{saved.length}</strong>
            <span>courses complete</span>
            <div className="path-progress-bar" aria-label={`${progress}% complete`}><span style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </header>

      {saved.length === 0 ? (
        <div className="empty-path">
          <span className="empty-path-icon"><Icon name="bookmark" size={28} /></span>
          <h2>Your path is ready when you are</h2>
          <p>Save a university course that interests you. If it feels too advanced, start with its foundation bridge instead.</p>
          <div className="empty-path-actions">
            <Link className="btn btn-primary" to="/discover">Explore live courses <Icon name="arrow-right" size={16} /></Link>
            <Link className="btn btn-secondary" to="/learn">Build foundations first</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="path-list-head">
            <p>{saved.length - completed} still to explore · saved in this browser</p>
            <div>
              <button className="btn btn-small btn-secondary" type="button" onClick={exportPath}>
                <Icon name="download" size={14} /> Export plan
              </button>
              <button
                className="btn btn-small btn-ghost"
                type="button"
                onClick={() => {
                  if (window.confirm("Remove every saved course from this learning path?")) clearPath();
                }}
              >
                Clear path
              </button>
            </div>
          </div>

          <ol className="saved-course-list">
            {ordered.map((item, index) => (
              <li key={item.course.id} className={`saved-course-item ${item.completedAt ? "completed" : ""}`}>
                <span className="saved-step" aria-hidden="true">
                  {item.completedAt ? <Icon name="check" size={18} /> : String(index + 1).padStart(2, "0")}
                </span>
                <div className="saved-course-main">
                  <div className="saved-course-badges">
                    <ProviderBadge course={item.course} />
                    <ReadinessBadge course={item.course} />
                  </div>
                  <h2><Link to={`/course/${item.course.id}`}>{item.course.title}</Link></h2>
                  <p>{item.course.description}</p>
                  <div className="saved-course-links">
                    <a href={item.course.url} target="_blank" rel="noreferrer">
                      Open at {item.course.providerShort} <Icon name="arrow-right" size={13} />
                    </a>
                    <Link to={`/course/${item.course.id}`}>Course guide</Link>
                  </div>
                </div>
                <div className="saved-course-actions">
                  <button
                    type="button"
                    className={`complete-button ${item.completedAt ? "done" : ""}`}
                    aria-pressed={Boolean(item.completedAt)}
                    onClick={() => toggleCompleted(item.course.id)}
                  >
                    <Icon name="check" size={15} /> {item.completedAt ? "Completed" : "Mark complete"}
                  </button>
                  <button
                    type="button"
                    className="remove-saved-button"
                    onClick={() => removeSaved(item.course.id)}
                    aria-label={`Remove ${item.course.title} from my path`}
                  >
                    <Icon name="trash" size={15} /> Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      <SourceNotice />
    </section>
  );
}