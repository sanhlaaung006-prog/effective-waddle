import { afterEach, describe, expect, it, vi } from "vitest";
import { chunksForMitReading, clearMitRagCache, parseMitPageIndex, parseMitPdfText, parseMitReadingHtml } from "./mit-content";
import handler from "../api/mit-rag";

const COURSE_URL = "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/";
const PAGE_URL = `${COURSE_URL}pages/1.-differentiation/part-a-definition-and-basic-rules/session-1-introduction-to-derivatives/`;

const COURSE_HTML = `
<html><body><main>
  <h1>Single Variable Calculus</h1>
  <p>This Scholar course includes lecture videos, notes and worked examples for the full calculus sequence.</p>
  <a href="/courses/18-01sc-single-variable-calculus-fall-2010/pages/1.-differentiation/">Part A: Definition and Basic Rules</a>
  <a href="/courses/18-01sc-single-variable-calculus-fall-2010/resources/lecture-1/">Lecture 1 notes</a>
  <a href="/courses/18-01sc-single-variable-calculus-fall-2010/abc_notes.pdf">Lecture 1 PDF</a>
  <a href="/courses/18-01sc-single-variable-calculus-fall-2010/download">Download Course</a>
</main></body></html>`;

const READING_HTML = `
<html><body><main>
  <nav><a href="/">Navigation that should not be read</a></nav>
  <h1>Session 1: Introduction to Derivatives</h1>
  <h2>Introduction</h2>
  <p>Given a value, such as the price of gas or your distance from Boston, how can we describe changes in that value? Differentiation answers this question.</p>
  <p>The derivative measures the instantaneous rate of change of a function. It is the slope of the tangent line at a point.</p>
  <h2>The Tangent Problem</h2>
  <p>A secant line passes through two points on a curve. As the second point moves closer to the first, the secant approaches a tangent line.</p>
  <ul><li>The slope of the tangent is the limit of the slopes of nearby secant lines.</li></ul>
  <h2>Worked Example</h2>
  <p>For the function f(x) = x squared, the derivative is 2x. At x = 3, the slope of the tangent line is 6.</p>
  <footer>MIT OpenCourseWare footer text that is not part of the lesson.</footer>
</main></body></html>`;


const OCW_STRUCTURED_HTML = `
<html><head><title>Session 1: Introduction to Derivatives | Single Variable Calculus | MIT OpenCourseWare</title></head>
<body>
  <div class="course-header"><h1>Single Variable Calculus</h1></div>
  <div class="course-nav-desktop"><a href="/courses/18-01sc-single-variable-calculus-fall-2010/pages/1.-differentiation/part-a-definition-and-basic-rules/">Part A</a></div>
  <main id="course-content-section">
    <header><div class="course-content-parent-title">Part A</div><h2 class="resource-page-title">Session 1: Introduction to Derivatives</h2></header>
    <article class="content"><div class="course-content-body">
      <h3>Overview</h3>
      <p>This session provides a brief overview of Unit 1 and describes the derivative as the slope of a tangent line.</p>
      <h3>Lecture Videos and Notes</h3>
      <ul><li><a href="/courses/18-01sc-single-variable-calculus-fall-2010/resources/clip-1/">Clip 1: Introduction to 18.01</a></li></ul>
      <div class="video-js"><p>Video Player is loading. Play Video Skip Backward Skip Forward.</p></div>
      <h3>Worked Example</h3>
      <p>A secant line approaches a tangent line as the second point moves closer to the first point.</p>
      <img alt="The derivative equals the limit of the difference quotient" />
    </div></article>
  </main>
</body></html>`;

afterEach(() => {
  clearMitRagCache();
  vi.unstubAllGlobals();
});

describe("MIT OpenCourseWare reader", () => {
  it("indexes course pages and PDFs without following downloads", () => {
    const index = parseMitPageIndex(COURSE_HTML, COURSE_URL);
    expect(index.title).toBe("Single Variable Calculus");
    expect(index.pages.map((page) => page.kind)).toEqual(["chapter", "resource", "pdf"]);
    expect(index.pages[0].url).toContain("/pages/");
    expect(index.pages.find((page) => page.kind === "pdf")?.url).toMatch(/\.pdf$/);
  });

  it("extracts long-form reading sections and removes navigation", () => {
    const page = parseMitReadingHtml(READING_HTML, PAGE_URL, { title: "Single Variable Calculus", url: COURSE_URL });
    expect(page.title).toBe("Session 1: Introduction to Derivatives");
    expect(page.sections.map((section) => section.title)).toEqual([
      "Introduction",
      "The Tangent Problem",
      "Worked Example",
    ]);
    expect(page.text).toContain("instantaneous rate of change");
    expect(page.text).not.toContain("Navigation that should not be read");
    expect(page.wordCount).toBeGreaterThan(70);
  });

  it("uses OCW's content column and preserves equation alternative text", () => {
    const page = parseMitReadingHtml(OCW_STRUCTURED_HTML, PAGE_URL, { title: "Single Variable Calculus", url: COURSE_URL });
    expect(page.title).toBe("Session 1: Introduction to Derivatives");
    expect(page.text).toContain("derivative as the slope of a tangent line");
    expect(page.text).toContain("The derivative equals the limit of the difference quotient");
    expect(page.text).not.toContain("Video Player is loading");
    expect(page.text).not.toContain("Clip 1: Introduction");
    expect(page.text).not.toContain("Part A");
  });

  it("turns MIT reading into source-attributed RAG chunks", () => {
    const page = parseMitReadingHtml(READING_HTML, PAGE_URL, { title: "Single Variable Calculus", url: COURSE_URL });
    const chunks = chunksForMitReading(page);
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0]).toMatchObject({
      courseTitle: "Single Variable Calculus",
      sectionTitle: "Introduction",
      sourceUrl: PAGE_URL,
    });
    expect(chunks[0].text).toContain("Derivatives");
  });

  it("keeps PDF text as readable parts with the MIT source URL", () => {
    const page = parseMitPdfText(
      "First page of a real lecture.\n\nSecond page continues the explanation of limits and tangent lines.",
      `${COURSE_URL}abc_MIT18_01SCF10_Lec1.pdf`,
      { title: "Single Variable Calculus", url: COURSE_URL }
    );
    expect(page.kind).toBe("pdf");
    expect(page.sections[0].paragraphs.join(" ")).toContain("Second page");
    expect(page.pageUrl).toContain(".pdf");
  });

  it("serves an index through the deployed API handler", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(COURSE_HTML, { status: 200 })));
    const response = await handler.fetch(new Request(`https://openstart.example/api/mit-rag?mode=index&course=${encodeURIComponent(COURSE_URL)}`));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.pages[0].url).toContain("ocw.mit.edu");
  });

  it("reads a chapter without refetching the whole course index", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL) => new Response(READING_HTML, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await handler.fetch(new Request(
      `https://openstart.example/api/mit-rag?mode=read&course=${encodeURIComponent(COURSE_URL)}&page=${encodeURIComponent(PAGE_URL)}&courseTitle=${encodeURIComponent("Single Variable Calculus")}`
    ));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.title).toBe("Session 1: Introduction to Derivatives");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(PAGE_URL);
  });

  it("serves source-grounded RAG chunks through the deployed API handler", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith(".pdf")) return new Response("PDF unavailable in this test", { status: 404 });
      return new Response(url.includes("/pages/") ? READING_HTML : COURSE_HTML, { status: 200 });
    }));
    const response = await handler.fetch(new Request(`https://openstart.example/api/mit-rag?course=${encodeURIComponent(COURSE_URL)}`));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.chunks.length).toBeGreaterThan(0);
    expect(payload.chunks[0].sourceUrl).toContain("ocw.mit.edu");
  });

  it("retrieves the most relevant MIT chunks for a question", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith(".pdf")) return new Response("PDF unavailable in this test", { status: 404 });
      return new Response(url.includes("/pages/") ? READING_HTML : COURSE_HTML, { status: 200 });
    }));
    const response = await handler.fetch(new Request(`https://openstart.example/api/mit-rag?mode=retrieve&course=${encodeURIComponent(COURSE_URL)}&q=${encodeURIComponent("What is a tangent line?")}`));
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload.results.length).toBeGreaterThan(0);
    expect(payload.results[0].chunk.text.toLowerCase()).toContain("tangent");
    expect(payload.results[0].chunk.sourceUrl).toContain("ocw.mit.edu");
  });
});
