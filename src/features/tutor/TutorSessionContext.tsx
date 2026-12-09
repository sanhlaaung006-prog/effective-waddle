import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { offlineAnswer, retrieveForQuestion } from "../../lib/rag";
import { useStudyData } from "../../state/StudyDataContext";
import {
  CHAT_HISTORY_KEY,
  chatId,
  createChatSession,
  createInitialHistory,
  normalizeHistory,
  revealTokens,
  titleFromQuestion,
  updateSession,
  type ChatHistory,
  type ChatMsg,
} from "./chat-history";
import { askTutor, friendlyProviderError, type TutorResult } from "./tutor.service";

export type { ChatMsg } from "./chat-history";

interface TutorSessionContextValue {
  sessions: ChatHistory["sessions"];
  activeSessionId: string;
  messages: ChatMsg[];
  loading: boolean;
  streaming: boolean;
  progress: string[];
  elapsedSeconds: number;
  sendMessage: (question: string) => Promise<void>;
  cancelRequest: () => void;
  clearConversation: () => void;
  createChat: () => void;
  selectChat: (id: string) => void;
  deleteChat: (id: string) => void;
}

const TutorSessionContext = createContext<TutorSessionContextValue | null>(null);

const WELCOME: ChatMsg = {
  id: "welcome",
  role: "assistant",
  content:
    "I’m Caveman. Bring me a hard paragraph from MIT, a foundation chapter, or anything you want to understand.\n\nI’ll explain it in plain, natural language and point back to the text I used. You can read first — no missions and no score.",
  layersUsed: 0,
};

interface StreamState {
  sessionId: string;
  message: ChatMsg;
}

export function TutorSessionProvider({ children }: { children: ReactNode }) {
  const { allChunks, settings, online } = useStudyData();
  const [storedHistory, setStoredHistory] = useLocalStorage<ChatHistory>(CHAT_HISTORY_KEY, createInitialHistory());
  const history = useMemo(() => normalizeHistory(storedHistory), [storedHistory]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState<StreamState | null>(null);
  const [progress, setProgress] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const activeSession = history.sessions.find((session) => session.id === history.activeId) ?? history.sessions[0];
  const activeSessionId = activeSession.id;

  useEffect(() => {
    if (!loading) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [loading]);

  const appendMessage = useCallback((sessionId: string, message: ChatMsg, title?: string) => {
    setStoredHistory((current) => {
      const normalized = normalizeHistory(current);
      const now = Date.now();
      return updateSession(normalized, sessionId, (session) => ({
        ...session,
        title: title ?? session.title,
        updatedAt: now,
        messages: [...session.messages, message],
      }));
    });
  }, [setStoredHistory]);

  const sendMessage = useCallback(
    async (raw: string) => {
      const question = raw.trim();
      if (!question || loading) return;
      const sessionId = activeSessionId;
      const controller = new AbortController();
      abortRef.current = controller;
      let streamedContent = "";
      let resultForStream: TutorResult | null = null;

      setStoredHistory((current) => {
        const normalized = normalizeHistory(current);
        const now = Date.now();
        return {
          ...updateSession(normalized, sessionId, (session) => ({
            ...session,
            title: session.messages.some((message) => message.role === "user")
              ? session.title
              : titleFromQuestion(question),
            updatedAt: now,
            messages: [...session.messages, { id: chatId(), role: "user", content: question }],
          })),
          activeId: sessionId,
        };
      });
      setStreaming(null);
      setLoading(true);
      setElapsedSeconds(0);
      setProgress(["Searching your MIT reading and library."]);

      try {
        const hits = retrieveForQuestion(question, allChunks, 4).map((result) => result.chunk);
        let result: TutorResult;

        if (!online) {
          const offline = offlineAnswer(question, allChunks, settings.cavemanMode);
          setProgress(["Searching your curriculum and library.", "The on-device tutor is preparing an answer."]);
          result = {
            answer: offline.answer,
            steps: [
              `Searched ${allChunks.length} local chunks.`,
              offline.sources.length
                ? `Best matches: ${offline.sources.slice(0, 2).join("; ")}.`
                : "No strong local match found.",
            ],
            layersUsed: 0,
            sources: offline.sources,
            sourceLinks: offline.sourceUrls,
            references: offline.references,
          };
          resultForStream = result;
          await new Promise((resolve) => window.setTimeout(resolve, 420));
        } else {
          result = await askTutor({
            question,
            settings,
            chunks: hits,
            onProgress: (step) => setProgress((current) => [...current, step]),
            signal: controller.signal,
          });
          resultForStream = result;
        }

        if (controller.signal.aborted) return;
        setStreaming({ sessionId, message: { id: chatId(), role: "assistant", content: "", label: "OpenStart" } });
        await revealTokens(
          result.answer,
          (partial) => {
            streamedContent = partial;
            setStreaming({
              sessionId,
              message: {
                id: "streaming",
                role: "assistant",
                content: partial,
                steps: resultForStream?.steps,
                layersUsed: resultForStream?.layersUsed,
                sources: resultForStream?.sources,
                sourceLinks: resultForStream?.sourceLinks,
                references: resultForStream?.references,
                warning: resultForStream?.warning,
                label: "Caveman · responding",
              },
            });
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        appendMessage(sessionId, {
          id: chatId(),
          role: "assistant",
          content: result.answer,
          steps: result.steps,
          layersUsed: result.layersUsed,
          sources: result.sources,
          sourceLinks: result.sourceLinks,
          references: result.references,
          warning: result.warning,
          label:
            result.layersUsed === 2
              ? `Caveman · 2 passes`
              : result.layersUsed === 1
                ? `Caveman · ${result.fastModel}`
                : "Caveman · offline",
        });
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          appendMessage(
            sessionId,
            streamedContent
              ? {
                  id: chatId(),
                  role: "assistant",
                  content: streamedContent,
                  steps: resultForStream?.steps,
                  layersUsed: resultForStream?.layersUsed,
                  sources: resultForStream?.sources,
                  sourceLinks: resultForStream?.sourceLinks,
                  references: resultForStream?.references,
                  warning: "Response stopped before completion.",
                  label: "Stopped",
                }
              : {
                  id: chatId(),
                  role: "assistant",
                  content: "Request cancelled. You can retry the question or switch to Offline mode in Settings.",
                  layersUsed: 0,
                  label: "Cancelled",
                }
          );
          return;
        }

        const offline = offlineAnswer(question, allChunks, settings.cavemanMode);
        appendMessage(sessionId, {
          id: chatId(),
          role: "assistant",
          content: offline.answer,
          steps: ["The online provider did not respond, so the local knowledge base answered instead."],
          layersUsed: 0,
          sources: offline.sources,
          sourceLinks: offline.sourceUrls,
          references: offline.references,
          label: "Caveman · offline fallback",
          warning: `Online request failed: ${friendlyProviderError(error)}`,
        });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setStreaming(null);
          setLoading(false);
          setProgress([]);
        }
      }
    },
    [activeSessionId, allChunks, appendMessage, loading, online, settings, setStoredHistory]
  );

  const messages = useMemo(() => {
    const current = activeSession.messages;
    const visible: ChatMsg[] = [WELCOME, ...current];
    if (streaming?.sessionId === activeSession.id) visible.push(streaming.message);
    return visible;
  }, [activeSession, streaming]);

  const createChat = useCallback(() => {
    if (loading) return;
    const session = createChatSession();
    setStoredHistory((current) => {
      const normalized = normalizeHistory(current);
      return { sessions: [session, ...normalized.sessions], activeId: session.id };
    });
  }, [loading, setStoredHistory]);

  const selectChat = useCallback(
    (id: string) => {
      if (loading) return;
      setStoredHistory((current) => {
        const normalized = normalizeHistory(current);
        return normalized.sessions.some((session) => session.id === id)
          ? { ...normalized, activeId: id }
          : normalized;
      });
    },
    [loading, setStoredHistory]
  );

  const deleteChat = useCallback(
    (id: string) => {
      if (loading) return;
      setStoredHistory((current) => {
        const normalized = normalizeHistory(current);
        const remaining = normalized.sessions.filter((session) => session.id !== id);
        if (!remaining.length) return createInitialHistory();
        return {
          sessions: remaining,
          activeId: normalized.activeId === id ? remaining[0].id : normalized.activeId,
        };
      });
    },
    [loading, setStoredHistory]
  );

  const clearConversation = useCallback(() => {
    if (loading) return;
    setStoredHistory((current) => {
      const normalized = normalizeHistory(current);
      return updateSession(normalized, normalized.activeId, (session) => ({
        ...session,
        title: "New conversation",
        updatedAt: Date.now(),
        messages: [],
      }));
    });
  }, [loading, setStoredHistory]);

  const value = useMemo(
    () => ({
      sessions: history.sessions,
      activeSessionId,
      messages,
      loading,
      streaming: streaming !== null,
      progress,
      elapsedSeconds,
      sendMessage,
      cancelRequest: () => abortRef.current?.abort(),
      clearConversation,
      createChat,
      selectChat,
      deleteChat,
    }),
    [
      history.sessions,
      activeSessionId,
      messages,
      loading,
      streaming,
      progress,
      elapsedSeconds,
      sendMessage,
      clearConversation,
      createChat,
      selectChat,
      deleteChat,
    ]
  );

  return <TutorSessionContext.Provider value={value}>{children}</TutorSessionContext.Provider>;
}

export function useTutorSession(): TutorSessionContextValue {
  const context = useContext(TutorSessionContext);
  if (!context) throw new Error("useTutorSession must be used inside TutorSessionProvider");
  return context;
}
