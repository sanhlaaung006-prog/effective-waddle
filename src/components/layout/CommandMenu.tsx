import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ALL_TOPICS } from "../../data/curriculum";
import { Icon, SubjectIcon, type IconName } from "../ui/Icon";

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
}

type Result =
  | { id: string; kind: "action"; title: string; subtitle: string; icon: IconName; to: string }
  | { id: string; kind: "topic"; title: string; subtitle: string; icon: string; to: string };

const ACTIONS: Extract<Result, { kind: "action" }>[] = [
  { id: "action-learn", kind: "action", title: "Browse subjects", subtitle: "Learn", icon: "book", to: "/learn" },
  { id: "action-quiz", kind: "action", title: "Take a quick quiz", subtitle: "Practice", icon: "quiz", to: "/quiz" },
  { id: "action-cards", kind: "action", title: "Review flashcards", subtitle: "Review", icon: "cards", to: "/cards" },
  { id: "action-revision", kind: "action", title: "Open spaced revision", subtitle: "Memory", icon: "clock", to: "/revision" },
  { id: "action-mistakes", kind: "action", title: "Open mistake notebook", subtitle: "Practice", icon: "x", to: "/mistakes" },
  { id: "action-exam", kind: "action", title: "Start a mock examination", subtitle: "Exam", icon: "file", to: "/exam" },
  { id: "action-analytics", kind: "action", title: "View learning analytics", subtitle: "Mastery", icon: "chart", to: "/analytics" },
  { id: "action-tutor", kind: "action", title: "Ask the AI tutor", subtitle: "Tutor", icon: "tutor", to: "/tutor" },
  { id: "action-library", kind: "action", title: "Open your library", subtitle: "Notes", icon: "library", to: "/library" },
  { id: "action-characters", kind: "action", title: "Meet the study crew", subtitle: "Characters", icon: "users", to: "/characters" },
  { id: "action-settings", kind: "action", title: "Open settings", subtitle: "Preferences", icon: "settings", to: "/settings" },
];

export function CommandMenu({ open, onClose }: CommandMenuProps) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo<Result[]>(() => {
    const needle = query.trim().toLowerCase();
    const actions = ACTIONS.filter((action) =>
      !needle || `${action.title} ${action.subtitle}`.toLowerCase().includes(needle)
    );
    const topics = ALL_TOPICS.filter(({ subject, topic }) =>
      !needle || `${topic.title} ${subject.name} ${subject.board} ${subject.code}`.toLowerCase().includes(needle)
    )
      .slice(0, needle ? 9 : 5)
      .map(({ subject, topic }) => ({
        id: `topic-${topic.id}`,
        kind: "topic" as const,
        title: topic.title,
        subtitle: `${subject.name} · ${subject.board}`,
        icon: subject.icon,
        to: `/learn/${topic.id}`,
      }));
    return [...actions, ...topics];
  }, [query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  function goTo(result: Result) {
    onClose();
    navigate(result.to);
  }

  return (
    <dialog
      ref={dialogRef}
      className="command-dialog"
      aria-label="Search and quick navigation"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveIndex((current) => Math.min(results.length - 1, current + 1));
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveIndex((current) => Math.max(0, current - 1));
} else if (event.key === "Enter" && results[activeIndex] && event.target === inputRef.current) {
          event.preventDefault();
          goTo(results[activeIndex]);
        }
      }}
    >
      <div className="command-search">
        <Icon name="search" size={19} />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search topics or jump to a screen…"
          aria-label="Search topics and screens"
          aria-controls="command-results"
          aria-activedescendant={results[activeIndex] ? `command-${results[activeIndex].id}` : undefined}
        />
        <kbd>esc</kbd>
      </div>

      <div id="command-results" className="command-results" role="listbox" aria-label="Search results">
        {results.length === 0 ? (
          <div className="command-empty">
            <strong>No matches</strong>
            <span>Try a topic like “fractions” or “electricity”.</span>
          </div>
        ) : (
          results.map((result, index) => (
            <button
              id={`command-${result.id}`}
              key={result.id}
              type="button"
              role="option"
              aria-selected={activeIndex === index}
              className={`command-result ${activeIndex === index ? "active" : ""}`}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => goTo(result)}
            >
              <span className={`command-result-icon ${result.kind}`}>
                {result.kind === "topic" ? <SubjectIcon name={result.icon} size={17} /> : <Icon name={result.icon} size={17} />}
              </span>
              <span className="command-result-copy">
                <strong>{result.title}</strong>
                <small>{result.subtitle}</small>
              </span>
              <span className="command-result-kind">{result.kind === "topic" ? "Lesson" : "Go"}</span>
              <Icon name="arrow-right" size={14} />
            </button>
          ))
        )}
      </div>

      <footer className="command-footer">
        <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
        <span><kbd>↵</kbd> to open</span>
        <span><kbd>esc</kbd> to close</span>
      </footer>
    </dialog>
  );
}
