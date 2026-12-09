import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CourseCard, CourseCardSkeleton } from "../../components/openstart/CourseCard";
import { SourceNotice } from "../../components/openstart/SourceCard";
import { SyncPill, formatSyncTime } from "../../components/openstart/CatalogBits";
import { Icon } from "../../components/ui/Icon";
import { SUBJECTS, courseMatchesStage, type ProviderId, type Readiness } from "../../lib/open-course";
import { useLiveCatalog } from "../catalog/useLiveCatalog";
import { useLearningPath } from "../path/LearningPathContext";

const PROVIDERS: Array<{ id: ProviderId | "all"; label: string }> = [
  { id: "all", label: "All universities" },
  { id: "mit", label: "MIT" },
  { id: "harvard", label: "Harvard" },
  { id: "yale", label: "Yale" },
  { id: "stanford", label: "Stanford" },
];

export function DiscoverPage() {
  const { payload, status, refreshing, refresh, retry } = useLiveCatalog();
  const { stage } = useLearningPath();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [provider, setProvider] = useState<ProviderId | "all">((searchParams.get("provider") as ProviderId) || "all");
  const [subject, setSubject] = useState(searchParams.get("subject") ?? "all");
  const [level, setLevel] = useState<"for-me" | "all" | Readiness>(
    (searchParams.get("level") as "for-me" | "all" | Readiness) || "for-me"
  );
  const [sort, setSort] = useState<"match" | "title" | "provider">("match");
  const [visible, setVisible] = useState(12);

  useEffect(() => {
    const next = new URLSearchParams();
    if (query.trim()) next.set("q", query.trim());
    if (provider !== "all") next.set("provider", provider);
    if (subject !== "all") next.set("subject", subject);
    if (level !== "for-me") next.set("level", level);
    const nextQuery = next.toString();
    const currentQuery = window.location.search.replace(/^\?/, "");
    if (nextQuery !== currentQuery) setSearchParams(next, { replace: true });
    setVisible(12);
  }, [level, provider, query, setSearchParams, subject]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const courses = (payload?.courses ?? []).filter((course) => {
      if (provider !== "all" && course.providerId !== provider) return false;
      if (subject !== "all" && course.subject !== subject) return false;
      if (level === "for-me" && !courseMatchesStage(course, stage)) return false;
      if (level !== "for-me" && level !== "all" && course.readiness !== level) return false;
      if (!needle) return true;
      return `${course.title} ${course.provider} ${course.subject} ${course.topics.join(" ")} ${course.description}`
        .toLowerCase()
        .includes(needle);
    });
    if (sort === "title") return [...courses].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "provider") return [...courses].sort((a, b) => a.provider.localeCompare(b.provider) || a.title.localeCompare(b.title));
    return courses;
  }, [level, payload?.courses, provider, query, sort, stage, subject]);

  return (
    <section className="page discover-page">
      <header className="discover-header">
        <div>
          <p className="eyebrow">THE OPEN CATALOGUE</p>
          <h1>Find a course worth starting.</h1>
          <p>Real public courses from leading universities, sorted into realistic starting points — not a wall of admissions pages.</p>
        </div>
        <div className="discover-sync">
          <SyncPill status={status} refreshing={refreshing} />
          <button className="btn btn-small btn-secondary" type="button" onClick={refresh} disabled={refreshing}>
            {refreshing ? "Syncing…" : "Refresh live data"}
          </button>
          {payload && <small>{payload.live ? "Last synced" : "Snapshot from"} {formatSyncTime(payload.fetchedAt)}</small>}
        </div>
      </header>

      {payload?.notice && <div className="catalog-notice" role="status"><Icon name="globe" size={17} /><span>{payload.notice}</span></div>}

      <section className="catalog-controls" aria-label="Filter courses">
        <label className="catalog-search">
          <span className="sr-only">Search courses</span>
          <Icon name="search" size={18} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try Python, biology, writing, economics…"
          />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search"><Icon name="x" size={15} /></button>}
        </label>
        <div className="catalog-filter-row">
          <label>
            <span>University</span>
            <select value={provider} onChange={(event) => setProvider(event.target.value as ProviderId | "all")}>
              {PROVIDERS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <label>
            <span>Subject</span>
            <select value={subject} onChange={(event) => setSubject(event.target.value)}>
              <option value="all">All subjects</option>
              {SUBJECTS.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </label>
          <label>
            <span>Starting point</span>
            <select value={level} onChange={(event) => setLevel(event.target.value as "for-me" | "all" | Readiness)}>
              <option value="for-me">Matched to me</option>
              <option value="all">Every level</option>
              <option value="middle">Middle-grade start</option>
              <option value="high">High-school stretch</option>
              <option value="bridge">University bridge</option>
            </select>
          </label>
          <label>
            <span>Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as "match" | "title" | "provider")}>
              <option value="match">Best starting point</option>
              <option value="title">Title A–Z</option>
              <option value="provider">University A–Z</option>
            </select>
          </label>
        </div>
      </section>

      <div className="catalog-results-head">
        <p aria-live="polite">
          {status === "loading" && !payload
            ? "Reading public university catalogues…"
            : `${filtered.length} course${filtered.length === 1 ? "" : "s"}`}
        </p>
        {payload && <span>{payload.live ? "Live metadata" : "Snapshot metadata"} · always confirm at the university</span>}
      </div>

      <div className="course-grid catalog-grid">
        {status === "loading" && !payload
          ? Array.from({ length: 8 }, (_, index) => <CourseCardSkeleton key={index} />)
          : filtered.slice(0, visible).map((course) => <CourseCard key={course.id} course={course} />)}
      </div>

      {payload && filtered.length === 0 && (
        <div className="empty-state card">
          <Icon name="search" size={24} />
          <h2>No course matches that combination</h2>
          <p>Try a broader subject, switch to “Every level”, or clear the search.</p>
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => { setQuery(""); setProvider("all"); setSubject("all"); setLevel("all"); }}
          >
            Clear all filters
          </button>
        </div>
      )}

      {!payload && status === "error" && (
        <div className="empty-state card" role="alert">
          <Icon name="globe" size={24} />
          <h2>We couldn’t reach the university catalogues</h2>
          <p>
            Your connection may be offline, or the catalogue service may not be available on this host.
            Foundation lessons and any saved courses still work. Try the live sync again.
          </p>
          <div className="empty-state-actions">
            <button className="btn btn-primary" type="button" onClick={retry} disabled={refreshing}>
              {refreshing ? "Trying again…" : "Try again"}
            </button>
            <Link className="btn btn-secondary" to="/learn">Use foundation lessons</Link>
            <Link className="btn btn-ghost" to="/my-path">Open saved courses</Link>
          </div>
        </div>
      )}

      {visible < filtered.length && (
        <div className="show-more-row">
          <button className="btn btn-secondary" type="button" onClick={() => setVisible((count) => count + 12)}>
            Show {Math.min(12, filtered.length - visible)} more courses
          </button>
        </div>
      )}

      <SourceNotice />
    </section>
  );
}