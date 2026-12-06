import { createContext, useContext, useMemo, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ALL_TOPICS } from "../data/curriculum";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { chunkText, curriculumChunks, type Chunk, type ImportedDoc } from "../lib/rag";
import { DEFAULT_SETTINGS, isTutorOnline, connectionLabel, normalizeSettings, type AiSettings } from "../features/settings/ai-settings";
import { useToast } from "./ToastContext";
import { useLearningData } from "../features/learning/LearningDataContext";

export type { ImportedDoc };

interface StudyDataContextValue {
  completed: Record<string, boolean>;
  quizBest: Record<string, number>;
  knownCards: Record<string, boolean>;
  docs: ImportedDoc[];
  settings: AiSettings;
  allChunks: Chunk[];
  totalTopics: number;
  doneTopics: number;
  knownCount: number;
  chunkCount: number;
  online: boolean;
  connectionName: string;
  setCompleted: Dispatch<SetStateAction<Record<string, boolean>>>;
  setQuizBest: Dispatch<SetStateAction<Record<string, number>>>;
  setKnownCards: Dispatch<SetStateAction<Record<string, boolean>>>;
  setDocs: Dispatch<SetStateAction<ImportedDoc[]>>;
  setSettings: Dispatch<SetStateAction<AiSettings>>;
  toggleTopic: (topicId: string) => void;
  recordQuiz: (topicId: string, percent: number) => void;
  toggleKnownCard: (cardId: string) => void;
  addDocument: (title: string, text: string) => ImportedDoc | null;
  removeDocument: (id: string) => void;
  clearStudyData: () => void;
}

const StudyDataContext = createContext<StudyDataContextValue | null>(null);

function initialSettings(): AiSettings {
  try {
    const current = localStorage.getItem("tt_settings_v3");
    if (current) return normalizeSettings(JSON.parse(current));
    // Preserve settings from earlier builds while migrating retired connection modes.
    const previous = localStorage.getItem("tt_settings_v2");
    if (previous) return normalizeSettings(JSON.parse(previous));
  } catch {
    // Fall back to keyless online mode when local storage is unavailable.
  }
  return DEFAULT_SETTINGS;
}

export function StudyDataProvider({ children }: { children: ReactNode }) {
  const [completed, setCompleted] = useLocalStorage<Record<string, boolean>>("tt_completed_v1", {});
  const [quizBest, setQuizBest] = useLocalStorage<Record<string, number>>("tt_quizbest_v1", {});
  const [knownCards, setKnownCards] = useLocalStorage<Record<string, boolean>>("tt_cards_v1", {});
  const [docs, setDocs] = useLocalStorage<ImportedDoc[]>("tt_docs_v1", []);
  const [storedSettings, setStoredSettings] = useLocalStorage<AiSettings>("tt_settings_v3", initialSettings());
  const { notify } = useToast();
  const { recordLessonCompleted, recordLessonIncomplete, clearLearningData } = useLearningData();
  const settings = useMemo(() => normalizeSettings(storedSettings), [storedSettings]);
  const setSettings: Dispatch<SetStateAction<AiSettings>> = (action) => {
    setStoredSettings((current) => {
      const normalized = normalizeSettings(current);
      return normalizeSettings(typeof action === "function" ? action(normalized) : action);
    });
  };

  const allChunks = useMemo<Chunk[]>(() => {
    const fromDocs = docs.flatMap((doc) =>
      doc.chunks.map((text, index) => ({
        id: `${doc.id}-${index}`,
        sourceTitle: doc.title,
        text,
      }))
    );
    return [...curriculumChunks(), ...fromDocs];
  }, [docs]);

  const totalTopics = ALL_TOPICS.length;
  const doneTopics = ALL_TOPICS.filter(({ topic }) => completed[topic.id]).length;
  const knownCount = Object.values(knownCards).filter(Boolean).length;
  const chunkCount = docs.reduce((sum, doc) => sum + doc.chunks.length, 0);

  function toggleTopic(topicId: string) {
    const willBeComplete = !completed[topicId];
    if (willBeComplete) recordLessonCompleted(topicId);
    else recordLessonIncomplete(topicId);
    setCompleted((current) => ({ ...current, [topicId]: !current[topicId] }));
    notify(willBeComplete ? "Topic complete. Keep the momentum going." : "Topic moved back to in progress.", willBeComplete ? "success" : "info");
  }

  function recordQuiz(topicId: string, percent: number) {
    setQuizBest((current) => ({ ...current, [topicId]: Math.max(current[topicId] ?? 0, percent) }));
    notify(percent === 100 ? "Perfect score — result saved." : `Quiz result saved — ${percent}%.`);
  }

  function toggleKnownCard(cardId: string) {
    const willBeKnown = !knownCards[cardId];
    setKnownCards((current) => ({ ...current, [cardId]: !current[cardId] }));
    notify(willBeKnown ? "Card marked as known." : "Card added back to review.", willBeKnown ? "success" : "info");
  }

  function addDocument(title: string, text: string): ImportedDoc | null {
    const clean = text.trim();
    if (!clean) return null;
    // Keep chunking in one place so future imports (PDF/OCR/cloud) use the same pipeline.
    const chunks = chunkText(clean);
    const doc: ImportedDoc = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      title: title.trim() || "Untitled paper",
      text: clean,
      chunks,
      addedAt: Date.now(),
      chars: clean.length,
    };
    setDocs((current) => [...current, doc]);
    notify(`“${doc.title}” added to your library.`);
    return doc;
  }

  function removeDocument(id: string) {
    const document = docs.find((doc) => doc.id === id);
    setDocs((current) => current.filter((doc) => doc.id !== id));
    notify(document ? `“${document.title}” removed.` : "Document removed.", "info");
  }

  function clearStudyData() {
    const keys = [
      "tt_completed_v1",
      "tt_quizbest_v1",
      "tt_cards_v1",
      "tt_docs_v1",
      "tt_settings_v1",
      "tt_settings_v2",
      "tt_settings_v3",
      "tt_chat_history_v1",
      "tt_theme_v1",
      "tt_learning_preferences_v1",
    ];
    void clearLearningData().finally(() => {
      keys.forEach((key) => localStorage.removeItem(key));
      window.location.reload();
    });
  }

  const value: StudyDataContextValue = {
    completed,
    quizBest,
    knownCards,
    docs,
    settings,
    allChunks,
    totalTopics,
    doneTopics,
    knownCount,
    chunkCount,
    online: isTutorOnline(settings),
    connectionName: connectionLabel(settings),
    setCompleted,
    setQuizBest,
    setKnownCards,
    setDocs,
    setSettings,
    toggleTopic,
    recordQuiz,
    toggleKnownCard,
    addDocument,
    removeDocument,
    clearStudyData,
  };

  return <StudyDataContext.Provider value={value}>{children}</StudyDataContext.Provider>;
}


export function useStudyData(): StudyDataContextValue {
  const context = useContext(StudyDataContext);
  if (!context) throw new Error("useStudyData must be used inside StudyDataProvider");
  return context;
}
