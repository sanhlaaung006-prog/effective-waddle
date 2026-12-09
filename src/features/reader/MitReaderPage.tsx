import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { PageHeader } from "../../components/ui/PageHeader";
import { useToast } from "../../state/ToastContext";
import { useStudyData } from "../../state/StudyDataContext";
import {
  fetchMitCourseIndex,
  fetchMitCourses,
  fetchMitRag,
  fetchMitReading,
  type MitCourseIndex,
  type MitPageIndexEntry,
  type MitReaderCourse,
  type MitReadingPage,
} from "../../lib/mit-reader";

const DEFAULT_COURSE = "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/";
const FONT_SIZES = [18, 20, 22, 24] as const;

function firstReadingPage(pages: MitPageIndexEntry[]): MitPageIndexEntry | undefined {
  const readable = pages.filter((page) => page.kind !== "pdf");
  return readable.find((page) => page.depth >= 3 && /\b(session|lecture|lesson|chapter)\b/i.test(page.title))
    ?? readable.find((page) => page.depth >= 3)
    ?? readable.find((page) => !/\b(syllabus|exam|download|video gallery)\b/i.test(page.title))
    ?? readable[0]
    ?? pages[0];
}

function kindLabel(kind: MitPageIndexEntry["kind"]): string {
  if (kind === "pdf") return "PDF text";
  if (kind === "resource") return "Notes / transcript";
  if (kind === "chapter") return "Chapter";
  return "Reading";
}

export function MitReaderPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useToast();
  const { addDocument, addDocuments, docs } = useStudyData();
  const articleRef = useRef<HTMLElement>(null);
  const [courses, setCourses] = useState<MitReaderCourse[]>([]);
  const [courseUrl, setCourseUrl] = useState(searchParams.get("course") ?? DEFAULT_COURSE);
  const [customUrl, setCustomUrl] = useState("");
  const [index, setIndex] = useState<MitCourseIndex | null>(null);
  const [page, setPage] = useState<MitReadingPage | null>(null);
  const [selectedPage, setSelectedPage] = useState(searchParams.get("page") ?? "");
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [indexingCourse, setIndexingCourse] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState("");
  const [fontSize, setFontSize] = useState(20);
  const [focusMode, setFocusMode] = useState(false);
  const [selection, setSelection] = useState("");
  const [filter, setFilter] = useState("");

  useEffect(() => {
    fetchMitCourses()
      .then((result) => setCourses(result.courses))
      .catch(() => setCourses([]));
  }, []);

  // Keep back/forward and links into a different MIT course in sync even when
  // the reader stays mounted. Route animations key off the pathname, not query
  // strings, so changing ?course= must not leave the old book on screen.
  const queryCourse = searchParams.get("course");
  const queryPage = searchParams.get("page");
  useEffect(() => {
    const nextCourse = queryCourse || DEFAULT_COURSE;
    if (nextCourse !== courseUrl) setCourseUrl(nextCourse);
  }, [queryCourse]);

  useEffect(() => {
    if (!queryPage || queryPage === selectedPage || !index) return;
    if (index.pages.some((item) => item.url === queryPage)) setSelectedPage(queryPage);
  }, [queryPage, index]);

  useEffect(() => {
    let active = true;
    setLoadingIndex(true);
    setError("");
    setPage(null);
    setSelectedPage("");
    fetchMitCourseIndex(courseUrl)
      .then((next) => {
        if (!active) return;
        setIndex(next);
        const requested = searchParams.get("page");
        const requestedPage = requested && next.pages.some((item) => item.url === requested)
          ? requested
          : undefined;
        setSelectedPage(requestedPage ?? firstReadingPage(next.pages)?.url ?? "");
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not read this MIT course.");
      })
      .finally(() => {
        if (active) setLoadingIndex(false);
      });
    return () => { active = false; };
  }, [courseUrl, retryCount]);

  useEffect(() => {
    if (!selectedPage || !index) return;
    let active = true;
    setLoadingPage(true);
    setError("");
    setSelection("");
    const listed = index.pages.find((item) => item.url === selectedPage);
    fetchMitReading(index.url, selectedPage, {
      courseTitle: index.title,
      pageTitle: listed?.title,
    })
      .then((next) => {
        if (!active) return;
        setPage(next);
        setSearchParams((current) => {
          const params = new URLSearchParams(current);
          params.set("course", index.url);
          params.set("page", selectedPage);
          return params;
        }, { replace: true });
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not read this MIT page.");
      })
      .finally(() => {
        if (active) setLoadingPage(false);
      });
    return () => { active = false; };
  }, [index, selectedPage, retryCount, setSearchParams]);

  useEffect(() => {
    if (!page) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    articleRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }, [page?.pageUrl]);

  useEffect(() => {
    function captureSelection() {
      const text = window.getSelection()?.toString().replace(/\s+/g, " ").trim() ?? "";
      if (text.length >= 12 && articleRef.current?.contains(window.getSelection()?.anchorNode ?? null)) {
        setSelection(text.slice(0, 1800));
      }
    }
    document.addEventListener("mouseup", captureSelection);
    document.addEventListener("keyup", captureSelection);
    document.addEventListener("selectionchange", captureSelection);
    return () => {
      document.removeEventListener("mouseup", captureSelection);
      document.removeEventListener("keyup", captureSelection);
      document.removeEventListener("selectionchange", captureSelection);
    };
  }, []);

  const visiblePages = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return (index?.pages ?? []).filter((item) => !query || item.title.toLowerCase().includes(query));
  }, [filter, index?.pages]);

  const courseOptions = useMemo(() => {
    const options = courses.length ? [...courses] : [{
      title: index?.title ?? "MIT OpenCourseWare course",
      url: courseUrl,
      subject: "MIT",
      description: "",
    }];
    if (!options.some((course) => course.url === courseUrl)) {
      options.unshift({
        title: index?.title ?? "MIT course from a direct link",
        url: courseUrl,
        subject: "MIT",
        description: "Opened from a direct MIT OpenCourseWare link.",
      });
    }
    return options;
  }, [courseUrl, courses, index?.title]);

  const readingMinutes = Math.max(1, Math.ceil((page?.wordCount ?? 0) / 210));
  const savedMitPages = docs.filter((doc) => doc.provider === "mit").length;
  const readablePages = (index?.pages ?? []).filter((item) => item.kind !== "pdf");
  const readablePosition = readablePages.findIndex((item) => item.url === selectedPage);
  const previousPage = readablePosition > 0 ? readablePages[readablePosition - 1] : undefined;
  const nextPage = readablePosition >= 0 ? readablePages[readablePosition + 1] : undefined;

  function openCustomCourse(event: React.FormEvent) {
    event.preventDefault();
    const raw = customUrl.trim();
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || url.hostname !== "ocw.mit.edu" || !url.pathname.startsWith("/courses/")) {
        throw new Error("Use a public MIT OpenCourseWare course link.");
      }
      setCustomUrl("");
      setCourseUrl(url.toString());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Enter a valid MIT OpenCourseWare course URL.");
    }
  }

  function saveCurrentPage() {
    if (!page) return null;
    return addDocument(
      `${page.courseTitle} — ${page.title}`,
      `${page.title}\n\n${page.text}`,
      { sourceUrl: page.pageUrl, provider: "mit", quiet: true }
    );
  }

  function askCaveman(text?: string) {
    if (!page) return;
    saveCurrentPage();
    const focus = text?.trim() || selection;
    navigate("/tutor", {
      state: {
        prompt: focus
          ? `Use the MIT reading “${page.title}” in my library. Explain this passage in simple, natural language, with one everyday example. Cite the source URL:\n\n“${focus}”`
          : `Use the MIT reading “${page.title}” in my library. Explain the main ideas in simple, natural language, one step at a time. Cite the source URL.`,
      },
    });
    notify("MIT reading added to Caveman's retrieval library.", "success");
  }

  async function indexCourseForTutor() {
    if (indexingCourse) return;
    setIndexingCourse(true);
    setError("");
    try {
      const payload = await fetchMitRag(courseUrl, 6);
      const documents = addDocuments(payload.pages.map((item) => ({
        title: `${payload.course.title} — ${item.title}`,
        text: `${item.title}\n\n${item.text}`,
        sourceUrl: item.url,
        provider: "mit" as const,
      })));
      notify(
        `${documents.length} MIT readings are now in Caveman's retrieval library. Ask a question and check the source links.`,
        "success"
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not index this MIT course.");
    } finally {
      setIndexingCourse(false);
    }
  }

  const readerControls = (
    <div className="reader-controls" aria-label="Reading controls">
      <button
        type="button"
        className="icon-button"
        onClick={() => setFontSize((size) => FONT_SIZES[Math.max(0, FONT_SIZES.indexOf(size as typeof FONT_SIZES[number]) - 1)])}
        aria-label="Smaller text"
      >A−</button>
      <span>{fontSize}px</span>
      <button
        type="button"
        className="icon-button"
        onClick={() => setFontSize((size) => FONT_SIZES[Math.min(FONT_SIZES.length - 1, FONT_SIZES.indexOf(size as typeof FONT_SIZES[number]) + 1)])}
        aria-label="Larger text"
      >A+</button>
      <button
        type="button"
        className={`btn btn-small ${focusMode ? "btn-primary" : "btn-secondary"}`}
        onClick={() => setFocusMode((value) => !value)}
        aria-pressed={focusMode}
      >
        {focusMode ? "Exit focus" : "Focus mode"}
      </button>
    </div>
  );

  return (
    <section className={`page mit-reader-page ${focusMode ? "reader-focus" : ""}`}>
      {!focusMode && (
        <PageHeader
          eyebrow="MIT OPENCOURSEWARE · LONG-FORM READER"
          title="Read the real thing."
          description="Read MIT's published course pages and notes as a book. Highlight any passage and let Caveman explain it in plain language, with the MIT source attached."
          action={readerControls}
        />
      )}

      <div className="reader-layout">
        {!focusMode && (
          <aside className="reader-sidebar" aria-label="MIT course contents">
            <label className="reader-course-picker">
              <span>MIT course</span>
              <select value={courseUrl} onChange={(event) => setCourseUrl(event.target.value)}>
                {courseOptions.map((course) => (
                  <option key={course.url} value={course.url}>{course.title}</option>
                ))}
              </select>
            </label>

            <form className="reader-custom-course" onSubmit={openCustomCourse}>
              <label htmlFor="mit-course-url">Open any MIT OCW course</label>
              <div>
                <input
                  id="mit-course-url"
                  type="url"
                  value={customUrl}
                  onChange={(event) => setCustomUrl(event.target.value)}
                  placeholder="https://ocw.mit.edu/courses/…"
                  required
                />
                <button className="btn btn-small btn-secondary" type="submit">Open</button>
              </div>
            </form>

            <label className="reader-filter">
              <Icon name="search" size={15} />
              <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a chapter" aria-label="Find a MIT chapter" />
            </label>
            <div className="reader-index-meta">
              <span>{index?.pages.length ?? 0} resources</span>
              <span>{savedMitPages} in Caveman's library</span>
            </div>
            <button
              className="btn btn-secondary reader-index-course"
              type="button"
              onClick={() => void indexCourseForTutor()}
              disabled={indexingCourse || loadingIndex}
            >
              <Icon name="library" size={15} />
              {indexingCourse ? "Reading MIT text…" : "Index 6 readings for Caveman"}
            </button>
            <p className="reader-index-help">
              Builds an on-device RAG library from six text-rich MIT pages. Answers can link back to each source.
            </p>
            <div className="reader-index">
              {loadingIndex && <p className="reader-muted">Loading MIT contents…</p>}
              {!loadingIndex && visiblePages.map((item, indexPosition) => (
                <button
                  key={item.url}
                  type="button"
                  className={selectedPage === item.url ? "active" : ""}
                  aria-current={selectedPage === item.url ? "page" : undefined}
                  onClick={() => setSelectedPage(item.url)}
                  style={{ "--reader-depth": `${11 + Math.min(item.depth, 4) * 7}px` } as CSSProperties}
                >
                  <span>{String(indexPosition + 1).padStart(2, "0")}</span>
                  <strong>{item.title}</strong>
                  <small>{kindLabel(item.kind)}</small>
                </button>
              ))}
              {!loadingIndex && !visiblePages.length && <p className="reader-muted">No matching chapters.</p>}
            </div>
          </aside>
        )}

        <article className="reader-document" ref={articleRef} style={{ "--reader-font-size": `${fontSize}px` } as CSSProperties}>
          {focusMode && (
            <div className="reader-focus-bar">
              <strong>{page?.title ?? "MIT Reader"}</strong>
              {readerControls}
            </div>
          )}
          {error && (
            <div className="catalog-notice" role="alert">
              <Icon name="globe" size={17} />
              <span>{error}</span>
              <button className="btn btn-small btn-secondary" type="button" onClick={() => setRetryCount((count) => count + 1)}>
                Try again
              </button>
            </div>
          )}
          {loadingPage && <div className="reader-loading" role="status">Opening MIT text…</div>}
          {!loadingPage && page && (
            <>
              <header className="reader-document-head">
                <p className="eyebrow">{page.courseTitle} · {page.kind === "pdf" ? "MIT PDF" : "MIT COURSE TEXT"}</p>
                <h1>{page.title}</h1>
                <div className="reader-meta">
                  <span>{page.wordCount.toLocaleString()} words</span>
                  <span>{readingMinutes} min read</span>
                  <span>Fetched {new Date(page.fetchedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                  <span>Free to read</span>
                </div>
                <div className="reader-document-actions">
                  <button className="btn btn-primary" type="button" onClick={() => askCaveman()}>
                    <Icon name="tutor" size={16} /> Explain this page
                  </button>
                  <button className="btn btn-secondary" type="button" onClick={() => askCaveman(page.sections[0]?.paragraphs[0])}>
                    Ask about the opening
                  </button>
                  <a className="btn btn-secondary" href={page.pageUrl} target="_blank" rel="noreferrer">
                    Original MIT page <Icon name="arrow-up" size={15} />
                  </a>
                </div>
                {selection && (
                  <button className="selection-explain" type="button" onClick={() => askCaveman(selection)}>
                    <Icon name="tutor" size={15} /> Explain highlighted text: “{selection.slice(0, 110)}{selection.length > 110 ? "…" : ""}”
                  </button>
                )}
              </header>

              <div className="reader-body">
                {page.sections.map((section, sectionIndex) => (
                  <section key={`${section.id}-${sectionIndex}`} id={section.id} className="reader-section">
                    {section.title !== page.title && <h2>{section.title}</h2>}
                    {section.paragraphs.map((paragraph, paragraphIndex) => (
                      <p key={paragraphIndex} className={paragraph.startsWith("• ") ? "reader-bullet" : paragraph.startsWith("Code: ") ? "reader-code" : ""}>
                        {paragraph.replace(/^• |^Code: /, "")}
                      </p>
                    ))}
                  </section>
                ))}
              </div>

              <footer className="reader-footer">
                <p>
                  Source: <a href={page.pageUrl} target="_blank" rel="noreferrer">{page.pageUrl}</a>.
                  MIT OpenCourseWare content is provided by the Massachusetts Institute of Technology and is generally
                  licensed <a href={page.licenseUrl} target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>.
                  Check the original page for attribution details and any third-party exceptions.
                </p>
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => {
                    if (saveCurrentPage()) notify("Saved this MIT page for Caveman.", "success");
                  }}
                >
                  Add this reading to Caveman's library <Icon name="arrow-right" size={15} />
                </button>
              </footer>
              {(previousPage || nextPage) && (
                <nav className="reader-page-nav" aria-label="Adjacent MIT readings">
                  {previousPage ? (
                    <button type="button" onClick={() => setSelectedPage(previousPage.url)}>
                      <Icon name="arrow-left" size={15} />
                      <span><small>Previous</small>{previousPage.title}</span>
                    </button>
                  ) : <span />}
                  {nextPage && (
                    <button type="button" onClick={() => setSelectedPage(nextPage.url)}>
                      <span><small>Next</small>{nextPage.title}</span>
                      <Icon name="arrow-right" size={15} />
                    </button>
                  )}
                </nav>
              )}
            </>
          )}
          {!loadingPage && !page && !error && (
            <div className="empty-state">
              <Icon name="book" size={26} />
              <h2>Choose a chapter</h2>
              <p>Pick any MIT resource from the contents to start reading.</p>
            </div>
          )}
        </article>
      </div>
    </section>
  );
}