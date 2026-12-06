import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { offlineAnswer, retrieve } from "../../lib/rag";
import { useStudyData } from "../../state/StudyDataContext";
import { askTutor, friendlyProviderError, type TutorResult } from "./tutor.service";
import { askGateway } from "./gateway";

export interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: string[];
  layersUsed?: 0 | 1 | 2;
  sources?: string[];
  label?: string;
  warning?: string;
}

interface TutorSessionContextValue {
  messages: ChatMsg[];
  loading: boolean;
  progress: string[];
  elapsedSeconds: number;
  sendMessage: (question: string) => Promise<void>;
  cancelRequest: () => void;
  clearConversation: () => void;
}

const TutorSessionContext = createContext<TutorSessionContextValue | null>(null);

const WELCOME: ChatMsg = {
  id: "welcome",
  role: "assistant",
  content:
    "Hi — I'm TutorTwin. Ask a question, paste a problem, or request a short quiz.\n\nI can use your curriculum and imported notes as context. Choose Free online, Offline, or your own provider in Settings.",
  layersUsed: 0,
};

function messageId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function TutorSessionProvider({ children }: { children: ReactNode }) {
  const { allChunks, settings, online } = useStudyData();
  const [messages, setMessages] = useState<ChatMsg[]>([WELCOME]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!loading) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [loading]);

  const sendMessage = useCallback(
    async (raw: string) => {
      const question = raw.trim();
      if (!question || loading) return;
      const controller = new AbortController();
      abortRef.current = controller;
      setMessages((current) => [...current, { id: messageId(), role: "user", content: question }]);
      setLoading(true);
      setElapsedSeconds(0);
      setProgress([]);

      try {
        const hits = retrieve(question, allChunks, 4).map((result) => result.chunk);
        if (!online) {
          const offline = offlineAnswer(question, allChunks);
          setMessages((current) => [
            ...current,
            {
              id: messageId(),
              role: "assistant",
              content: offline.answer,
              steps: [
                `Searched ${allChunks.length} local chunks.`,
                offline.sources.length
                  ? `Best matches: ${offline.sources.slice(0, 2).join("; ")}.`
                  : "No strong local match found.",
              ],
              layersUsed: 0,
              sources: offline.sources,
              label: "Offline tutor",
            },
          ]);
          return;
        }

        let result: TutorResult;
        if (settings.connection === "gateway") {
          setProgress(["Routing through the Rust gateway…"]);
          result = await askGateway({ question, settings, chunks: hits, signal: controller.signal });
        } else {
          result = await askTutor({
            question,
            settings,
            chunks: hits,
            onProgress: (step) => setProgress((current) => [...current, step]),
            signal: controller.signal,
          });
        }
        setMessages((current) => [
          ...current,
          {
            id: messageId(),
            role: "assistant",
            content: result.answer,
            steps: result.steps,
            layersUsed: result.layersUsed,
            sources: result.sources,
            warning: result.warning,
            label:
              result.layersUsed === 2
                ? `2 layers · ${result.fastModel} → ${result.reasoningModel}`
                : `Layer 1 · ${result.fastModel}`,
          },
        ]);
      } catch (error) {
        if (controller.signal.aborted) {
          setMessages((current) => [
            ...current,
            {
              id: messageId(),
              role: "assistant",
              content: "Request cancelled. You can retry the question or switch to Offline mode in Settings.",
              layersUsed: 0,
              label: "Cancelled",
            },
          ]);
          return;
        }
        const offline = offlineAnswer(question, allChunks);
        setMessages((current) => [
          ...current,
          {
            id: messageId(),
            role: "assistant",
            content: offline.answer,
            steps: ["The online provider did not respond, so the local knowledge base answered instead."],
            layersUsed: 0,
            sources: offline.sources,
            label: "Offline fallback",
            warning: `Online request failed: ${friendlyProviderError(error)}`,
          },
        ]);
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setLoading(false);
        setProgress([]);
      }
    },
    [allChunks, loading, online, settings]
  );

  const value = useMemo(
    () => ({
      messages,
      loading,
      progress,
      elapsedSeconds,
      sendMessage,
      cancelRequest: () => abortRef.current?.abort(),
      clearConversation: () => setMessages([WELCOME]),
    }),
    [messages, loading, progress, elapsedSeconds, sendMessage]
  );

  return <TutorSessionContext.Provider value={value}>{children}</TutorSessionContext.Provider>;
}

export function useTutorSession(): TutorSessionContextValue {
  const context = useContext(TutorSessionContext);
  if (!context) throw new Error("useTutorSession must be used inside TutorSessionProvider");
  return context;
}
