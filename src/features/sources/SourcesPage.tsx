import type { CatalogSource, ProviderId } from "../../lib/open-course";
import { Icon } from "../../components/ui/Icon";
import { SourceCard, SourceNotice } from "../../components/openstart/SourceCard";
import { SyncPill, formatSyncTime } from "../../components/openstart/CatalogBits";
import { useLiveCatalog } from "../catalog/useLiveCatalog";

const DIRECTORY: CatalogSource[] = [
  { id: "mit", name: "MIT OpenCourseWare", url: "https://ocw.mit.edu/", kind: "api", status: "error", courseCount: 0, fetchedAt: new Date(0).toISOString() },
  { id: "harvard", name: "Harvard University", url: "https://pll.harvard.edu/catalog/free", kind: "scrape", status: "error", courseCount: 0, fetchedAt: new Date(0).toISOString() },
  { id: "yale", name: "Open Yale Courses", url: "https://oyc.yale.edu/courses", kind: "scrape", status: "error", courseCount: 0, fetchedAt: new Date(0).toISOString() },
  { id: "stanford", name: "Stanford Online", url: "https://online.stanford.edu/explore", kind: "scrape", status: "error", courseCount: 0, fetchedAt: new Date(0).toISOString() },
];

const SOURCE_IDS: ProviderId[] = ["mit", "harvard", "yale", "stanford"];

export function SourcesPage() {
  const { payload, status, refreshing, refresh } = useLiveCatalog();
  const sources = SOURCE_IDS.map((id) => payload?.sources.find((source) => source.id === id) ?? DIRECTORY.find((source) => source.id === id)!);

  return (
    <section className="page sources-page">
      <header className="sources-header">
        <div>
          <p className="eyebrow">LIVE DATA, WITHOUT THE BLACK BOX</p>
          <h1>Straight from the universities.</h1>
          <p>
            OpenStart reads public metadata on the server, normalises it into one catalogue and keeps the original
            source attached to every course. No login, paywall or enrolment system is bypassed.
          </p>
        </div>
        <div className="discover-sync">
          <SyncPill status={status} refreshing={refreshing} />
          <button className="btn btn-small btn-secondary" type="button" onClick={refresh} disabled={refreshing}>
            {refreshing ? "Syncing…" : "Run live sync"}
          </button>
        </div>
      </header>

      {payload?.notice && <div className="catalog-notice" role="status"><Icon name="globe" size={17} /><span>{payload.notice}</span></div>}

      <div className="source-summary-grid">
        <div><strong>{payload?.courses.length ?? "—"}</strong><span>courses in catalogue</span></div>
        <div><strong>{payload?.sources.filter((source) => source.status === "live").length ?? "—"}</strong><span>sources live now</span></div>
        <div><strong>12h</strong><span>server cache window</span></div>
        <div><strong>{payload ? formatSyncTime(payload.fetchedAt) : "—"}</strong><span>{payload?.live ? "last successful sync" : "bundled snapshot date"}</span></div>
      </div>

      <div className="source-grid">
        {sources.map((source) => <SourceCard key={source.id} source={source} />)}
      </div>

      <section className="sync-explainer">
        <div>
          <p className="eyebrow">HOW THE SCRAPER WORKS</p>
          <h2>Public pages in. Useful choices out.</h2>
        </div>
        <ol>
          <li><span>01</span><div><strong>Read politely</strong><p>MIT uses its documented public API. Harvard, Yale and Stanford use their public catalogue pages. Requests identify OpenStart and run in parallel with timeouts.</p></div></li>
          <li><span>02</span><div><strong>Normalise, don’t invent</strong><p>Titles, descriptions, subjects and links are preserved from the source. Readiness labels are guidance from OpenStart, not university requirements.</p></div></li>
          <li><span>03</span><div><strong>Cache and disclose</strong><p>Successful syncs are cached for twelve hours. Failures are shown per source; a small bundled snapshot is always labelled as such.</p></div></li>
        </ol>
      </section>

      <SourceNotice />
    </section>
  );
}