import type { CatalogStatus } from "../../features/catalog/useLiveCatalog";
import type { OpenCourse } from "../../lib/open-course";

export function ProviderBadge({ course }: { course: Pick<OpenCourse, "providerId" | "providerShort"> }) {
  return (
    <span className={`provider-badge provider-${course.providerId}`}>
      <span className="provider-monogram" aria-hidden="true">{course.providerShort.slice(0, 1)}</span>
      {course.providerShort}
    </span>
  );
}

export function ReadinessBadge({ course }: { course: Pick<OpenCourse, "readiness" | "readinessLabel"> }) {
  return <span className={`readiness-badge readiness-${course.readiness}`}>{course.readinessLabel}</span>;
}

export function SyncPill({ status, refreshing = false }: { status: CatalogStatus; refreshing?: boolean }) {
  const label = refreshing
    ? "Contacting universities…"
    : status === "live"
      ? "Live university data"
      : status === "snapshot"
        ? "Starter snapshot"
        : status === "stale"
          ? "Saved university data"
          : status === "loading"
            ? "Syncing catalogues…"
            : "Live sources unavailable";
  return (
    <span className={`sync-pill sync-${refreshing ? "loading" : status}`} role="status">
      <span className="status-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

export function formatSyncTime(value?: string): string {
  if (!value) return "Not synced yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() <= 0) return "Not synced yet";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}