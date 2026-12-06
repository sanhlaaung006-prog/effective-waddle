import { useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_TOPICS,
  SUBJECTS,
  subjectProgress,
  type ExamBoard,
  type Subject,
} from "./data/curriculum";
import {
  chunkText,
  curriculumChunks,
  offlineAnswer,
  retrieve,
  type Chunk,
  type ImportedDoc,
} from "./lib/rag";
import {
  askTutor,
  testConnection,
  DEFAULT_SETTINGS,
  PROVIDERS,
  type AiSettings,
} from "./lib/ai";
import { useLocalStorage } from "./lib/store";
import { Icon, SubjectIcon, type IconName } from "./components/Icon";

type View = "home" | "learn" | "quiz" | "cards" | "tutor" | "library" | "settings";

const NAV: { id: View; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "learn", label: "Learn", icon: "book" },
  { id: "quiz", label: "Quiz", icon: "quiz" },
  { id: "cards", label: "Cards", icon: "cards" },
  { id: "tutor", label: "AI Tutor", icon: "tutor" },
  { id: "library", label: "Library", icon: "library" },
  { id: "settings", label: "Settings", icon: "settings" },
];

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  steps?: string[];
  layersUsed?: number;
  sources?: string[];
  label?: string;
}

interface FlashCard {
  id: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
}

function buildDeck(subjectId: string): FlashCard[] {
  const pool = ALL_TOPICS.filter(
    ({ subject }) => subjectId === "all" || subject.id === subjectId
  );
  const cards: FlashCard[] = [];
  pool.forEach(({ subject, topic }) => {
    topic.keyPoints.forEach((kp, i) =>
      cards.push({
        id: `${topic.id}-kp${i}`,
        subject: subject.name,
        topic: topic.title,
        front: `${topic.title} — key idea ${i + 1}`,
        back: kp,
      })
    );
    topic.formulas.forEach((f, i) =>
      cards.push({
        id: `${topic.id}-f${i}`,
        subject: subject.name,
        topic: topic.title,
        front: `${topic.title} — must-know formula`,
        back: f,
      })
    );
  });
  return cards;
}

export default function App() {
  const [view, setView] = useState<View>("home");
  const [board, setBoard] = useState<ExamBoard>("IGCSE");
  const [completed, setCompleted] = useLocalStorage<Record<string, boolean>>("tt_completed_v1", {});
  const [quizBest, setQuizBest] = useLocalStorage<Record<string, number>>("tt_quizbest_v1", {});
  const [knownCards, setKnownCards] = useLocalStorage<Record<string, boolean>>("tt_cards_v1", {});
  const [docs, setDocs] = useLocalStorage<ImportedDoc[]>("tt_docs_v1", []);
  const [settings, setSettings] = useLocalStorage<AiSettings>("tt_settings_v1", DEFAULT_SETTINGS);

  const [subjectId, setSubjectId] = useState<string>("igcse-maths");
  const [topicId, setTopicId] = useState<string>("m-numbers");

  const allChunks: Chunk[] = useMemo(() => {
    const fromDocs = docs.flatMap((d) =>
      d.chunks.map((text, i) => ({
        id: `${d.id}-${i}`,
        sourceTitle: d.title,
        text,
      }))
    );
    return [...curriculumChunks(), ...fromDocs];
  }, [docs]);

  const apiConfigured = Boolean(
    settings.baseUrl && settings.fastModel && (settings.apiKey.trim() || settings.providerId === "custom")
  );

  const activeSubject: Subject =
    SUBJECTS.find((s) => s.id === subjectId) ?? SUBJECTS[0];
  const activeEntry =
    ALL_TOPICS.find((e) => e.topic.id === topicId) ?? ALL_TOPICS[0];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const totalTopics = ALL_TOPICS.length;
  const doneTopics = ALL_TOPICS.filter((e) => completed[e.topic.id]).length;
  const bestScores = Object.values(quizBest);
  const avgBest = bestScores.length
    ? Math.round(bestScores.reduce((a, b) => a + b, 0) / bestScores.length)
    : 0;
  const knownCount = Object.values(knownCards).filter(Boolean).length;
  const chunkCount = docs.reduce((n, d) => n + d.chunks.length, 0);

  function openTopic(s: Subject, tId: string) {
    setSubjectId(s.id);
    setTopicId(tId);
    setBoard(s.board);
    setView("learn");
  }

  function continueLearning() {
    const next = ALL_TOPICS.find((e) => !completed[e.topic.id]);
    if (next) openTopic(next.subject, next.topic.id);
    else setView("learn");
  }

  /* ---------------- Quiz state ---------------- */
  const [quizTopicId, setQuizTopicId] = useState<string>("m-numbers");
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizChosen, setQuizChosen] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const quizEntry =
    ALL_TOPICS.find((e) => e.topic.id === quizTopicId) ?? ALL_TOPICS[0];
  const quizQuestion = quizEntry.topic.quiz[quizIdx];

  function startQuiz(tId: string) {
    setQuizTopicId(tId);
    setQuizIdx(0);
    setQuizChosen(null);
    setQuizScore(0);
    setQuizDone(false);
  }

  function answerQuiz(i: number) {
    if (quizChosen !== null || !quizQuestion) return;
    setQuizChosen(i);
    if (i === quizQuestion.answer) setQuizScore((s) => s + 1);
  }

  function nextQuiz() {
    if (!quizQuestion) return;
    if (quizIdx + 1 >= quizEntry.topic.quiz.length) {
      setQuizDone(true);
      const pct = Math.round(
        ((quizScore + (quizChosen === quizQuestion.answer ? 0 : 0)) /
          quizEntry.topic.quiz.length) *
          100
      );
      // score already includes current question if correct (counted in answerQuiz)
      const finalPct = Math.round((quizScore / quizEntry.topic.quiz.length) * 100);
      void pct;
      setQuizBest((prev) => ({
        ...prev,
        [quizEntry.topic.id]: Math.max(prev[quizEntry.topic.id] ?? 0, finalPct),
      }));
    } else {
      setQuizIdx((i) => i + 1);
      setQuizChosen(null);
    }
  }

  /* ---------------- Flashcards state ---------------- */
  const [deckSubject, setDeckSubject] = useState("all");
  const [deck, setDeck] = useState<FlashCard[]>(() => buildDeck("all"));
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  function resetDeck(sid: string, shuffle = false) {
    let d = buildDeck(sid);
    if (shuffle) d = [...d].sort(() => Math.random() - 0.5);
    setDeck(d);
    setCardIdx(0);
    setFlipped(false);
  }

  const card = deck[cardIdx];

  /* ---------------- Tutor state ---------------- */
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: "assistant",
      content:
        "Hi — I'm TutorTwin, your two-layer AI tutor for GED and IGCSE.\n\nAsk a question, paste a problem, or request a short quiz. I'll use your curriculum and imported papers as context.\n\n" +
        (apiConfigured
          ? "An AI provider is configured in Settings, so I'll route hard questions to a reasoning model automatically."
          : "No API key yet, so I'm running on the built-in curriculum knowledge base (works fully offline). Add a key in Settings to unlock full AI answers on any topic."),
      layersUsed: 0,
    },
  ]);
  const [tutorInput, setTutorInput] = useState("");
  const [tutorLoading, setTutorLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, tutorLoading, view]);

  async function sendQuestion(raw?: string) {
    const question = (raw ?? tutorInput).trim();
    if (!question || tutorLoading) return;
    setTutorInput("");
    setMessages((m) => [...m, { role: "user", content: question }]);
    setTutorLoading(true);
    try {
      const hits = retrieve(question, allChunks, 4).map((r) => r.chunk);
      if (apiConfigured) {
        const result = await askTutor({ question, settings, chunks: hits });
        setMessages((m) => [
          ...m,
          {
            role: "assistant",
            content: result.answer,
            steps: result.steps,
            layersUsed: result.layersUsed,
            sources: result.sources,
            label:
              result.layersUsed === 2
                ? `2 layers · ${result.fastModel} → ${result.reasoningModel}`
                : `Layer 1 · ${result.fastModel}`,
          },
        ]);
      } else {
        const offline = offlineAnswer(question, allChunks);
        setMessages((m) => [
          ...m,
          {
            role: "assistant",
            content: offline.answer,
            steps: [
              `Searched ${allChunks.length} chunks from the built-in curriculum + your library.`,
              offline.sources.length
                ? `Best matches: ${offline.sources.slice(0, 2).join("; ")}.`
                : "No strong match found — try topic keywords.",
            ],
            layersUsed: 0,
            sources: offline.sources,
            label: "Offline tutor · built-in knowledge base",
          },
        ]);
      }
    } catch (e) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: `The AI provider request failed: ${e instanceof Error ? e.message : String(e)}\n\nCheck the base URL, model names and API key in Settings. You can keep studying with the offline tutor in the meantime.`,
          layersUsed: 0,
          label: "Provider error",
        },
      ]);
    } finally {
      setTutorLoading(false);
    }
  }

  /* ---------------- Library state ---------------- */
  const [importTitle, setImportTitle] = useState("");
  const [importText, setImportText] = useState("");
  const [libSearch, setLibSearch] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function addDoc(title: string, text: string) {
    const clean = text.trim();
    if (!clean) return;
    const chunks = chunkText(clean);
    setDocs((prev) => [
      ...prev,
      {
        id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
        title: title.trim() || "Untitled paper",
        text: clean,
        chunks,
        addedAt: Date.now(),
        chars: clean.length,
      },
    ]);
  }

  async function onFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      const text = await file.text();
      addDoc(file.name.replace(/\.(txt|md|text)$/i, ""), text);
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const libHits = useMemo(
    () => (libSearch.trim() ? retrieve(libSearch, allChunks, 5) : []),
    [libSearch, allChunks]
  );

  /* ---------------- Settings helpers ---------------- */
  const [testResult, setTestResult] = useState<string>("");
  const [testing, setTesting] = useState(false);

  async function runTest() {
    setTesting(true);
    setTestResult("");
    try {
      setTestResult(await testConnection(settings));
    } catch (e) {
      setTestResult(
        `Failed: ${e instanceof Error ? e.message : String(e)} — double-check Settings. Tip: some providers block browser calls (CORS); the production backend proxy solves this.`
      );
    } finally {
      setTesting(false);
    }
  }

  function applyPreset(id: string) {
    const p = PROVIDERS.find((x) => x.id === id);
    if (!p) return;
    setSettings((s) => ({
      ...s,
      providerId: p.id,
      baseUrl: p.baseUrl,
      fastModel: p.fastModel,
      reasoningModel: p.reasoningModel,
    }));
  }

  function clearAllData() {
    if (!window.confirm("Delete ALL TutorTwin data on this device (progress, papers, settings, API key)?")) return;
    ["tt_completed_v1", "tt_quizbest_v1", "tt_cards_v1", "tt_docs_v1", "tt_settings_v1"].forEach((k) =>
      localStorage.removeItem(k)
    );
    window.location.reload();
  }

  /* ================= Render ================= */
  return (
    <div className="shell">
      {/* Sidebar (desktop) / top bar (mobile) */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Icon name="book" size={21} /></div>
          <div>
            <strong>TutorTwin</strong>
            <span>GED &amp; IGCSE study</span>
          </div>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <button
              key={n.id}
              type="button"
              className={`nav-item ${view === n.id ? "active" : ""}`}
              onClick={() => setView(n.id)}
            >
              <Icon name={n.icon} size={18} />
              {n.label}
            </button>
          ))}
        </nav>
        <div className="side-status">
          <span className={`status-dot ${apiConfigured ? "on" : ""}`} />
          {apiConfigured ? (
            <span>AI connected <small>{settings.fastModel}</small></span>
          ) : (
            <span>Offline tutor <small>Built-in knowledge base</small></span>
          )}
        </div>
      </aside>

      <main className="main">
        <header className="mobile-bar">
          <div className="brand-mark small"><Icon name="book" size={18} /></div>
          <strong>TutorTwin</strong>
          <span className={`api-pill ${apiConfigured ? "on" : ""}`}>
            <span className="status-dot" />
            {apiConfigured ? "AI connected" : "Offline"}
          </span>
        </header>

        {/* ---------- HOME ---------- */}
        {view === "home" && (
          <section className="page">
            <div className="hero">
              <div className="hero-copy">
                <p className="eyebrow">GED AND IGCSE, IN ONE PLACE</p>
                <h1>A clearer way to<br />prepare for your exams.</h1>
                <p className="hero-sub">
                  Focused lessons, practice that adapts to your progress, and a two-layer AI
                  tutor grounded in your curriculum and notes.
                </p>
                <div className="hero-actions">
                  <button className="btn btn-primary" type="button" onClick={continueLearning}>
                    Continue learning <Icon name="arrow-right" size={16} />
                  </button>
                  <button className="btn btn-secondary" type="button" onClick={() => setView("tutor")}>
                    Ask the tutor
                  </button>
                </div>
              </div>
              <div className="hero-panel" aria-label="Your study progress">
                <div className="hero-panel-head">
                  <span>Your progress</span>
                  <Icon name="clock" size={17} />
                </div>
                <strong>{Math.round((doneTopics / totalTopics) * 100)}%</strong>
                <p>{doneTopics} of {totalTopics} topics complete</p>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${(doneTopics / totalTopics) * 100}%` }} />
                </div>
                <button type="button" className="text-link" onClick={continueLearning}>
                  Pick up where you left off <Icon name="arrow-right" size={14} />
                </button>
              </div>
            </div>

            <div className="stat-row">
              <div className="stat card"><strong>{doneTopics}/{totalTopics}</strong><span>Topics completed</span></div>
              <div className="stat card"><strong>{bestScores.length ? `${avgBest}%` : "—"}</strong><span>Best quiz average</span></div>
              <div className="stat card"><strong>{knownCount}</strong><span>Flashcards known</span></div>
              <div className="stat card"><strong>{docs.length}</strong><span>Papers imported · {chunkCount} chunks</span></div>
            </div>

            <div className="how-grid">
              <div className="card how">
                <span className="how-num">01</span>
                <h3>Learn the essentials</h3>
                <p>Concise lessons, formulas and worked examples for each examined topic.</p>
              </div>
              <div className="card how">
                <span className="how-num">02</span>
                <h3>Practice and retain</h3>
                <p>Check your understanding with topic quizzes and spaced revision cards.</p>
              </div>
              <div className="card how">
                <span className="how-num">03</span>
                <h3>Ask your AI tutor</h3>
                <p>Fast answers for routine questions, with a reasoning layer for difficult problems.</p>
              </div>
            </div>

            <div className="section-head">
              <h2>Subjects</h2>
              <div className="segmented">
                {(["IGCSE", "GED"] as ExamBoard[]).map((b) => (
                  <button key={b} type="button" className={board === b ? "active" : ""} onClick={() => setBoard(b)}>
                    {b}
                  </button>
                ))}
              </div>
            </div>
            <div className="subject-grid">
              {SUBJECTS.filter((s) => s.board === board).map((s) => {
                const pct = subjectProgress(s, completed);
                return (
                  <article key={s.id} className="card subject-card">
                    <div className="subject-top">
                      <span className="subject-icon" style={{ color: s.color }}><SubjectIcon name={s.icon} /></span>
                      <span className="code-badge">{s.code}</span>
                    </div>
                    <h3>{s.name}</h3>
                    <p>{s.description}</p>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: pct + "%", background: s.color }} />
                    </div>
                    <div className="subject-foot">
                      <small>{s.topics.length} topics · {pct}% done</small>
                      <button
                        className="text-link"
                        type="button"
                        onClick={() => openTopic(s, s.topics[0].id)}
                      >
                        Open subject <Icon name="arrow-right" size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* ---------- LEARN ---------- */}
        {view === "learn" && (
          <section className="page">
            <div className="section-head">
              <div>
                <h2>Learn</h2>
                <p className="muted">Pick a subject, open a topic, work through the example, then test yourself.</p>
              </div>
              <div className="segmented">
                {(["IGCSE", "GED"] as ExamBoard[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={board === b ? "active" : ""}
                    onClick={() => {
                      setBoard(b);
                      const first = SUBJECTS.find((s) => s.board === b)!;
                      setSubjectId(first.id);
                      setTopicId(first.topics[0].id);
                    }}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <div className="chip-row">
              {SUBJECTS.filter((s) => s.board === board).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`chip ${subjectId === s.id ? "active" : ""}`}
                  onClick={() => {
                    setSubjectId(s.id);
                    setTopicId(s.topics[0].id);
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>

            <div className="learn-grid">
              <div className="topic-list card">
                <h3>{activeSubject.name}</h3>
                <small className="muted">{activeSubject.code}</small>
                {activeSubject.topics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`topic-row ${topicId === t.id ? "active" : ""}`}
                    onClick={() => setTopicId(t.id)}
                  >
                    <span className={`topic-check ${completed[t.id] ? "done" : ""}`}>
                      {completed[t.id] && <Icon name="check" size={13} />}
                    </span>
                    <span className="topic-row-title">{t.title}</span>
                    {quizBest[t.id] !== undefined && (
                      <span className="best-badge">{quizBest[t.id]}%</span>
                    )}
                  </button>
                ))}
              </div>

              <article className="card lesson">
                <div className="lesson-head">
                  <div>
                    <h3>{activeEntry.topic.title}</h3>
                    <p className="muted">
                      {activeEntry.subject.name} · {activeEntry.subject.code}
                    </p>
                  </div>
                  <span className={`done-pill ${completed[activeEntry.topic.id] ? "on" : ""}`}>
                    {completed[activeEntry.topic.id] ? <><Icon name="check" size={13} /> Completed</> : "Not completed"}
                  </span>
                </div>
                <p className="lesson-summary">{activeEntry.topic.summary}</p>

                <h4>Key points</h4>
                <ul className="keypoints">
                  {activeEntry.topic.keyPoints.map((kp, i) => (
                    <li key={i}>{kp}</li>
                  ))}
                </ul>

                {activeEntry.topic.formulas.length > 0 && (
                  <>
                    <h4>Must-know formulas</h4>
                    <div className="formula-row">
                      {activeEntry.topic.formulas.map((f) => (
                        <code key={f} className="formula-chip">{f}</code>
                      ))}
                    </div>
                  </>
                )}

                <h4>Worked example</h4>
                <div className="example-box">
                  <p className="example-q">{activeEntry.topic.example.question}</p>
                  <ol>
                    {activeEntry.topic.example.working.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ol>
                  <p className="example-a">Answer: <strong>{activeEntry.topic.example.answer}</strong></p>
                </div>

                <div className="lesson-actions">
                  <button
                    className="btn btn-primary"
                    type="button"
                    onClick={() =>
                      setCompleted((c) => ({ ...c, [activeEntry.topic.id]: !c[activeEntry.topic.id] }))
                    }
                  >
                    {completed[activeEntry.topic.id] ? "Mark as incomplete" : "Mark as complete"}
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => {
                      startQuiz(activeEntry.topic.id);
                      setView("quiz");
                    }}
                  >
                    <Icon name="play" size={14} /> Practice quiz
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => {
                      setTutorInput(`Explain "${activeEntry.topic.title}" (${activeEntry.subject.name}) with a simple example`);
                      setView("tutor");
                    }}
                  >
                    <Icon name="tutor" size={16} /> Ask about this topic
                  </button>
                </div>
              </article>
            </div>
          </section>
        )}

        {/* ---------- QUIZ ---------- */}
        {view === "quiz" && (
          <section className="page narrow">
            <div className="section-head">
              <div>
                <h2>Quiz</h2>
                <p className="muted">One question at a time, instant feedback with explanations.</p>
              </div>
            </div>

            <label className="field-label" htmlFor="quizTopic">Topic</label>
            <select
              id="quizTopic"
              className="select-full"
              value={quizTopicId}
              onChange={(e) => startQuiz(e.target.value)}
            >
              {SUBJECTS.map((s) => (
                <optgroup key={s.id} label={`${s.name} (${s.code})`}>
                  {s.topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            {!quizDone && quizQuestion ? (
              <div className="card quiz-card">
                <div className="quiz-meta">
                  <span>
                    {quizEntry.subject.name} · {quizEntry.topic.title}
                  </span>
                  <span>
                    Q{quizIdx + 1}/{quizEntry.topic.quiz.length} · Score {quizScore}
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{ width: `${((quizIdx + (quizChosen !== null ? 1 : 0)) / quizEntry.topic.quiz.length) * 100}%` }}
                  />
                </div>
                <h3 className="quiz-q">{quizQuestion.q}</h3>
                <div className="options">
                  {quizQuestion.options.map((opt, i) => {
                    let cls = "option";
                    if (quizChosen !== null) {
                      if (i === quizQuestion.answer) cls += " correct";
                      else if (i === quizChosen) cls += " wrong";
                    }
                    return (
                      <button key={i} type="button" className={cls} onClick={() => answerQuiz(i)} disabled={quizChosen !== null}>
                        <span className="opt-letter">{"ABCD"[i]}</span> {opt}
                      </button>
                    );
                  })}
                </div>
                {quizChosen !== null && (
                  <div className={`feedback ${quizChosen === quizQuestion.answer ? "good" : "bad"}`}>
                    <strong>{quizChosen === quizQuestion.answer ? "Correct" : "Not quite"}</strong>{" "}
                    {quizQuestion.explanation}
                  </div>
                )}
                {quizChosen !== null && (
                  <button className="btn btn-primary" type="button" onClick={nextQuiz}>
                    {quizIdx + 1 >= quizEntry.topic.quiz.length ? "See results" : "Next question"}
                    <Icon name="arrow-right" size={16} />
                  </button>
                )}
              </div>
            ) : (
              <div className="card quiz-result">
                <div className="result-score">
                  <strong>{Math.round((quizScore / quizEntry.topic.quiz.length) * 100)}%</strong>
                  <span>your score</span>
                </div>
                <p className="eyebrow">QUIZ COMPLETE</p>
                <h3>
                  {quizScore} of {quizEntry.topic.quiz.length} correct
                </h3>
                <p className="muted">
                  Best score for “{quizEntry.topic.title}”: {quizBest[quizEntry.topic.id] ?? 0}%
                </p>
                <div className="lesson-actions center">
                  <button className="btn btn-primary" type="button" onClick={() => startQuiz(quizTopicId)}>
                    <Icon name="shuffle" size={15} /> Retry topic
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => {
                      setTutorInput(`I scored ${quizScore}/${quizEntry.topic.quiz.length} on ${quizEntry.topic.title}. Explain the topic again with different examples and common mistakes`);
                      setView("tutor");
                    }}
                  >
                    <Icon name="tutor" size={16} /> Review with tutor
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setView("learn")}>
                    Back to Learn
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ---------- FLASHCARDS ---------- */}
        {view === "cards" && (
          <section className="page narrow">
            <div className="section-head">
              <div>
                <h2>Flashcards</h2>
                <p className="muted">Tap a card to flip it. Mark what you know to track revision.</p>
              </div>
            </div>

            <div className="card-controls">
              <select
                className="select-inline"
                value={deckSubject}
                onChange={(e) => {
                  setDeckSubject(e.target.value);
                  resetDeck(e.target.value);
                }}
                aria-label="Deck subject"
              >
                <option value="all">All subjects</option>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <button className="btn btn-ghost btn-small" type="button" onClick={() => resetDeck(deckSubject, true)}>
                <Icon name="shuffle" size={15} /> Shuffle
              </button>
              <span className="muted">
                {deck.length ? `${cardIdx + 1} / ${deck.length}` : "0"} · known: {knownCount}
              </span>
            </div>

            {card ? (
              <>
                <button
                  type="button"
                  className={`flashcard ${flipped ? "flipped" : ""}`}
                  onClick={() => setFlipped((f) => !f)}
                  aria-label="Flip flashcard"
                >
                  <span className="fc-tag">{card.subject} · {card.topic}</span>
                  <span className="fc-body" key={flipped ? "back" : "front"}>{flipped ? card.back : card.front}</span>
                  <span className="fc-hint">{flipped ? "Click to see the question" : "Click to reveal the answer"}</span>
                </button>

                <div className="card-nav">
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setCardIdx((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                  >
                    <Icon name="arrow-left" size={16} /> Previous
                  </button>
                  <button
                    className={`btn ${knownCards[card.id] ? "btn-primary" : "btn-ghost"}`}
                    type="button"
                    onClick={() =>
                      setKnownCards((k) => ({ ...k, [card.id]: !k[card.id] }))
                    }
                  >
                    {knownCards[card.id] ? <><Icon name="check" size={15} /> Known</> : "Mark as known"}
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={cardIdx >= deck.length - 1}
                    onClick={() => {
                      setCardIdx((i) => Math.min(deck.length - 1, i + 1));
                      setFlipped(false);
                    }}
                  >
                    Next <Icon name="arrow-right" size={16} />
                  </button>
                </div>
              </>
            ) : (
              <p className="muted">No cards in this deck yet.</p>
            )}
          </section>
        )}

        {/* ---------- AI TUTOR ---------- */}
        {view === "tutor" && (
          <section className="page tutor-page">
            <div className="section-head">
              <div>
                <h2>AI Tutor</h2>
                <p className="muted">
                  {apiConfigured
                    ? `Fast: ${settings.fastModel} · Reasoning: ${settings.reasoningModel}${settings.deepMode ? " · Deep mode on" : ""}`
                    : "Offline knowledge-base mode — add a provider in Settings for full AI tutoring."}
                </p>
              </div>
              <span className={`api-pill ${apiConfigured ? "on" : ""}`}>
                <span className="status-dot" />
                {apiConfigured ? "AI connected" : "Offline"}
              </span>
            </div>

            <div className="quick-row">
              {[
                "Explain Pythagoras with an example",
                "How do I calculate percentage change?",
                "Solve step by step: a ladder 5m from a wall reaches 12m up — how long is it?",
                "Quiz me on fractions",
                "What's the difference between acids and alkalis?",
                "Explain Newton's second law simply",
              ].map((p) => (
                <button key={p} type="button" className="chip" onClick={() => sendQuestion(p)} disabled={tutorLoading}>
                  {p}
                </button>
              ))}
            </div>

            <div className="chat card">
              <div className="chat-scroll">
                {messages.map((m, i) => (
                  <div key={i} className={`msg-row ${m.role}`}>
                    <div className={`bubble ${m.role}`}>
                      {m.label && <div className="msg-label">{m.label}</div>}
                      <div className="msg-content">
                        {m.content.split("\n").map((line, j) => (
                          <p key={j}>{line || "\u00A0"}</p>
                        ))}
                      </div>
                      {m.steps && m.steps.length > 0 && (
                        <details className="steps">
                          <summary>How the agent answered ({m.layersUsed === 2 ? "2 layers" : m.layersUsed === 1 ? "Layer 1" : "offline"})</summary>
                          <ol>
                            {m.steps.map((s, j) => (
                              <li key={j}>{s}</li>
                            ))}
                            {m.sources && m.sources.length > 0 && (
                              <li>Sources: {m.sources.slice(0, 3).join(" · ")}</li>
                            )}
                          </ol>
                        </details>
                      )}
                    </div>
                  </div>
                ))}
                {tutorLoading && (
                  <div className="msg-row assistant">
                    <div className="bubble assistant typing">
                      <span className="dots"><span /><span /><span /></span> TutorTwin is thinking…
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form
                className="chat-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion();
                }}
              >
                <input
                  type="text"
                  value={tutorInput}
                  onChange={(e) => setTutorInput(e.target.value)}
                  placeholder={
                    apiConfigured
                      ? "Ask anything — maths problem, science concept, essay help…"
                      : "Ask about a topic (offline): e.g. Pythagoras, fractions, acids…"
                  }
                  aria-label="Ask the tutor"
                />
                <button className="btn btn-primary" type="submit" disabled={tutorLoading || !tutorInput.trim()}>
                  Send <Icon name="send" size={15} />
                </button>
              </form>
            </div>
            <p className="muted small-note">
              Hard, multi-step questions are auto-routed: the fast model drafts an answer, then the
              reasoning model verifies and teaches it step by step. Enable Deep Mode in Settings to
              always use both layers.
            </p>
          </section>
        )}

        {/* ---------- LIBRARY ---------- */}
        {view === "library" && (
          <section className="page">
            <div className="section-head">
              <div>
                <h2>Library</h2>
                <p className="muted">
                  Import past papers or notes as plain text. They are chunked and indexed in your
                  browser, so the tutor can retrieve relevant passages when answering.
                </p>
              </div>
            </div>

            <div className="stat-row three">
              <div className="stat card"><strong>{docs.length}</strong><span>Documents imported</span></div>
              <div className="stat card"><strong>{chunkCount}</strong><span>Chunks indexed</span></div>
              <div className="stat card"><strong>{allChunks.length}</strong><span>Total searchable chunks*</span></div>
            </div>
            <p className="muted small-note">* includes the 25 built-in curriculum lessons.</p>

            <div className="card panel-block">
              <h3>Import a paper</h3>
              <div className="import-row">
                <button className="btn btn-primary" type="button" onClick={() => fileRef.current?.click()}>
                  <Icon name="file" size={16} /> Choose text files
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,.md,.text"
                  multiple
                  hidden
                  onChange={(e) => onFiles(e.target.files)}
                />
                <span className="muted">.txt, .md or .text — or paste text below</span>
              </div>
              <input
                type="text"
                className="input-full"
                placeholder="Title — e.g. IGCSE Physics 0625 Paper 2 (2023) notes"
                value={importTitle}
                onChange={(e) => setImportTitle(e.target.value)}
                aria-label="Document title"
              />
              <textarea
                className="textarea-full"
                rows={6}
                placeholder="Paste paper text / your notes here… The tutor will retrieve from it when you ask questions."
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                aria-label="Document text"
              />
              <button
                className="btn btn-ghost"
                type="button"
                disabled={!importText.trim()}
                onClick={() => {
                  addDoc(importTitle, importText);
                  setImportTitle("");
                  setImportText("");
                }}
              >
                Index this text <Icon name="arrow-right" size={16} />
              </button>

              {docs.length > 0 && (
                <ul className="doc-list">
                  {docs.map((d) => (
                    <li key={d.id} className="doc-item">
                      <div>
                        <strong>{d.title}</strong>
                        <small>
                          {d.chunks.length} chunks · {(d.chars / 1000).toFixed(1)}k chars ·{" "}
                          {new Date(d.addedAt).toLocaleDateString("en-GB")}
                        </small>
                      </div>
                      <button
                        className="btn btn-ghost btn-small danger"
                        type="button"
                        onClick={() => setDocs((prev) => prev.filter((x) => x.id !== d.id))}
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card panel-block">
              <h3>Test retrieval (no API needed)</h3>
              <p className="muted">Type a question — see exactly which chunks the tutor would receive as context.</p>
              <input
                type="text"
                className="input-full"
                placeholder="e.g. Newton's second law…"
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                aria-label="Test retrieval"
              />
              {libSearch.trim() && (
                <div className="retrieval-results">
                  {libHits.length === 0 ? (
                    <p className="muted">No chunks matched. Import a paper on this topic, or try different keywords.</p>
                  ) : (
                    libHits.map((h, i) => (
                      <div key={i} className="retrieval-item">
                        <strong>#{i + 1} {h.chunk.sourceTitle}</strong>
                        <small>score {h.score.toFixed(1)}</small>
                        <p>{h.chunk.text.slice(0, 300)}{h.chunk.text.length > 300 ? "…" : ""}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="card panel-block">
              <h3>From prototype to platform</h3>
              <ol className="roadmap">
                <li><strong>Now (web MVP):</strong> curriculum, quizzes, flashcards and browser-based retrieval — no install required.</li>
                <li><strong>Online platform:</strong> deploy the web app with accounts, cloud sync, semantic search and a secure AI proxy.</li>
                <li><strong>Later (mobile):</strong> package the same product with Capacitor for Android distribution.</li>
                <li><strong>Optional:</strong> fine-tune a small model on original Q&amp;A distilled from the reasoning layer once usage justifies it.</li>
              </ol>
            </div>
          </section>
        )}

        {/* ---------- SETTINGS ---------- */}
        {view === "settings" && (
          <section className="page narrow">
            <div className="section-head">
              <div>
                <h2>Settings</h2>
                <p className="muted">Connect any OpenAI-compatible provider for the two-layer tutor.</p>
              </div>
            </div>

            <div className="card panel-block">
              <h3>AI provider and models</h3>
              <label className="field-label" htmlFor="provider">Provider preset</label>
              <select id="provider" className="select-full" value={settings.providerId} onChange={(e) => applyPreset(e.target.value)}>
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <p className="muted small-note">
                {PROVIDERS.find((p) => p.id === settings.providerId)?.hint}
              </p>

              <label className="field-label" htmlFor="baseUrl">Base URL</label>
              <input
                id="baseUrl"
                className="input-full"
                type="url"
                value={settings.baseUrl}
                onChange={(e) => setSettings((s) => ({ ...s, baseUrl: e.target.value }))}
              />

              <label className="field-label" htmlFor="apiKey">API key</label>
              <input
                id="apiKey"
                className="input-full"
                type="password"
                autoComplete="off"
                placeholder="sk-… (stored only on this device)"
                value={settings.apiKey}
                onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
              />
              <p className="muted small-note">
                Your key is stored in this browser and sent only to your chosen provider.
                For a public online launch, move provider calls behind a server-side proxy and never
                ship a shared key in client code.
              </p>

              <div className="two-col">
                <div>
                  <label className="field-label" htmlFor="fastModel">Layer 1 · fast model</label>
                  <input
                    id="fastModel"
                    className="input-full"
                    value={settings.fastModel}
                    onChange={(e) => setSettings((s) => ({ ...s, fastModel: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="reasoningModel">Layer 2 · reasoning model</label>
                  <input
                    id="reasoningModel"
                    className="input-full"
                    value={settings.reasoningModel}
                    onChange={(e) => setSettings((s) => ({ ...s, reasoningModel: e.target.value }))}
                  />
                </div>
              </div>

              <label className="switch-row">
                <input
                  type="checkbox"
                  checked={settings.deepMode}
                  onChange={(e) => setSettings((s) => ({ ...s, deepMode: e.target.checked }))}
                />
                <span>
                  <strong>Deep Mode</strong> — always use both layers (best answers, higher cost)
                </span>
              </label>

              <div className="lesson-actions">
                <button className="btn btn-primary" type="button" onClick={runTest} disabled={testing}>
                  {testing ? "Testing…" : "Test connection"}
                </button>
                <span className={`api-pill ${apiConfigured ? "on" : ""}`}>
                  <span className="status-dot" />
                  {apiConfigured ? "Provider configured" : "Offline tutor active"}
                </span>
              </div>
              {testResult && <p className="test-result">{testResult}</p>}
            </div>

            <div className="card panel-block">
              <h3>Mobile app — later</h3>
              <p className="muted">
                The web product comes first. When you are ready for Android, the Capacitor
                configuration is already in place and the web build can be wrapped without a rewrite.
              </p>
              <pre className="code-block">{`npm install
npm run cap:add-android   # once
npm run cap:sync          # build web + sync into Android
npm run cap:open          # Android Studio → Build APK`}</pre>
              <p className="muted small-note">
                Building the APK requires Android Studio on your machine; the online app can be
                deployed and used independently.
              </p>
            </div>

            <div className="card panel-block danger-zone">
              <h3>Data</h3>
              <p className="muted">All progress, imported papers and settings live on this device (localStorage).</p>
              <button className="btn btn-ghost danger" type="button" onClick={clearAllData}>
                Delete all local data
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Bottom nav (mobile web) */}
      <nav className="bottom-nav" aria-label="Main">
        {NAV.map((n) => (
          <button
            key={n.id}
            type="button"
            className={`bottom-item ${view === n.id ? "active" : ""}`}
            onClick={() => setView(n.id)}
          >
            <span className="bottom-icon" aria-hidden="true"><Icon name={n.icon} size={20} /></span>
            <span>{n.id === "tutor" ? "Tutor" : n.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
