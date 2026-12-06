import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { useTutorSession } from "./TutorSessionContext";

const QUICK_PROMPTS = [
  "Explain Pythagoras with an example",
  "How do I calculate percentage change?",
  "Solve step by step: a ladder 5 m from a wall reaches 12 m up — how long is it?",
  "Quiz me on fractions",
  "What is the difference between acids and alkalis?",
  "Explain Newton's second law simply",
];

export function TutorPage() {
  const { settings, online, connectionName } = useStudyData();
  const { messages, loading, progress, elapsedSeconds, sendMessage, cancelRequest, clearConversation } = useTutorSession();
  const [input, setInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const prompt = (location.state as { prompt?: string } | null)?.prompt;
    if (prompt) {
      setInput(prompt);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, progress]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const question = input;
    setInput("");
    void sendMessage(question);
  }

  return (
    <section className="page tutor-page">
      <div className="section-head">
        <div>
          <h2>AI Tutor</h2>
          <p className="muted">
            {settings.connection === "gateway"
              ? "Rust gateway · server-managed providers and failover"
              : settings.connection === "free"
                ? "Free public model · no account or API key needed"
                : settings.connection === "offline"
                  ? "Local knowledge-base mode · no network requests"
                  : `${connectionName} · fast and reasoning models`}
            {settings.deepMode ? " · Deep mode on" : ""}
          </p>
        </div>
        <div className="tutor-status-actions">
          <span className={`api-pill ${online ? "on" : ""}`}>
            <span className="status-dot" />
            {settings.connection === "gateway"
              ? "Gateway"
              : settings.connection === "free"
                ? "Free online"
                : settings.connection === "offline"
                  ? "Offline"
                  : "Private provider"}
          </span>
          <button className="btn btn-ghost btn-small" type="button" onClick={clearConversation} disabled={loading}>Clear chat</button>
        </div>
      </div>

      <div className="quick-row" aria-label="Suggested questions">
        {QUICK_PROMPTS.map((prompt) => (
          <button key={prompt} type="button" className="chip" onClick={() => void sendMessage(prompt)} disabled={loading}>
            {prompt}
          </button>
        ))}
      </div>

      <div className="chat card">
        <div className="chat-scroll" aria-live="polite">
          {messages.map((message) => (
            <div key={message.id} className={`msg-row ${message.role}`}>
              <div className={`bubble ${message.role}`}>
                {message.label && <div className="msg-label">{message.label}</div>}
                <div className="msg-content">
                  {message.content.split("\n").map((line, index) => <p key={index}>{line || "\u00A0"}</p>)}
                </div>
                {message.warning && <p className="msg-warning">{message.warning}</p>}
                {message.steps && message.steps.length > 0 && (
                  <details className="steps">
                    <summary>
                      How the agent answered · {message.layersUsed === 2 ? "2 layers" : message.layersUsed === 1 ? "Layer 1" : "offline"}
                    </summary>
                    <ol>
                      {message.steps.map((step, index) => <li key={index}>{step}</li>)}
                      {message.sources && message.sources.length > 0 && (
                        <li>Sources: {message.sources.slice(0, 3).join(" · ")}</li>
                      )}
                    </ol>
                  </details>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="msg-row assistant">
              <div className="bubble assistant typing">
                <span className="dots"><span /><span /><span /></span>
                <span>
                  {progress[progress.length - 1] ?? "TutorTwin is thinking…"}
                  {elapsedSeconds > 0 && <small className="elapsed"> {elapsedSeconds}s</small>}
                </span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form className="chat-form" onSubmit={submit}>
          <input
            type="text"
            maxLength={4000}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={online ? "Ask a maths problem, science concept or essay question…" : "Ask about the built-in curriculum…"}
            aria-label="Ask the tutor"
          />
          {loading && (
            <button className="btn btn-ghost" type="button" onClick={cancelRequest}>
              Stop
            </button>
          )}
          <button className="btn btn-primary" type="submit" disabled={loading || !input.trim()}>
            Send <Icon name="send" size={15} />
          </button>
        </form>
      </div>
      <p className="muted small-note">
        Free public AI is best-effort and rate-limited. Do not enter personal information; verify important answers.
      </p>
    </section>
  );
}
