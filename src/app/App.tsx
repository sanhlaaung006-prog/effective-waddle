import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary } from "./ErrorBoundary";

const HomePage = lazy(() => import("../features/home/HomePage").then((module) => ({ default: module.HomePage })));
const DiscoverPage = lazy(() => import("../features/catalog/DiscoverPage").then((module) => ({ default: module.DiscoverPage })));
const MitReaderPage = lazy(() => import("../features/reader/MitReaderPage").then((module) => ({ default: module.MitReaderPage })));
const CoursePage = lazy(() => import("../features/catalog/CoursePage").then((module) => ({ default: module.CoursePage })));
const PathPage = lazy(() => import("../features/path/PathPage").then((module) => ({ default: module.PathPage })));
const SourcesPage = lazy(() => import("../features/sources/SourcesPage").then((module) => ({ default: module.SourcesPage })));
const LearnPage = lazy(() => import("../features/learn/LearnPage").then((module) => ({ default: module.LearnPage })));
const QuizPage = lazy(() => import("../features/quiz/QuizPage").then((module) => ({ default: module.QuizPage })));
const TutorPage = lazy(() => import("../features/tutor/TutorPage").then((module) => ({ default: module.TutorPage })));
const LibraryPage = lazy(() => import("../features/library/LibraryPage").then((module) => ({ default: module.LibraryPage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((module) => ({ default: module.SettingsPage })));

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
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/read" element={<MitReaderPage />} />
            <Route path="/course/:courseId" element={<CoursePage />} />
            <Route path="/my-path" element={<PathPage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/learn/subject/:subjectId" element={<LearnPage />} />
            <Route path="/learn/:topicId" element={<LearnPage />} />
            <Route path="/quiz/:topicId" element={<QuizPage />} />
            <Route path="/tutor" element={<TutorPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/sources" element={<SourcesPage />} />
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