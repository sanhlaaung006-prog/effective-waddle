import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../../components/ui/Icon";
import { CourseCard, CourseCardSkeleton } from "../../components/openstart/CourseCard";
import { SourceNotice } from "../../components/openstart/SourceCard";
import { SyncPill } from "../../components/openstart/CatalogBits";
import { LEARNER_STAGES, courseMatchesStage, type LearnerStage, type Readiness } from "../../lib/open-course";
import { useLiveCatalog } from "../catalog/useLiveCatalog";
import { useLearningPath } from "../path/LearningPathContext";
import { MIT_READER_COURSES } from "../../lib/mit-reader-courses";

const FOUNDATIONS: Array<{
  title: string;
  detail: string;
  to: string;
  icon: IconName;
  tone: string;
  level: string;
}> = [
  {
    title: "Math that makes sense",
    detail: "Number, algebra, geometry and data, written as full chapters with worked examples.",
    to: "/learn/subject/ged-maths",
    icon: "math",
    tone: "pink",
    level: "Read now",
  },
  {
    title: "Reading & reasoning",
    detail: "Main ideas, evidence, inference and clear arguments in long-form reading.",
    to: "/learn/subject/ged-rla",
    icon: "language",
    tone: "yellow",
    level: "Read now",
  },
  {
    title: "Science foundations",
    detail: "Cells, forces, energy and experiments explained as complete chapters.",
    to: "/learn/subject/ged-science",
    icon: "science",
    tone: "cyan",
    level: "Full chapter",
  },
  {
    title: "Computer science",
    detail: "Logic, algorithms and programming, from first idea to worked code.",
    to: "/learn/subject/igcse-cs",
    icon: "cs",
    tone: "purple",
    level: "Beginner text",
  },
];

const STAGE_ORDER: Record<LearnerStage, Readiness[]> = {
  middle: ["middle", "high"],
  high: ["high", "bridge"],
  returning: ["high", "middle", "bridge"],
};

export function HomePage() {
  const navigate = useNavigate();
  const { payload, status, refreshing } = useLiveCatalog();
  const { stage, setStage, saved } = useLearningPath();

  const featured = useMemo(() => {
    const courses = (payload?.courses ?? []).filter((course) => courseMatchesStage(course, stage));
    return [...courses]
      .sort((a, b) => STAGE_ORDER[stage].indexOf(a.readiness) - STAGE_ORDER[stage].indexOf(b.readiness))
      .slice(0, 4);
  }, [payload?.courses, stage]);

  const liveSources = payload?.sources.filter((source) => source.status === "live").length ?? 0;

  return (
    <section className="page openstart-home">
      <div className="openstart-hero">
        <div className="hero-copy">
          <p className="eyebrow">FOR MIDDLE-GRADE, HIGH-SCHOOL & RETURNING LEARNERS</p>
          <h1>Read deeply.<br /><span>Understand simply.</span></h1>
          <p className="hero-lede">
            OpenStart turns MIT OpenCourseWare and foundation subjects into long-form reading.
            No missions, no streak and no quiz gate — just the text, with Caveman ready to explain
            any hard passage in plain language.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" type="button" onClick={() => navigate("/read")}>
              Read MIT course text <Icon name="arrow-right" size={16} />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => navigate("/learn")}>
              Open the reading room
            </button>
          </div>
          <div className="hero-sync-row">
            <SyncPill status={status} refreshing={refreshing} />
            <span>No account · progress stays on this device</span>
          </div>
        </div>

        <aside className="route-map" aria-label="How OpenStart works">
          <div className="route-map-head">
            <span>YOUR ROUTE</span>
            <span>01 — 03</span>
          </div>
          <ol>
            <li>
              <span className="route-number">01</span>
              <div><strong>Choose a text</strong><span>MIT course pages, notes and full foundation chapters.</span></div>
            </li>
            <li>
              <span className="route-number">02</span>
              <div><strong>Read without interruption</strong><span>Long pages, useful contents and adjustable type.</span></div>
            </li>
            <li>
              <span className="route-number">03</span>
              <div><strong>Ask Caveman</strong><span>Highlight a passage and hear the idea in plain language.</span></div>
            </li>
          </ol>
          <div className="route-map-foot">
            <span>{payload ? `${payload.courses.length} courses` : "Course catalogue"}</span>
            <span>{payload?.live ? `${liveSources} live sources` : "4 university sources"}</span>
          </div>
        </aside>
      </div>

      <section className="home-section reading-shelf-home" aria-labelledby="mit-shelf-heading">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">START WITH A FULL TEXT</p>
            <h2 id="mit-shelf-heading">MIT reading, page by page</h2>
          </div>
          <Link className="text-link" to="/read">Open the MIT reader <Icon name="arrow-right" size={14} /></Link>
        </div>
        <div className="reading-course-list">
          {MIT_READER_COURSES.map((course, index) => (
            <Link key={course.url} className="reading-course-row" to={`/read?course=${encodeURIComponent(course.url)}`}>
              <span className="reading-course-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="reading-course-copy">
                <small>{course.subject} · MIT OpenCourseWare Scholar</small>
                <strong>{course.title}</strong>
                <span>{course.description}</span>
              </span>
              <span className="reading-course-action">Read <Icon name="arrow-right" size={15} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="stage-section" aria-labelledby="stage-heading">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">MAKE IT YOURS</p>
            <h2 id="stage-heading">Where are you starting?</h2>
          </div>
          <p>This changes recommendations, not what you’re allowed to explore.</p>
        </div>
        <div className="stage-grid">
          {LEARNER_STAGES.map((option) => (
            <button
              type="button"
              key={option.id}
              className={`stage-card ${stage === option.id ? "active" : ""}`}
              aria-pressed={stage === option.id}
              onClick={() => setStage(option.id)}
            >
              <span className="stage-radio" aria-hidden="true"><Icon name="check" size={13} /></span>
              <strong>{option.label}</strong>
              <span>{option.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="home-section" aria-labelledby="featured-heading">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">LIVE OPEN LEARNING</p>
            <h2 id="featured-heading">A good next course</h2>
          </div>
          <Link className="text-link" to="/discover">Browse the full catalogue <Icon name="arrow-right" size={14} /></Link>
        </div>
        <div className="course-grid home-course-grid">
          {status === "loading" && !payload
            ? Array.from({ length: 4 }, (_, index) => <CourseCardSkeleton key={index} />)
            : featured.map((course) => <CourseCard key={course.id} course={course} compact />)}
        </div>
        {status === "error" && !payload && (
          <div className="empty-state card">
            <h3>The live catalogue is taking a breather</h3>
            <p>The reading room still works offline. You can also try the university sync again.</p>
            <Link className="btn btn-primary" to="/sources">Check source status</Link>
          </div>
        )}
      </section>

      <section className="home-section" aria-labelledby="foundations-heading">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">THE READING ROOM</p>
            <h2 id="foundations-heading">Read the foundations properly</h2>
          </div>
          <Link className="text-link" to="/learn">All textbooks <Icon name="arrow-right" size={14} /></Link>
        </div>
        <div className="foundation-grid">
          {FOUNDATIONS.map((foundation) => (
            <Link key={foundation.to} to={foundation.to} className={`foundation-card tone-${foundation.tone}`}>
              <span className="foundation-icon"><Icon name={foundation.icon} size={22} /></span>
              <span className="foundation-level">{foundation.level}</span>
              <strong>{foundation.title}</strong>
              <span>{foundation.detail}</span>
              <span className="foundation-cta">Read chapters <Icon name="arrow-right" size={14} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="home-path-banner">
        <div>
          <p className="eyebrow">YOUR SPACE, NOT A LEADERBOARD</p>
          <h2>{saved.length ? `${saved.length} course${saved.length === 1 ? "" : "s"} in your path.` : "Save the ones that feel possible."}</h2>
          <p>No streak to protect and nothing to catch up on. Make a small plan and come back when you can.</p>
        </div>
        <Link className="btn btn-secondary" to="/my-path">
          {saved.length ? "Open my path" : "Start my path"} <Icon name="arrow-right" size={16} />
        </Link>
      </section>

      <SourceNotice />
    </section>
  );
}