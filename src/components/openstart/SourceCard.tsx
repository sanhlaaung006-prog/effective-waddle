import { Link } from "react-router-dom";
import type { CatalogSource } from "../../lib/open-course";
import { Icon } from "../ui/Icon";
import { formatSyncTime } from "./CatalogBits";

export function SourceCard({ source }: { source: CatalogSource }) {
  return (
    <article className={`source-card source-${source.status}`}>
      <div className="source-card-head">
        <span className="source-symbol" aria-hidden="true">{source.name.slice(0, 1)}</span>
        <div>
          <h3>{source.name}</h3>
          <span>{source.kind === "api" ? "Official public API" : "Public catalogue page"}</span>
        </div>
        <span className={`source-status-dot source-${source.status}`} aria-label={source.status} />
      </div>
      <p>
        {source.status === "live"
          ? `${source.courseCount} current course${source.courseCount === 1 ? "" : "s"} read from the public catalogue.`
          : source.status === "snapshot"
            ? "Included in the bundled starter snapshot. Retry the live sync to refresh it."
            : source.message ?? "This source did not respond during the latest sync."}
      </p>
      <div className="source-card-foot">
        <span>{source.status === "snapshot" ? "Snapshot date" : "Last checked"} {formatSyncTime(source.fetchedAt)}</span>
        <a href={source.url} target="_blank" rel="noreferrer">
          Visit source <Icon name="arrow-right" size={13} />
        </a>
      </div>
    </article>
  );
}

export function SourceNotice() {
  return (
    <aside className="source-notice">
      <Icon name="shield" size={18} />
      <div>
        <strong>Independent learning, clearly sourced</strong>
        <p>
          OpenStart reads public course metadata and links back to the university. It does not bypass logins,
          paywalls or enrolment. Availability, price and prerequisites can change, so confirm them at the source.
          University names describe the source and do not imply endorsement or accreditation.
        </p>
      </div>
    </aside>
  );
}

export function BackToDiscover() {
  return (
    <Link className="back-link" to="/discover">
      <Icon name="arrow-left" size={15} /> All courses
    </Link>
  );
}