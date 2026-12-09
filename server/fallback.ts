import type { CatalogPayload, OpenCourse } from "../src/lib/open-course";
import { READINESS, stableCourseId } from "../src/lib/open-course";

// A transparent offline snapshot used only when every live source is
// unreachable. It is never labelled live in the UI. These are real public
// courses; the source adapters refresh their metadata when network is available.
const SNAPSHOT_TIME = "2026-12-09T00:00:00.000Z";

type Seed = Omit<OpenCourse, "id" | "readinessLabel" | "lastSeenAt" | "sourceKind" | "free">;

function seed(course: Seed): OpenCourse {
  return {
    ...course,
    id: stableCourseId(course.providerId, course.url),
    readinessLabel: READINESS[course.readiness].label,
    lastSeenAt: SNAPSHOT_TIME,
    sourceKind: "api",
    free: true,
  };
}

const COURSES = [
  seed({
    title: "CS50 AP: Computer Science for High School",
    provider: "Harvard University",
    providerId: "harvard",
    providerShort: "Harvard",
    subject: "Computer Science",
    topics: ["Computer Science", "AP CSP", "Programming"],
    description: "Harvard's introduction to computer science designed specifically for high-school students, covering computational thinking, algorithms, abstraction and programming.",
    url: "https://cs50.harvard.edu/ap/",
    instructor: "David J. Malan",
    readiness: "high",
    readinessReason: "CS50 states that this version is designed specifically for students in high school.",
    sourceName: "Harvard CS50",
    sourceUrl: "https://cs50.harvard.edu/ap/",
  }),
  seed({
    title: "CS50's Introduction to Programming with Python",
    provider: "Harvard University",
    providerId: "harvard",
    providerShort: "Harvard",
    subject: "Computer Science",
    topics: ["Python", "Programming", "Computer Science"],
    description: "A beginner-friendly introduction to programming with Python, with functions, variables, conditionals, loops, testing, file I/O and a final project.",
    url: "https://pll.harvard.edu/course/cs50s-introduction-programming-python",
    instructor: "David J. Malan",
    duration: "9 weeks",
    readiness: "high",
    readinessReason: "No prior programming experience is required; use the foundations path if Python feels like too much at once.",
    sourceName: "Harvard Online",
    sourceUrl: "https://pll.harvard.edu/catalog/free",
  }),
  seed({
    title: "Introduction to Computer Science and Programming in Python",
    provider: "MIT OpenCourseWare",
    providerId: "mit",
    providerShort: "MIT",
    subject: "Computer Science",
    topics: ["Python", "Computation", "Algorithms"],
    description: "An introduction to computer science and programming for students with little or no programming experience, using Python to solve real problems.",
    url: "https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/",
    duration: "Fall 2016",
    readiness: "high",
    readinessReason: "Designed for beginners, but the pace and problem sets make this a supported high-school stretch.",
    sourceName: "MIT Learn API",
    sourceUrl: "https://api.learn.mit.edu/api/v1/learning_resources/?platform=ocw",
  }),
  seed({
    title: "Single Variable Calculus",
    provider: "MIT OpenCourseWare",
    providerId: "mit",
    providerShort: "MIT",
    subject: "Mathematics",
    topics: ["Calculus", "Derivatives", "Integrals"],
    description: "A complete single-variable calculus course with lectures, problem sets and exams. Start here only after algebra, functions and trigonometry feel secure.",
    url: "https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/",
    duration: "Fall 2010",
    readiness: "bridge",
    readinessReason: "A full university calculus course that assumes strong algebra and function skills.",
    sourceName: "MIT Learn API",
    sourceUrl: "https://api.learn.mit.edu/api/v1/learning_resources/?platform=ocw",
  }),
  seed({
    title: "Fundamentals of Biology",
    provider: "MIT OpenCourseWare",
    providerId: "mit",
    providerShort: "MIT",
    subject: "Science",
    topics: ["Biology", "Biochemistry", "Genetics"],
    description: "An introduction to biology covering biochemistry, genetics, molecular biology, and cell biology, with lectures and assignments.",
    url: "https://ocw.mit.edu/courses/7-01sc-fundamentals-of-biology-fall-2011/",
    duration: "Fall 2011",
    readiness: "bridge",
    readinessReason: "A rigorous university science sequence. The biology foundation lessons are the gentler entry point.",
    sourceName: "MIT Learn API",
    sourceUrl: "https://api.learn.mit.edu/api/v1/learning_resources/?platform=ocw",
  }),
  seed({
    title: "Financial Markets",
    provider: "Open Yale Courses",
    providerId: "yale",
    providerShort: "Yale",
    subject: "Social Science",
    topics: ["Economics", "Finance", "Risk"],
    description: "An introduction to risk management, behavioral finance and the functioning of financial institutions, taught by Robert J. Shiller.",
    url: "https://oyc.yale.edu/economics/econ-252-11",
    instructor: "Robert J. Shiller",
    duration: "Spring 2011",
    readiness: "bridge",
    readinessReason: "An introductory Yale course that still assumes the reading and numeracy expected at university.",
    sourceName: "Open Yale Courses",
    sourceUrl: "https://oyc.yale.edu/courses",
  }),
];

export function fallbackCatalog(): CatalogPayload {
  return {
    courses: COURSES,
    sources: [
      { id: "mit", name: "MIT OpenCourseWare", url: "https://ocw.mit.edu/", kind: "api", status: "snapshot", courseCount: COURSES.filter((course) => course.providerId === "mit").length, fetchedAt: SNAPSHOT_TIME, message: "Offline starter snapshot" },
      { id: "harvard", name: "Harvard University", url: "https://pll.harvard.edu/catalog/free", kind: "scrape", status: "snapshot", courseCount: COURSES.filter((course) => course.providerId === "harvard").length, fetchedAt: SNAPSHOT_TIME, message: "Offline starter snapshot" },
      { id: "yale", name: "Open Yale Courses", url: "https://oyc.yale.edu/courses", kind: "scrape", status: "snapshot", courseCount: COURSES.filter((course) => course.providerId === "yale").length, fetchedAt: SNAPSHOT_TIME, message: "Offline starter snapshot" },
      { id: "stanford", name: "Stanford Online", url: "https://online.stanford.edu/explore", kind: "scrape", status: "snapshot", courseCount: 0, fetchedAt: SNAPSHOT_TIME, message: "No offline snapshot entries" },
    ],
    fetchedAt: SNAPSHOT_TIME,
    live: false,
    cached: true,
    notice: "Live university sources are unreachable right now. Showing a small, clearly labelled starter snapshot; retry to fetch current catalogues.",
  };
}