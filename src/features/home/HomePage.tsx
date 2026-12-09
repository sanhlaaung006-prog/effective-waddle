import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../../components/ui/Icon";
import { CourseCard, CourseCardSkeleton } from "../../components/openstart/CourseCard";
import { SourceNotice } from "../../components/openstart/SourceCard";
import { SyncPill } from "../../components/openstart/CatalogBits";
import { LEARNER_STAGES, courseMatchesStage, type LearnerStage, type Readiness } from "../../lib/open-course";
import { useLiveCatalog } from "../catalog/useLiveCatalog";
import { useLearningPath } from "../path/LearningPathContext";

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
    detail: "Number, algebra, geometry and data — one short interactive challenge at a time.",
    to: "/learn/subject/ged-maths",
    icon: "math",
    tone: "pink",
    level: "Start here",
  },
  {
    title: "Reading & reasoning",
    detail: "Main ideas, evidence, inference and clear arguments without exam-speak.",
    to: "/learn/subject/ged-rla",
    icon: "language",
    tone: "yellow",
    level: "Start here",
  },
  {
    title: "Science foundations",
    detail: "Investigate cells, forces, energy and experiments before university-level science.",
    to: "/learn/subject/ged-science",
    icon: "science",
    tone: "cyan",
    level: "Build confidence",
  },
  {
    title: "Computer science",
    detail: "Think computationally and write your first programs before trying CS50 or MIT.",
    to: "/learn/subject/igcse-cs",
    icon: "cs",
    tone: "purple",
    level: "No experience needed",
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
          <h1>Big ideas.<br /><span>No enrolment required.</span></h1>
          <p className="hero-lede">
            Start again without starting from zero. OpenStart brings free learning from MIT, Harvard,
            Yale, Stanford and beyond into one path — with foundations for the days school didn’t cover.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" type="button" onClick={() => navigate("/discover")}>
              Explore free courses <Icon name="arrow-right" size={16} />
            </button>
            <button className="btn btn-secondary" type="button" onClick={() => navigate("/learn")}>
              Build my foundations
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
              <div><strong>Find your level</strong><span>Middle school, high school or a fresh start.</span></div>
            </li>
            <li>
              <span className="route-number">02</span>
              <div><strong>Build the bridge</strong><span>Short foundation lessons fill the gaps first.</span></div>
            </li>
            <li>
              <span className="route-number">03</span>
              <div><strong>Learn from the source</strong><span>Open real university materials, free at the provider.</span></div>
            </li>
          </ol>
          <div className="route-map-foot">
            <span>{payload ? `${payload.courses.length} courses` : "Course catalogue"}</span>
            <span>{payload?.live ? `${liveSources} live sources` : "4 university sources"}</span>
          </div>
        </aside>
      </div>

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
            <p>Foundation lessons still work offline. You can also try the university sync again.</p>
            <Link className="btn btn-primary" to="/sources">Check source status</Link>
          </div>
        )}
      </section>

      <section className="home-section" aria-labelledby="foundations-heading">
        <div className="section-heading-row">
          <div>
            <p className="eyebrow">THE BRIDGE</p>
            <h2 id="foundations-heading">Build the skills university pages assume</h2>
          </div>
          <Link className="text-link" to="/learn">All foundation paths <Icon name="arrow-right" size={14} /></Link>
        </div>
        <div className="foundation-grid">
          {FOUNDATIONS.map((foundation) => (
            <Link key={foundation.to} to={foundation.to} className={`foundation-card tone-${foundation.tone}`}>
              <span className="foundation-icon"><Icon name={foundation.icon} size={22} /></span>
              <span className="foundation-level">{foundation.level}</span>
              <strong>{foundation.title}</strong>
              <span>{foundation.detail}</span>
              <span className="foundation-cta">Start learning <Icon name="arrow-right" size={14} /></span>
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