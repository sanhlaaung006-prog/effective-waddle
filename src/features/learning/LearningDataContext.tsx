import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ExamBoard } from "../../data/curriculum";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { clearLearningDatabase, readRecord, writeRecord } from "../../lib/storage/indexed-db";
import {
  addExamResult,
  applyAttempt,
  applyLessonCompletion,
  removeLessonCompletion,
  buildAchievements,
  buildRecommendations,
  calculateStreak,
  dateKey,
  dueSkillStates,
  emptyLearningSnapshot,
  normalizeLearningSnapshot,
  topicMastery,
  unresolvedMistakes,
  weakSkillStates,
  type AttemptInput,
  type ExamResult,
  type LearningSnapshot,
  type Recommendation,
} from "./engine";
import {
  DEFAULT_LEARNING_PREFERENCES,
  normalizeLearningPreferences,
  type LearningPreferences,
} from "./learning-preferences";
import { buildLearnerProfile, type LearnerProfile } from "./profile";

const SNAPSHOT_KEY = "learning-snapshot-v2";
const LEGACY_SNAPSHOT_KEY = "learning-snapshot-v1";

interface LearningDataContextValue {
  snapshot: LearningSnapshot;
  hydrated: boolean;
  preferences: LearningPreferences;
  recommendations: Recommendation[];
  profile: LearnerProfile;
  dueCount: number;
  todayXp: number;
  streak: number;
  weakCount: number;
  mistakeCount: number;
  setPreferences: (update: Partial<LearningPreferences>) => void;
  recordAttempt: (input: AttemptInput) => void;
  recordLessonCompleted: (topicId: string) => void;
  recordLessonIncomplete: (topicId: string) => void;
  recordExamResult: (result: ExamResult) => void;
  clearLearningData: () => Promise<void>;
  topicMasteryFor: (topicId: string) => number;
}

const LearningDataContext = createContext<LearningDataContextValue | null>(null);

export function LearningDataProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<LearningSnapshot>(() => emptyLearningSnapshot());
  const [hydrated, setHydrated] = useState(false);
  const hydratedRef = useRef(false);
  const pendingUpdates = useRef<((current: LearningSnapshot) => LearningSnapshot)[]>([]);
  const [storedPreferences, setStoredPreferences] = useLocalStorage<LearningPreferences>(
    "tt_learning_preferences_v1",
    DEFAULT_LEARNING_PREFERENCES
  );
  const preferences = useMemo(() => normalizeLearningPreferences(storedPreferences), [storedPreferences]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const current = await readRecord<LearningSnapshot>(SNAPSHOT_KEY);
      const stored = current ?? await readRecord<LearningSnapshot>(LEGACY_SNAPSHOT_KEY);
      if (!active) return;
      let loaded = normalizeLearningSnapshot(stored);
      pendingUpdates.current.forEach((update) => {
        loaded = update(loaded);
      });
      pendingUpdates.current = [];
      hydratedRef.current = true;
      setSnapshot(loaded);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void writeRecord(SNAPSHOT_KEY, snapshot);
  }, [snapshot, hydrated]);

  const updateSnapshot = useCallback((update: (current: LearningSnapshot) => LearningSnapshot) => {
    if (!hydratedRef.current) {
      pendingUpdates.current.push(update);
      return;
    }
    setSnapshot((current) => update(current));
  }, []);

  const setPreferences = useCallback(
    (update: Partial<LearningPreferences>) => {
      setStoredPreferences((current) => normalizeLearningPreferences({ ...normalizeLearningPreferences(current), ...update }));
    },
    [setStoredPreferences]
  );

  const recordAttempt = useCallback((input: AttemptInput) => {
    updateSnapshot((current) => applyAttempt(current, input));
  }, [updateSnapshot]);

  const recordLessonCompleted = useCallback((topicId: string) => {
    updateSnapshot((current) => applyLessonCompletion(current, { topicId }));
  }, [updateSnapshot]);

  const recordLessonIncomplete = useCallback((topicId: string) => {
    updateSnapshot((current) => removeLessonCompletion(current, topicId));
  }, [updateSnapshot]);

  const recordExamResult = useCallback((result: ExamResult) => {
    updateSnapshot((current) => addExamResult(current, result));
  }, [updateSnapshot]);

  const clearLearningData = useCallback(async () => {
    pendingUpdates.current = [];
    await clearLearningDatabase();
    const empty = emptyLearningSnapshot();
    if (hydratedRef.current) setSnapshot(empty);
  }, []);

  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const now = clock;
  const recommendations = useMemo(() => buildRecommendations(snapshot, now), [snapshot, now]);
  const profile = useMemo(() => buildLearnerProfile(snapshot, preferences, now), [snapshot, preferences, now]);
  const dueCount = useMemo(() => dueSkillStates(snapshot, now).length, [snapshot, now]);
  const todayXp = snapshot.xpByDate[dateKey(now)] ?? 0;
  const streak = useMemo(() => calculateStreak(snapshot.xpByDate, now), [snapshot, now]);
  const weakCount = useMemo(() => weakSkillStates(snapshot, now).length, [snapshot, now]);
  const mistakeCount = useMemo(() => unresolvedMistakes(snapshot).length, [snapshot]);

  const value = useMemo<LearningDataContextValue>(() => ({
    snapshot,
    hydrated,
    preferences,
    recommendations,
    profile,
    dueCount,
    todayXp,
    streak,
    weakCount,
    mistakeCount,
    setPreferences,
    recordAttempt,
    recordLessonCompleted,
    recordLessonIncomplete,
    recordExamResult,
    clearLearningData,
    topicMasteryFor: (topicId: string) => topicMastery(snapshot, topicId, now),
  }), [
    snapshot,
    hydrated,
    preferences,
    recommendations,
    profile,
    dueCount,
    todayXp,
    streak,
    weakCount,
    mistakeCount,
    setPreferences,
    recordAttempt,
    recordLessonCompleted,
    recordLessonIncomplete,
    recordExamResult,
    clearLearningData,
  ]);

  return <LearningDataContext.Provider value={value}>{children}</LearningDataContext.Provider>;
}

export function useLearningData(): LearningDataContextValue {
  const context = useContext(LearningDataContext);
  if (!context) throw new Error("useLearningData must be used inside LearningDataProvider");
  return context;
}

export function useQualificationOptions(): { id: ExamBoard; label: string }[] {
  return [
    { id: "IGCSE", label: "Cambridge IGCSE" },
    { id: "GED", label: "GED" },
  ];
}
