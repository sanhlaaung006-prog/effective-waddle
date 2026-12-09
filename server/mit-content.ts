import * as cheerio from "cheerio";
import { extractText, getDocumentProxy } from "unpdf";
import { chunkText, retrieve } from "../src/lib/rag";
import { MIT_READER_COURSES, type MitReaderCourse } from "../src/lib/mit-reader-courses";
import { absoluteUrl, fetchText } from "./http";

export { MIT_READER_COURSES } from "../src/lib/mit-reader-courses";
export type { MitReaderCourse } from "../src/lib/mit-reader-courses";

const MIT_HOST = "ocw.mit.edu";
const MAX_RAG_PAGES = 12;
const MAX_INDEX_PAGES = 140;
const MAX_INDEX_FETCHES = 34;

export type MitPageIndexKind = "chapter" | "page" | "pdf" | "resource";

export interface MitPageIndexEntry {
  title: string;
  url: string;
  kind: MitPageIndexKind;
  /** Path depth below the course homepage. */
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

export function validateMitUrl(value: string, allowPdf = false): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Enter a valid MIT OpenCourseWare URL.");
  }
  if (
    url.protocol !== "https:"
    || url.hostname !== MIT_HOST
    || url.username
    || url.password
    || (url.port && url.port !== "443")
  ) {
    throw new Error("Only public https://ocw.mit.edu pages can be read.");
  }
  if (!url.pathname.startsWith("/courses/")) {
    throw new Error("Choose a page inside an MIT OpenCourseWare course.");
  }
  if (!allowPdf && /\.(pdf|zip|mp4|mp3|mov)$/i.test(url.pathname)) {
    throw new Error("Choose the HTML reading page rather than a downloadable file.");
  }
  return url;
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 72) || "section";
}

function cleanLine(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\u00a0/g, " ").trim();
}

function pathDepth(courseUrl: string, pageUrl: string): number {
  const coursePath = new URL(courseUrl).pathname.replace(/\/$/, "");
  const pagePath = new URL(pageUrl).pathname.replace(/\/$/, "");
  const remainder = pagePath.startsWith(coursePath) ? pagePath.slice(coursePath.length) : pagePath;
  return remainder.split("/").filter(Boolean).length;
}

function pageKind(url: URL, title: string, depth: number): MitPageIndexKind {
  if (url.pathname.toLowerCase().endsWith(".pdf")) return "pdf";
  if (url.pathname.includes("/resources/")) return "resource";
  if (depth <= 2 || /\b(part [a-z0-9]|unit|chapter|module|week|exam)\b/i.test(title)) return "chapter";
  return "page";
}

function usefulLinkText(value: string): string {
  return cleanLine(value)
    .replace(/^(arrow_forward|arrow_back|chevron_right|chevron_left|file_download|video_library|description|notes)\s+/i, "")
    .trim();
}

function linkEntries(
  $: cheerio.CheerioAPI,
  courseUrl: string,
  baseUrl: string,
  selector: string
): MitPageIndexEntry[] {
  const pages: MitPageIndexEntry[] = [];
  const seen = new Set<string>();
  const coursePath = new URL(courseUrl).pathname.replace(/\/$/, "") + "/";

  $(selector).each((_, anchor) => {
    const href = $(anchor).attr("href");
    const url = absoluteUrl(href, baseUrl);
    if (!url) return;
    let parsed: URL;
    try {
      parsed = validateMitUrl(url, true);
    } catch {
      return;
    }
    if (!parsed.pathname.startsWith(coursePath)) return;
    if (/\/(download|static_shared)\b/i.test(parsed.pathname)) return;

    const text = usefulLinkText($(anchor).text());
    const isPdf = parsed.pathname.toLowerCase().endsWith(".pdf");
    const isPage = parsed.pathname.includes("/pages/");
    const isResource = parsed.pathname.includes("/resources/");
    if (!isPdf && !isPage && !isResource) return;
    if (!isPdf && /^(download|view all|show more|hide|previous|next|back to)\b/i.test(text)) return;
    if (!text || text.length < 3 || seen.has(parsed.toString())) return;
    if (isResource && /^(watch|play|video gallery)\b/i.test(text)) return;
    seen.add(parsed.toString());
    const depth = pathDepth(courseUrl, parsed.toString());
    pages.push({
      title: text.slice(0, 190),
      url: parsed.toString(),
      kind: pageKind(parsed, text, depth),
      depth,
    });
  });
  return pages;
}

export function parseMitPageIndex(
  html: string,
  courseUrl: string,
  now = new Date().toISOString(),
  baseUrl = courseUrl
): MitCourseIndex {
  const safeCourse = validateMitUrl(courseUrl).toString();
  const $ = cheerio.load(html);
  const title = cleanLine($("h1").first().text())
    || cleanLine($("title").first().text().split("|")[0])
    || "MIT OpenCourseWare course";

  // OCW's desktop course menu is the cleanest table of contents. Fall back to
  // the content column for courses that do not render a desktop menu.
  let pages = linkEntries($, safeCourse, baseUrl, ".course-nav-desktop a[href], #course-content-section a[href]");
  if (pages.length < 2) pages = linkEntries($, safeCourse, baseUrl, "a[href]");

  const deduped: MitPageIndexEntry[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    if (seen.has(page.url)) continue;
    seen.add(page.url);
    deduped.push(page);
    if (deduped.length >= MAX_INDEX_PAGES) break;
  }

  return { title, url: safeCourse, pages: deduped, fetchedAt: now };
}

const DROP_SELECTORS = [
  "script", "style", "noscript", "svg", "form", "nav", "header", "footer",
  "button", "input", "select", "textarea", "iframe", "video", "audio",
  ".course-info", ".course-banner", ".course-nav", ".course-nav-desktop",
  ".desktop-course-info", ".mobile-nav-div", ".breadcrumb", ".download",
  ".pagination", ".course-header", ".bottom-download-button", ".course-licensing",
  ".video-js", ".video-player", ".vjs-control-bar", ".vjs-modal-dialog",
  ".video-gallery-item", ".video-gallery-page", ".resource-file", ".download-file",
  ".file-download", ".external-link-modal", ".modal", ".embed-responsive",
  ".course-content-parent-title", ".resource-page-title", ".sr-only",
  ".visually-hidden", "[aria-hidden='true']",
].join(",");

const NOISE_BLOCK = /^(video player|play video|skip backward|skip forward|mute|current time|duration|loaded:|stream type|seek to live|playback speed|captions|descriptions|audio track|this is a modal window|beginning of dialog|text color opacity|font size|font family|reset done|close modal dialog|end of dialog window|your browser does not support|download video|download transcript|view video page|clip \d+:|lecture \d+ video|problem \(pdf\)|solution \(pdf\)|english$|back$|next$|previous$|stay here$|continue$)/i;

function contentRoot($: cheerio.CheerioAPI): cheerio.Cheerio<any> {
  const selectors = [
    ".course-content-body",
    "#course-content-section",
    "main",
    "#course-content",
    "#main-content",
    ".course-content",
    "article",
    "[role='main']",
  ];
  for (const selector of selectors) {
    const found = $(selector).first();
    if (found.length && cleanLine(found.text()).length > 80) return found;
  }
  return $("body").first();
}

function documentTitle($: cheerio.CheerioAPI): string {
  const ocwTitle = cleanLine($(".resource-page-title").first().text());
  if (ocwTitle) return ocwTitle;
  const metaTitle = cleanLine($("title").first().text().split("|")[0]);
  const h1 = cleanLine($("h1").first().text());
  if (metaTitle && (!h1 || metaTitle.length > h1.length / 2)) return metaTitle;
  return h1 || metaTitle || "MIT reading";
}

export function parseMitReadingHtml(
  html: string,
  pageUrl: string,
  course: { title: string; url: string },
  now = new Date().toISOString()
): MitReadingPage {
  const safePage = validateMitUrl(pageUrl).toString();
  const $ = cheerio.load(html);
  const title = documentTitle($);
  const root = contentRoot($);
  root.find(DROP_SELECTORS).remove();

  // Some OCW equations are images. Preserve useful alternative text instead
  // of silently dropping the only textual representation of the formula.
  root.find("img[alt]").each((_, image) => {
    const alt = cleanLine($(image).attr("alt") ?? "");
    if (alt.length > 3 && /[=+\-*/^()]|\b(equation|formula|function|graph|derivative|integral)\b/i.test(alt)) {
      if ($(image).parent().is("p, li, blockquote")) {
        $(image).replaceWith($("<span>").text(` ${alt} `));
      } else {
        $(image).replaceWith($("<p>").text(alt));
      }
    }
  });
  root.find("br").replaceWith("\n");

  const sections: MitReadingSection[] = [];
  let current: MitReadingSection = { id: "overview", title: "Overview", paragraphs: [] };
  sections.push(current);
  const seenBlocks = new Set<string>();

  root.find("h2, h3, h4, p, li, blockquote, pre, tr").each((_, element) => {
    const node = $(element);
    const tag = element.tagName?.toLowerCase();
    if (node.parents("li, blockquote, pre").length && !node.is("li, blockquote, pre")) return;
    if (node.is("p") && node.parents("li, blockquote").length) return;
    if (tag === "tr" && node.parents("tr").length) return;

    let text = cleanLine(node.text().replace(/\n+/g, " "));
    if (tag === "tr") {
      const cells = node.find("th, td").map((__, cell) => cleanLine($(cell).text())).get().filter(Boolean);
      text = cells.join(" | ");
    }
    const isHeading = tag === "h2" || tag === "h3" || tag === "h4";
    if (isHeading && text.length < 3) return;
    if (!isHeading && (text.length < 28 || seenBlocks.has(text))) return;
    if (NOISE_BLOCK.test(text) || /^(previous|next|back to|download course|view all|show more|hide)\b/i.test(text)) return;

    // Lists made only of video/resource links are navigation, not reading.
    if (tag === "li" && node.find("a").length) {
      const linkText = cleanLine(node.find("a").text());
      const href = node.find("a").first().attr("href") ?? "";
      if (linkText === text && /(\/resources\/|youtube|youtu\.be|archive\.org|\.pdf$)/i.test(href)) return;
    }
    if (!isHeading) seenBlocks.add(text);

    if (isHeading) {
      if (current.paragraphs.length) {
        current = { id: slug(text), title: text.slice(0, 170), paragraphs: [] };
        sections.push(current);
      } else {
        current = { id: slug(text), title: text.slice(0, 170), paragraphs: [] };
        sections[sections.length - 1] = current;
      }
      return;
    }
    const prefix = tag === "li" ? "• " : tag === "pre" ? "Code: " : "";
    current.paragraphs.push(`${prefix}${text}`);
  });

  const useful = sections.filter((section) => section.paragraphs.length);
  const finalSections = useful.length ? useful : [{
    id: "content",
    title,
    paragraphs: [cleanLine(root.text())].filter((text) => text.length > 80),
  }];
  const text = finalSections
    .flatMap((section) => [section.title, ...section.paragraphs])
    .join("\n\n")
    .trim();
  const words = text.split(/\s+/).filter(Boolean).length;

  return {
    title,
    courseTitle: course.title,
    courseUrl: course.url,
    pageUrl: safePage,
    sections: finalSections,
    text,
    wordCount: words,
    fetchedAt: now,
    kind: "html",
    licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  };
}

export function parseMitPdfText(
  text: string,
  pageUrl: string,
  course: { title: string; url: string },
  now = new Date().toISOString()
): MitReadingPage {
  const safePage = validateMitUrl(pageUrl, true).toString();
  const clean = text.replace(/\r/g, "").replace(/\f/g, "\n\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const fileName = decodeURIComponent(safePage.split("/").pop() ?? "MIT reading").replace(/\.pdf$/i, "");
  const title = fileName.replace(/[_-]+/g, " ").replace(/\bMIT\d+[A-Z0-9]*\b/gi, "").replace(/\s+/g, " ").trim() || "MIT reading";
  const paragraphs = clean.split(/\n\n+/).map(cleanLine).filter((paragraph) => paragraph.length > 20);
  const sections: MitReadingSection[] = [];
  for (let index = 0; index < paragraphs.length; index += 8) {
    sections.push({
      id: `part-${index / 8 + 1}`,
      title: `Part ${index / 8 + 1}`,
      paragraphs: paragraphs.slice(index, index + 8),
    });
  }
  const usefulSections = sections.length ? sections : [{ id: "content", title, paragraphs: [clean].filter(Boolean) }];
  return {
    title,
    courseTitle: course.title,
    courseUrl: course.url,
    pageUrl: safePage,
    sections: usefulSections,
    text: usefulSections.flatMap((section) => [section.title, ...section.paragraphs]).join("\n\n"),
    wordCount: clean.split(/\s+/).filter(Boolean).length,
    fetchedAt: now,
    kind: "pdf",
    licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
  };
}

async function mapLimit<T, R>(items: T[], limit: number, run: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      try {
        results[index] = { status: "fulfilled", value: await run(items[index]) };
      } catch (reason) {
        results[index] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function mergeIndexEntries(target: MitPageIndexEntry[], incoming: MitPageIndexEntry[], seen: Set<string>): MitPageIndexEntry[] {
  const added: MitPageIndexEntry[] = [];
  for (const entry of incoming) {
    if (seen.has(entry.url) || target.length >= MAX_INDEX_PAGES) continue;
    seen.add(entry.url);
    target.push(entry);
    added.push(entry);
  }
  return added;
}

/**
 * Fetch the course menu, then follow section pages far enough to expose the
 * actual session/lecture pages. OCW only puts units and parts in the top menu.
 */
const indexCache = new Map<string, { expiresAt: number; payload: MitCourseIndex }>();

export async function fetchMitCourseIndex(courseUrl: string): Promise<MitCourseIndex> {
  const url = validateMitUrl(courseUrl).toString();
  const cached = indexCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.payload;

  const root = parseMitPageIndex(await fetchText(url, 18_000, MIT_HOST), url);
  const pages = [...root.pages];
  const seen = new Set(pages.map((page) => page.url));
  let frontier = pages.filter((page) => page.kind === "chapter" || page.kind === "page");
  let fetched = 0;

  for (let round = 0; round < 2 && frontier.length && fetched < MAX_INDEX_FETCHES; round += 1) {
    const remaining = MAX_INDEX_FETCHES - fetched;
    const batch = frontier.slice(0, Math.min(18, remaining));
    fetched += batch.length;
    const discovered = await mapLimit(batch, 6, async (entry) => {
      const html = await fetchText(entry.url, 14_000, MIT_HOST);
      return parseMitPageIndex(html, url, root.fetchedAt, entry.url).pages;
    });
    const next: MitPageIndexEntry[] = [];
    for (const result of discovered) {
      if (result.status !== "fulfilled") continue;
      const added = mergeIndexEntries(pages, result.value, seen);
      next.push(...added.filter((entry) => entry.kind === "chapter" || entry.kind === "page"));
    }
    frontier = next;
  }

  const payload = { ...root, pages };
  if (indexCache.size > 20) indexCache.clear();
  indexCache.set(url, { expiresAt: Date.now() + 12 * 60 * 60 * 1000, payload });
  return payload;
}

export async function fetchMitReading(
  course: { title: string; url: string },
  pageUrl: string
): Promise<MitReadingPage> {
  const url = validateMitUrl(pageUrl, true);
  if (url.pathname.toLowerCase().endsWith(".pdf")) {
    const response = await fetch(url, {
      headers: { "user-agent": "OpenStartReader/1.0 (educational MIT OpenCourseWare reader)" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) throw new Error(`MIT returned HTTP ${response.status} for this PDF.`);
    const finalUrl = new URL(response.url || url);
    if (finalUrl.protocol !== "https:" || finalUrl.hostname !== MIT_HOST) {
      throw new Error("The MIT PDF redirected outside ocw.mit.edu.");
    }
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > 12_000_000) throw new Error("This MIT PDF is too large for the in-app reader.");
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength > 12_000_000) throw new Error("This MIT PDF is too large for the in-app reader.");
    const pdf = await getDocumentProxy(data);
    const { text } = await extractText(pdf, { mergePages: true });
    const parsed = parseMitPdfText(Array.isArray(text) ? text.join("\n\n") : text, url.toString(), course);
    if (parsed.wordCount < 20) throw new Error("This MIT PDF has no readable text layer. Open the original PDF instead.");
    return parsed;
  }
  const parsed = parseMitReadingHtml(await fetchText(url.toString(), 18_000, MIT_HOST), url.toString(), course);
  if (parsed.wordCount < 20) {
    throw new Error("This MIT page has no readable text layer. Open the original page or try a lecture-notes page.");
  }
  return parsed;
}

export function chunksForMitReading(page: MitReadingPage): MitRagChunk[] {
  const seen = new Set<string>();
  return page.sections.flatMap((section, sectionIndex) => {
    const body = section.paragraphs.join("\n");
    return chunkText(`${page.title} — ${section.title}\n${body}`, 1000, 160).flatMap((text, chunkIndex) => {
      const id = `${slug(page.pageUrl)}-${sectionIndex}-${chunkIndex}`;
      if (seen.has(id)) return [];
      seen.add(id);
      return [{
        id,
        sourceTitle: `${page.courseTitle} · ${page.title} · ${section.title}`,
        sectionTitle: section.title,
        sourceUrl: page.pageUrl,
        courseTitle: page.courseTitle,
        text,
      }];
    });
  });
}

const ragCache = new Map<string, { expiresAt: number; payload: MitRagPayload }>();

function candidateScore(page: MitPageIndexEntry): number {
  let score = page.depth * 2;
  if (page.kind === "page") score += 8;
  if (page.kind === "chapter") score += 3;
  if (page.kind === "resource") score -= 6;
  if (/\b(session|lecture|chapter|lesson)\b/i.test(page.title)) score += 8;
  if (/\b(syllabus|exam|problem set|assignment|download|video gallery)\b/i.test(page.title)) score -= 14;
  return score;
}

export async function buildMitRag(courseUrl: string, limit = 6): Promise<MitRagPayload> {
  const url = validateMitUrl(courseUrl).toString();
  const pageLimit = Math.min(Math.max(Math.round(limit), 1), MAX_RAG_PAGES);
  const key = `${url}|${pageLimit}`;
  const cached = ragCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.payload, cached: true };

  const index = await fetchMitCourseIndex(url);
  const candidates = [...index.pages]
    .sort((a, b) => candidateScore(b) - candidateScore(a))
    .slice(0, Math.min(Math.max(pageLimit * 2, 8), 20));
  const settled = await mapLimit(candidates, 5, (page) =>
    fetchMitReading({ title: index.title, url: index.url }, page.url)
  );
  const pages: MitReadingPage[] = [];
  let pdfPages = 0;
  for (const result of settled) {
    if (result.status !== "fulfilled" || result.value.wordCount < 80) continue;
    if (result.value.kind === "pdf") {
      // PDFs often contain the real lecture notes. Include them, but cap the
      // expensive extraction so one course sync stays inside the function budget.
      if (pdfPages >= 2) continue;
      pdfPages += 1;
    }
    pages.push(result.value);
    if (pages.length >= pageLimit) break;
  }
  if (!pages.length) throw new Error("MIT returned no readable text for this course. Try a course page with lecture notes or transcripts.");
  const chunks = pages.flatMap(chunksForMitReading);
  const payload: MitRagPayload = {
    course: { title: index.title, url: index.url },
    pages: pages.map((page) => ({
      title: page.title,
      url: page.pageUrl,
      text: page.text,
      wordCount: page.wordCount,
    })),
    chunks,
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
  if (ragCache.size > 12) ragCache.clear();
  ragCache.set(key, { expiresAt: Date.now() + 12 * 60 * 60 * 1000, payload });
  return payload;
}

export async function retrieveMitRag(courseUrl: string, query: string, k = 4) {
  if (!query.trim()) throw new Error("Enter a question to search the MIT reading.");
  const payload = await buildMitRag(courseUrl);
  const results = retrieve(query, payload.chunks.map((chunk) => ({
    id: chunk.id,
    sourceTitle: chunk.sourceTitle,
    text: chunk.text,
    sourceUrl: chunk.sourceUrl,
    provider: "mit" as const,
  })), Math.min(Math.max(k, 1), 8));
  return {
    course: payload.course,
    query: query.trim(),
    results: results.map(({ chunk, score }) => ({ score, chunk })),
    fetchedAt: payload.fetchedAt,
    cached: payload.cached,
  };
}

export function clearMitRagCache(): void {
  ragCache.clear();
  indexCache.clear();
}