import { describe, expect, it } from "vitest";
import { parseHarvardCatalog } from "./harvard";
import { parseMitResponse } from "./mit";
import { parseYaleCourseDetail, parseYaleCourses } from "./yale";
import { parseStanfordCatalog, parseStanfordDetail } from "./stanford";

const NOW = "2026-12-09T00:00:00.000Z";

describe("MIT Learn API adapter", () => {
  it("keeps official course metadata, source links and level signals", () => {
    const courses = parseMitResponse({
      results: [{
        id: 1,
        title: "Introduction to Computer Science and Programming in Python",
        description: "An introduction for students with little or no programming experience.",
        url: "https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/",
        topics: [{ name: "Computer Science" }],
        ocw_topics: ["Programming"],
        departments: [{ name: "Electrical Engineering and Computer Science" }],
        runs: [{
          semester: "Fall",
          year: 2016,
          level: [{ code: "U", name: "Undergraduate" }],
          instructors: [{ full_name: "Ana Bell" }],
        }],
        course: { course_numbers: [{ value: "6-0001" }] },
        published: true,
      }],
    }, "Computer Science", NOW);

    expect(courses).toHaveLength(1);
    expect(courses[0]).toMatchObject({
      provider: "MIT OpenCourseWare",
      subject: "Computer Science",
      instructor: "Ana Bell",
      duration: "Fall 2016",
      readiness: "high",
      sourceKind: "api",
      free: true,
    });
    expect(courses[0].sourceUrl).toContain("api.learn.mit.edu");
  });

  it("rejects unpublished resources and keeps graduate material as a bridge", () => {
    const payload = {
      results: [
        { id: 1, title: "Advanced Quantum Information", description: "Graduate research seminar", url: "https://ocw.mit.edu/courses/quantum/", runs: [{ level: [{ name: "Graduate" }] }], published: true },
        { id: 2, title: "Unpublished", description: "Should not appear", url: "https://ocw.mit.edu/courses/hidden/", published: false },
      ],
    };
    const courses = parseMitResponse(payload, "Physics", NOW);
    expect(courses).toHaveLength(1);
    expect(courses[0].readiness).toBe("bridge");
  });
});

describe("Harvard catalogue adapter", () => {
  it("reads free-course cards while preserving each Harvard source URL", () => {
    const html = `<main>
      <article>
        <h3><a href="/course/cs50s-introduction-programming-python">CS50's Introduction to Programming with Python</a></h3>
        <a href="/subject/computer-science">Computer Science</a>
        <p>An introduction to programming for people with no prior experience.</p>
        <span>9 Weeks Long</span>
      </article>
      <article>
        <h3><a href="/course/justice">Justice</a></h3>
        <a href="/subject/government">Government</a>
        <p>A journey through moral and political philosophy.</p>
      </article>
    </main>`;
    const courses = parseHarvardCatalog(html, "https://pll.harvard.edu/catalog/free", NOW);
    expect(courses).toHaveLength(2);
    expect(courses[0]).toMatchObject({
      providerId: "harvard",
      url: "https://pll.harvard.edu/course/cs50s-introduction-programming-python",
      subject: "Computer Science",
      duration: "9 Weeks Long",
      readiness: "high",
    });
    expect(courses[1].sourceName).toBe("Harvard Online");
  });
});

describe("Yale catalogue adapter", () => {
  it("reads the public course table without inventing instructors or terms", () => {
    const html = `<table><tbody>
      <tr><td>Economics</td><td>252</td><td><a href="/economics/econ-252-11">Financial Markets</a></td><td>Robert J. Shiller</td><td>2011</td></tr>
      <tr><td>English</td><td>310</td><td><a href="https://oyc.yale.edu/english/engl-310">Modern Poetry</a></td><td>Langdon Hammer</td><td>2007</td></tr>
    </tbody></table>`;
    const courses = parseYaleCourses(html, NOW);
    expect(courses).toHaveLength(2);
    expect(courses[0]).toMatchObject({
      providerId: "yale",
      title: "Financial Markets",
      instructor: "Robert J. Shiller",
      duration: "2011",
      url: "https://oyc.yale.edu/economics/econ-252-11",
    });
    expect(courses[0].topics).toEqual(["Economics", "252"]);
    expect(courses[0].description).toBe("");

    const detail = parseYaleCourseDetail(`<main><h2>About the Course</h2><p>An overview of financial markets, risk management and behavioral finance.</p></main>`);
    expect(detail.description).toContain("risk management");
  });

  it("returns no courses for a layout change instead of fabricating entries", () => {
    expect(parseYaleCourses("<html><body><p>Temporarily unavailable</p></body></html>", NOW)).toEqual([]);
  });
});

describe("Stanford catalogue adapter", () => {
  it("ignores navigation headings and reads course cards", () => {
    const html = `<main>
      <h2>Explore free courses</h2>
      <article>
        <h3><a href="/courses/cs106a-programming-methodologies">Programming Methodologies</a></h3>
        <p>An introduction to computer science and programming with no prior experience.</p>
        <span>10 Weeks</span>
      </article>
    </main>`;
    const courses = parseStanfordCatalog(html, NOW);
    expect(courses).toHaveLength(1);
    expect(courses[0]).toMatchObject({
      providerId: "stanford",
      title: "Programming Methodologies",
      subject: "Computer Science",
      duration: "10 Weeks",
      readiness: "high",
    });

    const detail = parseStanfordDetail(`<html><head><meta name="description" content="A Stanford introduction to programming and computer science."></head></html>`);
    expect(detail.description).toBe("A Stanford introduction to programming and computer science.");
  });
});