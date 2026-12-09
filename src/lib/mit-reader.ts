export interface MitReaderCourse {
  title: string;
  url: string;
  subject: string;
  description: string;
}

export interface MitPageIndexEntry {
  title: string;
  url: string;
  kind: "chapter" | "page" | "pdf" | "resource";
  depth: number;
}

export interface MitCourseIndex {
  title: string;
  url: string;
  pages: MitPageIndexEntry[];
  fetchedAt: string;
}

export interface MitReadingSection {
  id: string;
  title: string;
  paragraphs: string[];
}

export interface MitReadingPage {
  title: string;
  courseTitle: string;
  courseUrl: string;
  pageUrl: string;
  sections: MitReadingSection[];
  text: string;
  wordCount: number;
  fetchedAt: string;
  kind: "html" | "pdf";
  licenseUrl: string;
}

export interface MitRagChunk {
  id: string;
  sourceTitle: string;
  sectionTitle: string;
  sourceUrl: string;
  courseTitle: string;
  text: string;
}

export interface MitRagPayload {
  course: { title: string; url: string };
  pages: Array<{ title: string; url: string; text: string; wordCount: number }>;
  chunks: MitRagChunk[];
  fetchedAt: string;
  cached: boolean;
}

export interface MitRetrievalResult {
  course: { title: string; url: string };
  query: string;
  results: Array<{ score: number; chunk: MitRagChunk & { provider?: "mit" } }>;
  fetchedAt: string;
  cached: boolean;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { accept: "application/json" } });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? `MIT request failed (${response.status})`);
  return body as T;
}

export function mitApiUrl(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined) search.set(key, String(value));
  });
  return `/api/mit-rag?${search}`;
}

export function fetchMitCourseIndex(courseUrl: string): Promise<MitCourseIndex> {
  return getJson(mitApiUrl({ mode: "index", course: courseUrl }));
}

export function fetchMitReading(
  courseUrl: string,
  pageUrl: string,
  metadata?: { courseTitle?: string; pageTitle?: string }
): Promise<MitReadingPage> {
  return getJson(mitApiUrl({
    mode: "read",
    course: courseUrl,
    page: pageUrl,
    courseTitle: metadata?.courseTitle,
    pageTitle: metadata?.pageTitle,
  }));
}

export function fetchMitCourses(): Promise<{ courses: MitReaderCourse[] }> {
  return getJson(mitApiUrl({ mode: "courses" }));
}

export function fetchMitRag(courseUrl: string, limit = 6): Promise<MitRagPayload> {
  return getJson(mitApiUrl({ course: courseUrl, limit }));
}
export function retrieveMitReading(courseUrl: string, query: string, k = 4): Promise<MitRetrievalResult> {
  return getJson(mitApiUrl({ mode: "retrieve", course: courseUrl, q: query, k }));
}
