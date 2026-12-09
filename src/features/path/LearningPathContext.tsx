import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LearnerStage, OpenCourse } from "../../lib/open-course";
import { parseCatalogPayload } from "../../lib/open-course";

export interface SavedCourse {
  course: OpenCourse;
  savedAt: string;
  completedAt?: string;
}

interface PathState {
  version: 1;
  stage: LearnerStage;
  items: SavedCourse[];
}

interface LearningPathContextValue {
  stage: LearnerStage;
  setStage: (stage: LearnerStage) => void;
  saved: SavedCourse[];
  isSaved: (courseId: string) => boolean;
  toggleSaved: (course: OpenCourse) => void;
  removeSaved: (courseId: string) => void;
  toggleCompleted: (courseId: string) => void;
  clearPath: () => void;
}

const STORAGE_KEY = "openstart_path_v1";
const LearningPathContext = createContext<LearningPathContextValue | null>(null);

function readState(): PathState {
  if (typeof window === "undefined") return { version: 1, stage: "returning", items: [] };
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<PathState> | null;
    const stage = raw?.stage === "middle" || raw?.stage === "high" || raw?.stage === "returning"
      ? raw.stage
      : "returning";
    const items = Array.isArray(raw?.items)
      ? raw.items.flatMap((item): SavedCourse[] => {
          if (!item || typeof item !== "object" || !item.course) return [];
          // Reuse the catalog validator so damaged or hostile local records
          // never become external links in the UI.
          const parsed = parseCatalogPayload({
            courses: [item.course],
            sources: [],
            fetchedAt: new Date(0).toISOString(),
            live: false,
            cached: true,
          });
          const course = parsed?.courses[0];
          if (!course) return [];
          return [{
            course,
            savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString(),
            completedAt: typeof item.completedAt === "string" ? item.completedAt : undefined,
          }];
        })
      : [];
    return { version: 1, stage, items };
  } catch {
    return { version: 1, stage: "returning", items: [] };
  }
}

export function LearningPathProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PathState>(readState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Progress remains usable for this session when storage is unavailable.
    }
  }, [state]);

  const setStage = useCallback((stage: LearnerStage) => {
    setState((current) => ({ ...current, stage }));
  }, []);

  const toggleSaved = useCallback((course: OpenCourse) => {
    setState((current) => {
      const exists = current.items.some((item) => item.course.id === course.id);
      return {
        ...current,
        items: exists
          ? current.items.filter((item) => item.course.id !== course.id)
          : [{ course, savedAt: new Date().toISOString() }, ...current.items],
      };
    });
  }, []);

  const removeSaved = useCallback((courseId: string) => {
    setState((current) => ({ ...current, items: current.items.filter((item) => item.course.id !== courseId) }));
  }, []);

  const toggleCompleted = useCallback((courseId: string) => {
    setState((current) => ({
      ...current,
      items: current.items.map((item) => item.course.id === courseId
        ? { ...item, completedAt: item.completedAt ? undefined : new Date().toISOString() }
        : item),
    }));
  }, []);

  const clearPath = useCallback(() => {
    setState((current) => ({ ...current, items: [] }));
  }, []);

  const value = useMemo<LearningPathContextValue>(() => ({
    stage: state.stage,
    setStage,
    saved: state.items,
    isSaved: (courseId: string) => state.items.some((item) => item.course.id === courseId),
    toggleSaved,
    removeSaved,
    toggleCompleted,
    clearPath,
  }), [clearPath, removeSaved, setStage, state.items, state.stage, toggleCompleted, toggleSaved]);

  return <LearningPathContext.Provider value={value}>{children}</LearningPathContext.Provider>;
}

export function useLearningPath(): LearningPathContextValue {
  const context = useContext(LearningPathContext);
  if (!context) throw new Error("useLearningPath must be used inside LearningPathProvider");
  return context;
}