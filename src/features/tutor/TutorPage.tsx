import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";
import { sessionPreview, type ChatSession } from "./chat-history";
import { useTutorSession } from "./TutorSessionContext";

const QUICK_PROMPTS = [
  "Explain a hard paragraph simply",
  "Explain derivatives with an everyday example",
  "What does this MIT reading mean?",
  "Help me understand this without jargon",
];

function historyGroup(session: ChatSession): string {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86_400_000;
  if (session.updatedAt >= startToday) return "Today";
  if (session.updatedAt >= startYesterday) return "Yesterday";
  if (session.updatedAt >= startToday - 6 * 86_400_000) return "Previous 7 days";
  return "Earlier";
}

function historyTime(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date);
}

export function TutorPage() {
  const { settings, online } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const {
    sessions,
    activeSessionId,
    messages,
    loading,
    streaming,
    progress,
    elapsedSeconds,
    sendMessage,
    cancelRequest,
    clearConversation,
    createChat,
    selectChat,
    deleteChat,
  } = useTutorSession();
  const [input, setInput] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const activeSession = sessions.find((session) => session.id === activeSessionId);
  const hasConversation = messages.some((message) => message.id !== "welcome");
  const groupedHistory = useMemo(() => {
    const groups = new Map<string, ChatSession[]>();
    sessions.forEach((session) => {
      const group = historyGroup(session);
      groups.set(group, [...(groups.get(group) ?? []), session]);
    });
    return [...groups.entries()];
  }, [sessions]);

  useEffect(() => {
    const prompt = (location.state as { prompt?: string } | null)?.prompt;
    if (prompt) {
      setInput(prompt);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: streaming ? "auto" : "smooth" });
  }, [messages, loading, progress, streaming]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (historyOpen) {
        setHistoryOpen(false);
        return;
      }
      if (location.key === "default") navigate("/");
      else navigate(-1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [historyOpen, location.key, navigate]);

  function submit(event?: React.FormEvent) {
    event?.preventDefault();
    const question = input;
    if (!question.trim() || loading) return;
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    void sendMessage(question);
  }

  const modeLabel = settings.connection === "free"
    ? "ONLINE"
    : settings.connection === "offline"
      ? "LOCAL"
      : "PRIVATE";

  return (
    <section className={`tutor-fullscreen ${historyOpen ? "history-open" : ""}`} aria-label="Caveman AI tutor">
      <header className="chat-topbar">
        <div className="chat-topbar-left">
          <button
            className="chat-square-button"
            type="button"
            onClick={() => {
              if (location.key === "default") navigate("/");
              else navigate(-1);
            }}
            aria-label="Close AI chat"
          >
            <Icon name="arrow-left" size={18} />
          </button>
          <button
            className="chat-square-button chat-history-toggle"
            type="button"
            onClick={() => setHistoryOpen((open) => !open)}
            aria-label="Toggle chat history"
            aria-expanded={historyOpen}
            aria-controls="chat-history-panel"
          >
            <Icon name="clock" size={17} />
          </button>
          <div className="chat-brand-mark"><Icon name="tutor" size={19} /></div>
          <div className="chat-brand-copy">
            <strong>Caveman</strong>
            <span>Plain-language reading tutor</span>
          </div>
        </div>

        <div className="chat-session-heading">
          <span>CONVERSATION</span>
          <strong>{activeSession?.title ?? "New conversation"}</strong>
        </div>

        <div className="chat-topbar-actions">
          <button
            className="chat-square-button"
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} size={14} />
          </button>
          <span className={`chat-connection ${online ? "online" : ""}`}>
            <span className="status-dot" />
            {modeLabel}{settings.deepMode ? " / DEEP" : ""}
          </span>
          <button className="chat-new-button" type="button" onClick={createChat} disabled={loading}>
            <Icon name="plus" size={15} />
            <span>New chat</span>
          </button>
        </div>
      </header>

      <div className="chat-workspace">
        <button
          type="button"
          className="chat-history-scrim"
          aria-label="Close chat history"
          onClick={() => setHistoryOpen(false)}
        />

        <aside id="chat-history-panel" className="chat-history" aria-label="Chat history">
          <div className="chat-history-head">
            <div>
              <span>SAVED ON THIS DEVICE</span>
              <h2>Chat history</h2>
            </div>
            <span className="chat-history-count">{String(sessions.length).padStart(2, "0")}</span>
          </div>

          <button className="chat-history-new" type="button" onClick={createChat} disabled={loading}>
            <Icon name="plus" size={16} />
            New conversation
            <span>NEW</span>
          </button>

          <div className="chat-history-list">
            {groupedHistory.map(([group, items]) => (
              <section key={group} className="chat-history-group">
                <h3>{group}</h3>
                {items.map((session) => (
                  <div
                    key={session.id}
                    className={`chat-history-item ${session.id === activeSessionId ? "active" : ""}`}
                  >
                    <button
                      type="button"
                      className="chat-history-select"
                      onClick={() => {
                        selectChat(session.id);
                        setHistoryOpen(false);
                      }}
                      disabled={loading}
                    >
                      <span className="chat-history-title">
                        <strong>{session.title}</strong>
                        <time>{historyTime(session.updatedAt)}</time>
                      </span>
                      <span className="chat-history-preview">{sessionPreview(session)}</span>
                    </button>
                    <button
                      type="button"
                      className="chat-history-delete"
                      onClick={() => deleteChat(session.id)}
                      disabled={loading}
                      aria-label={`Delete ${session.title}`}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                ))}
              </section>
            ))}
          </div>

          <footer className="chat-history-footer">
            <span className="status-dot" />
            Stored on this device
          </footer>
        </aside>

        <main className="chat-main">
          <div className="chat-main-status">
            <span>Reading-aware tutoring</span>
            <span>{loading ? (streaming ? "WRITING" : "THINKING") : "READY"}</span>
          </div>

          <div
            className="chat-scroll"
            role="log"
            aria-label="Conversation"
            aria-busy={loading}
            aria-live={streaming ? "off" : "polite"}
          >
            {!hasConversation && !loading ? (
              <div className="chat-empty">
                <div className="chat-empty-code" aria-hidden="true">
                  <span>[</span><Icon name="tutor" size={27} /><span>]</span>
                </div>
                <p className="chat-empty-kicker">CAVEMAN · PLAIN-LANGUAGE TUTOR</p>
                <h1>What feels<br />hard to read?</h1>
                <p>Bring a paragraph from MIT, a foundation chapter, or a problem you are stuck on. I’ll use simple words, an everyday picture, and the source text.</p>
                <div className="chat-prompt-grid">
                  {QUICK_PROMPTS.slice(0, 4).map((prompt, index) => (
                    <button key={prompt} type="button" onClick={() => void sendMessage(prompt)}>
                      <span>0{index + 1}</span>
                      {prompt}
                      <Icon name="arrow-up" size={14} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="chat-thread">
                {messages.filter((message) => message.id !== "welcome").map((message) => (
                  <article key={message.id} className={`chat-message ${message.role}`}>
                    <div className="chat-message-marker" aria-hidden="true">
                      {message.role === "assistant" ? <Icon name="tutor" size={15} /> : "YOU"}
                    </div>
                    <div className="chat-message-body">
                      {message.label && <div className="chat-message-label">{message.label}</div>}
                      <div className={`chat-bubble ${message.role}`}>
                        <div className="msg-content">
                          {message.content.split("\n").map((line, index) => <p key={index}>{line || "\u00A0"}</p>)}
                          {streaming && message.id === "streaming" && <span className="stream-caret" aria-hidden="true" />}
                        </div>
                        {message.role === "assistant" && Boolean(message.references?.length || message.sourceLinks?.length) && (
                          <div className="answer-sources" aria-label="Sources used in this answer">
                            <span>Sources used</span>
                            <div>
                              {(message.references?.length
                                ? message.references
                                : (message.sourceLinks ?? []).map((url, index) => ({
                                    title: message.sources?.[index] ?? `Source ${index + 1}`,
                                    url,
                                  }))
                              ).slice(0, 4).map((reference, index) => (
                                reference.url ? (
                                  <a key={`${reference.url}-${index}`} href={reference.url} target="_blank" rel="noreferrer">
                                    <Icon name="arrow-up" size={11} />
                                    <span>{reference.title}</span>
                                  </a>
                                ) : (
                                  <span key={`${reference.title}-${index}`}>{reference.title}</span>
                                )
                              ))}
                            </div>
                          </div>
                        )}
                        {message.warning && <p className="msg-warning">{message.warning}</p>}
                        {message.steps && message.steps.length > 0 && (
                          <details className="steps">
                            <summary>
                              Answer details · {message.layersUsed === 2 ? "2 passes" : message.layersUsed === 1 ? "1 pass" : "Offline"}
                            </summary>
                            <ol>
                              {message.steps.map((step, index) => <li key={index}>{step}</li>)}
                              {message.sources && message.sources.length > 0 && (
                                <li>Sources: {message.sources.slice(0, 3).join(" · ")}</li>
                              )}
                              {message.sourceLinks && message.sourceLinks.length > 0 && (
                                <li className="source-link-list">
                                  {message.sourceLinks.slice(0, 4).map((url, sourceIndex) => (
                                    <a key={url} href={url} target="_blank" rel="noreferrer">
                                      Open source {sourceIndex + 1}
                                    </a>
                                  ))}
                                </li>
                              )}
                            </ol>
                          </details>
                        )}
                      </div>
                    </div>
                  </article>
                ))}

                {loading && !streaming && (
                  <article className="chat-message assistant thinking-row" role="status" aria-live="polite">
                    <div className="chat-message-marker" aria-hidden="true"><Icon name="tutor" size={15} /></div>
                    <div className="chat-message-body">
                      <div className="chat-message-label">Tutor</div>
                      <div className="thinking-bubble">
                        <div className="thinking-visual" aria-hidden="true">
                          <span /><span /><span />
                        </div>
                        <div className="thinking-copy">
                          <strong>Thinking</strong>
                          <span>{progress[progress.length - 1] ?? "Working through your question…"}</span>
                        </div>
                        <span className="thinking-time">{elapsedSeconds}s</span>
                      </div>
                    </div>
                  </article>
                )}
                <div ref={chatEndRef} />
              </div>
            )}
          </div>

          <div className="chat-composer-wrap">
            {hasConversation && !loading && (
              <div className="chat-quick-row" aria-label="Suggested questions">
                {QUICK_PROMPTS.slice(0, 3).map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void sendMessage(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>
            )}
            <form className="chat-composer" onSubmit={submit}>
              <textarea
                ref={inputRef}
                rows={1}
                maxLength={4000}
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  event.currentTarget.style.height = "auto";
                  event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 150)}px`;
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    submit();
                  }
                }}
                placeholder={online ? "Ask a question or paste a problem…" : "Ask about the built-in lessons…"}
                aria-label="Ask the tutor"
              />
              <div className="chat-composer-footer">
                <span>{settings.deepMode ? "Deep reasoning on" : "Enter to send · Shift + Enter for a new line"}</span>
                <div>
                  {hasConversation && (
                    <button
                      className="chat-clear-button"
                      type="button"
                      onClick={() => {
                        if (window.confirm("Clear this conversation?")) clearConversation();
                      }}
                      disabled={loading}
                    >
                      Clear
                    </button>
                  )}
                  {loading && (
                    <button className="chat-stop-button" type="button" onClick={cancelRequest}>
                      Stop
                    </button>
                  )}
                  <button className="chat-send-button" type="submit" disabled={loading || !input.trim()} aria-label="Send message">
                    <Icon name="arrow-up" size={18} />
                  </button>
                </div>
              </div>
            </form>
            <p className="chat-disclaimer">
              {settings.connection === "free"
                ? "Public AI is best-effort. Don’t share personal information; verify important answers."
                : "AI can make mistakes. Check important answers with your course materials."}
            </p>
          </div>
        </main>
      </div>
    </section>
  );
}
