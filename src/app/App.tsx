import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary } from "./ErrorBoundary";

const HomePage = lazy(() => import("../features/home/HomePage").then((module) => ({ default: module.HomePage })));
const LearnPage = lazy(() => import("../features/learn/LearnPage").then((module) => ({ default: module.LearnPage })));
const QuizPage = lazy(() => import("../features/quiz/QuizPage").then((module) => ({ default: module.QuizPage })));
const FlashcardsPage = lazy(() => import("../features/flashcards/FlashcardsPage").then((module) => ({ default: module.FlashcardsPage })));
const TutorPage = lazy(() => import("../features/tutor/TutorPage").then((module) => ({ default: module.TutorPage })));
const LibraryPage = lazy(() => import("../features/library/LibraryPage").then((module) => ({ default: module.LibraryPage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((module) => ({ default: module.SettingsPage })));
const RevisionPage = lazy(() => import("../features/revision/RevisionPage").then((module) => ({ default: module.RevisionPage })));
const MistakesPage = lazy(() => import("../features/mistakes/MistakesPage").then((module) => ({ default: module.MistakesPage })));
const ExamPage = lazy(() => import("../features/exam/ExamPage").then((module) => ({ default: module.ExamPage })));
const AnalyticsPage = lazy(() => import("../features/analytics/AnalyticsPage").then((module) => ({ default: module.AnalyticsPage })));
const CharactersPage = lazy(() => import("../features/characters/CharactersPage").then((module) => ({ default: module.CharactersPage })));

function PageLoader() {
  return (
    <div className="page-skeleton" role="status" aria-label="Loading screen">
      <span className="sr-only">Loading</span>
      <span className="skeleton skeleton-eyebrow" />
      <span className="skeleton skeleton-title" />
      <span className="skeleton skeleton-hero" />
      <div className="skeleton-row">
        <span className="skeleton skeleton-card" />
        <span className="skeleton skeleton-card" />
        <span className="skeleton skeleton-card" />
      </div>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  return (
    <AppShell>
      <ErrorBoundary key={location.pathname}>
        <Suspense fallback={<PageLoader />}>
          <Routes location={location}>
            <Route path="/" element={<HomePage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/learn/subject/:subjectId" element={<LearnPage />} />
            <Route path="/learn/:topicId" element={<LearnPage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/quiz/subject/:subjectId" element={<QuizPage />} />
            <Route path="/quiz/:topicId" element={<QuizPage />} />
            <Route path="/cards" element={<FlashcardsPage />} />
            <Route path="/tutor" element={<TutorPage />} />
            <Route path="/revision" element={<RevisionPage />} />
            <Route path="/mistakes" element={<MistakesPage />} />
            <Route path="/exam" element={<ExamPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/characters" element={<CharactersPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  return <AppRoutes />;
}
