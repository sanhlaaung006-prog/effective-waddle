import { Link, useParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { BackToDiscover, SourceNotice } from "../../components/openstart/SourceCard";
import { CourseCard } from "../../components/openstart/CourseCard";
import { ProviderBadge, ReadinessBadge, formatSyncTime } from "../../components/openstart/CatalogBits";
import { READINESS } from "../../lib/open-course";
import { useLiveCatalog } from "../catalog/useLiveCatalog";
import { useLearningPath } from "../path/LearningPathContext";

function foundationFor(subject: string): { to: string; title: string; detail: string } {
  if (subject === "Mathematics") {
    return { to: "/learn/subject/ged-maths", title: "Math foundations", detail: "Strengthen number, algebra, geometry and data before the university pace begins." };
  }
  if (subject === "Computer Science") {
    return { to: "/learn/subject/igcse-cs", title: "Computer science foundations", detail: "Build computational thinking and programming confidence before a university course." };
  }
  if (subject === "Science") {
    return { to: "/learn/subject/ged-science", title: "Science foundations", detail: "Revisit core scientific ideas, evidence and experiments in complete reading chapters." };
  }
  return { to: "/learn/subject/ged-rla", title: "Reading & reasoning", detail: "Practise finding claims, weighing evidence and reading denser material with confidence." };
}

export function CoursePage() {
  const { courseId } = useParams();
  const { payload, status } = useLiveCatalog();
  const { isSaved, toggleSaved, toggleCompleted, saved } = useLearningPath();
  const savedItem = saved.find((item) => item.course.id === courseId);
  const course = payload?.courses.find((item) => item.id === courseId) ?? savedItem?.course;

  if (!course) {
    return (
      <section className="page narrow">
        <BackToDiscover />
        <div className="empty-state card">
          <h1>{status === "loading" ? "Finding that course…" : "That course is not in this sync"}</h1>
          <p>
            {status === "loading"
              ? "The live university catalogues are still loading."
              : "The university may have changed its catalogue. Browse the latest results or open a saved course from your path."}
          </p>
          {status !== "loading" && <Link className="btn btn-primary" to="/discover">Browse all courses</Link>}
        </div>
      </section>
    );
  }

  const savedNow = isSaved(course.id);
  const canReadInOpenStart = course.providerId === "mit" && course.url.includes("/courses/");
  const foundation = foundationFor(course.subject);
  const related = (payload?.courses ?? [])
    .filter((item) => item.id !== course.id && (item.subject === course.subject || item.providerId === course.providerId))
    .slice(0, 3);

  return (
    <section className="page course-page">
      <BackToDiscover />

      <div className="course-hero">
        <div className="course-hero-copy">
          <div className="course-hero-badges">
            <ProviderBadge course={course} />
            <ReadinessBadge course={course} />
            <span className="subject-pill">{course.subject}</span>
          </div>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
          <div className="course-hero-actions">
            {canReadInOpenStart && (
              <Link className="btn btn-primary" to={`/read?course=${encodeURIComponent(course.url)}`}>
                Read in OpenStart <Icon name="book" size={16} />
              </Link>
            )}
            <a className={`btn ${canReadInOpenStart ? "btn-secondary" : "btn-primary"}`} href={course.url} target="_blank" rel="noreferrer">
              Open at {course.providerShort} <Icon name="arrow-right" size={16} />
            </a>
            <button
              className={`btn btn-secondary ${savedNow ? "is-saved" : ""}`}
              type="button"
              aria-pressed={savedNow}
              onClick={() => toggleSaved(course)}
            >
              <Icon name={savedNow ? "check" : "bookmark"} size={16} />
              {savedNow ? "Saved to my path" : "Save to my path"}
            </button>
          </div>
          <p className="external-note">
            {canReadInOpenStart
              ? "Read the MIT course text here first, with the original university page one tap away."
              : "Opens the university’s own page. Check current price, schedule and prerequisites there."}
          </p>
        </div>
        <aside className="course-fact-card" aria-label="Course facts">
          <span className="fact-card-kicker">AT A GLANCE</span>
          <dl>
            <div><dt>Provider</dt><dd>{course.provider}</dd></div>
            <div><dt>Subject</dt><dd>{course.subject}</dd></div>
            {course.duration && <div><dt>Timing</dt><dd>{course.duration}</dd></div>}
            {course.instructor && <div><dt>Instructor</dt><dd>{course.instructor}</dd></div>}
            <div><dt>Access</dt><dd>{course.free ? "Free to explore" : "Check at source"}</dd></div>
          </dl>
          <span className="fact-source">Source: {course.sourceName}</span>
        </aside>
      </div>

      <div className="course-guidance-grid">
        <section className="guidance-card">
          <p className="eyebrow">A REALISTIC START</p>
          <h2>{READINESS[course.readiness].label}</h2>
          <p>{course.readinessReason}</p>
          <div className={`readiness-explainer readiness-${course.readiness}`}>
            <strong>What this means</strong>
            <span>{READINESS[course.readiness].detail} This is guidance, not a gate — curiosity counts.</span>
          </div>
        </section>

        <section className="guidance-card bridge-card">
          <p className="eyebrow">IF IT FEELS TOO BIG</p>
          <h2>Build the bridge first</h2>
          <p>{foundation.detail}</p>
          <Link className="btn btn-secondary" to={foundation.to}>
            {foundation.title} <Icon name="arrow-right" size={15} />
          </Link>
          <small>Foundation chapters are built in. You can come back to this course whenever you’re ready.</small>
        </section>
      </div>

      {savedNow && (
        <section className="saved-progress-card">
          <div>
            <p className="eyebrow">IN YOUR PATH</p>
            <h2>{savedItem?.completedAt ? "You marked this complete." : "One course at a time."}</h2>
            <p>{savedItem?.completedAt ? "Nice work. Keep the materials for revision or move to the next saved course." : "Open the university material when you have time. Come back and mark it complete when it’s done."}</p>
          </div>
          <button className="btn btn-secondary" type="button" onClick={() => toggleCompleted(course.id)}>
            <Icon name="check" size={16} /> {savedItem?.completedAt ? "Mark as in progress" : "Mark complete"}
          </button>
        </section>
      )}

      <section className="provenance-card">
        <div>
          <p className="eyebrow">WHERE THIS CAME FROM</p>
          <h2>{course.sourceName}</h2>
          <p>
            This entry was {course.sourceKind === "api" ? "read from an official public API" : "read from a public course catalogue"}.
            Metadata was last seen {formatSyncTime(course.lastSeenAt)}. Discovery uses metadata only.
            {canReadInOpenStart && " The MIT Reader separately fetches published course text on demand, keeps the original URL attached and links to MIT's licence."}
          </p>
        </div>
        <a className="text-link" href={course.sourceUrl} target="_blank" rel="noreferrer">
          Inspect the source <Icon name="arrow-right" size={14} />
        </a>
      </section>

      {related.length > 0 && (
        <section className="home-section" aria-labelledby="related-heading">
          <div className="section-heading-row">
            <div><p className="eyebrow">KEEP EXPLORING</p><h2 id="related-heading">Related open courses</h2></div>
          </div>
          <div className="course-grid related-grid">
            {related.map((item) => <CourseCard key={item.id} course={item} compact />)}
          </div>
        </section>
      )}

      <SourceNotice />
    </section>
  );
}