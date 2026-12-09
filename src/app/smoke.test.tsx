import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { HomePage } from "../features/home/HomePage";
import { DiscoverPage } from "../features/catalog/DiscoverPage";
import { CoursePage } from "../features/catalog/CoursePage";
import { PathPage } from "../features/path/PathPage";
import { SourcesPage } from "../features/sources/SourcesPage";
import { LearnPage } from "../features/learn/LearnPage";
import { QuizPage } from "../features/quiz/QuizPage";
import { MistakesPage } from "../features/mistakes/MistakesPage";
import { ExamPage } from "../features/exam/ExamPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";
import { SettingsPage } from "../features/settings/SettingsPage";
import { CharactersPage } from "../features/characters/CharactersPage";
import { GeneratorPage } from "../features/generator/GeneratorPage";
import { LearningDataProvider } from "../features/learning/LearningDataContext";
import { LearningPathProvider } from "../features/path/LearningPathContext";
import { CatalogProvider } from "../features/catalog/useLiveCatalog";
import { StudyDataProvider } from "../state/StudyDataContext";
import { ToastProvider } from "../state/ToastContext";
import { ThemeProvider } from "../state/ThemeContext";

function renderRoute(path: string, route: string, element: React.ReactNode): string {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <ToastProvider>
          <LearningDataProvider>
            <LearningPathProvider>
              <CatalogProvider>
                <StudyDataProvider>
                  <Routes>
                    <Route path={route} element={element} />
                  </Routes>
                </StudyDataProvider>
              </CatalogProvider>
            </LearningPathProvider>
          </LearningDataProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe("page rendering smoke tests", () => {
  it("renders the discovery home and subject catalogue", () => {
    const html = renderRoute("/", "/", <HomePage />);
    expect(html).toContain("Read deeply.");
    expect(html).toContain("Understand simply.");
  });

  it("renders live discovery, saved path and source transparency pages", () => {
    expect(renderRoute("/discover", "/discover", <DiscoverPage />)).toContain("Find a course worth starting.");
    expect(renderRoute("/my-path", "/my-path", <PathPage />)).toContain("Small steps still count.");
    expect(renderRoute("/sources", "/sources", <SourcesPage />)).toContain("Straight from the universities.");
    const course = renderRoute("/course/not-in-this-sync", "/course/:courseId", <CoursePage />);
    expect(course).toContain("Finding that course…");
  });

  it("renders long-form textbooks, chapter reading and optional practice", () => {
    const path = renderRoute("/learn/subject/ged-maths", "/learn/subject/:subjectId", <LearnPage />);
    expect(path).toContain("CHAPTERS");
    expect(path).toContain("Start reading");
    expect(path).toContain("chapter-list");
    const lesson = renderRoute("/learn/g-fractions", "/learn/:topicId", <LearnPage />);
    expect(lesson).toContain("Long-form reading");
    expect(lesson).toContain("Ask Caveman");
    expect(lesson).toContain("Core ideas");
    const quiz = renderRoute("/quiz/g-fractions", "/quiz/:topicId", <QuizPage />);
    expect(quiz).toContain("quiz-question");
  });

  it("renders mistakes, exam, analytics and settings", () => {
    expect(renderRoute("/mistakes", "/mistakes", <MistakesPage />)).toContain("Mistake notebook");
    expect(renderRoute("/exam", "/exam", <ExamPage />)).toContain("Practice under real constraints");
    expect(renderRoute("/analytics", "/analytics", <AnalyticsPage />)).toContain("Evidence, uncertainty and retention");
    const settings = renderRoute("/settings", "/settings", <SettingsPage />);
    expect(settings).toContain("Colour with a job to do");
    expect(settings).toContain("Daily goal");
    expect(settings).toContain("Choose your learning buddy");
    const characters = renderRoute("/characters", "/characters", <CharactersPage />);
    expect(characters).toContain("A study crew with character");
    expect(characters).toContain("Milo");
    expect(characters).toContain("Nori");
    expect(characters).toContain("Bit");
    expect(characters).toContain("EXPRESSION SYSTEM");
    const generator = renderRoute("/generator", "/generator", <GeneratorPage />);
    expect(generator).toContain("Infinite practice, verified by design");
    expect(generator).toContain("GENERATION PARAMETERS");
    expect(generator).toContain("independently verified");
  });
});
