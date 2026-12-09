import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ALL_TOPICS } from "../../data/curriculum";
import { Icon, SubjectIcon, type IconName } from "../ui/Icon";
import { useLiveCatalog } from "../../features/catalog/useLiveCatalog";

interface CommandMenuProps {
  open: boolean;
  onClose: () => void;
}

type Result =
  | { id: string; kind: "action"; title: string; subtitle: string; icon: IconName; to: string }
  | { id: string; kind: "topic"; title: string; subtitle: string; icon: string; to: string }
  | { id: string; kind: "course"; title: string; subtitle: string; icon: IconName; to: string };

const ACTIONS: Extract<Result, { kind: "action" }>[] = [
  { id: "action-discover", kind: "action", title: "Discover open courses", subtitle: "MIT, Harvard, Yale, Stanford", icon: "globe", to: "/discover" },
  { id: "action-path", kind: "action", title: "Open my learning path", subtitle: "Saved courses", icon: "bookmark", to: "/my-path" },
  { id: "action-read", kind: "action", title: "Read MIT OpenCourseWare", subtitle: "Long-form university text", icon: "book", to: "/read" },
  { id: "action-learn", kind: "action", title: "Read foundation textbooks", subtitle: "Long-form guided reading", icon: "library", to: "/learn" },
  { id: "action-sources", kind: "action", title: "Check live source status", subtitle: "Open data", icon: "globe", to: "/sources" },
  { id: "action-tutor", kind: "action", title: "Ask the AI tutor", subtitle: "Study support", icon: "tutor", to: "/tutor" },
  { id: "action-library", kind: "action", title: "Open your library", subtitle: "Notes and documents", icon: "library", to: "/library" },
  { id: "action-settings", kind: "action", title: "Open settings", subtitle: "Preferences", icon: "settings", to: "/settings" },
];

export function CommandMenu({ open, onClose }: CommandMenuProps) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const { payload } = useLiveCatalog();

  const results = useMemo<Result[]>(() => {
    const needle = query.trim().toLowerCase();
    const actions = ACTIONS.filter((action) =>
      !needle || `${action.title} ${action.subtitle}`.toLowerCase().includes(needle)
    );
    const topics = ALL_TOPICS.filter(({ subject, topic }) =>
      !needle || `${topic.title} ${subject.name}`.toLowerCase().includes(needle)
    )
      .slice(0, needle ? 9 : 5)
      .map(({ subject, topic }) => ({
        id: `topic-${topic.id}`,
        kind: "topic" as const,
        title: topic.title,
        subtitle: `${subject.name} · Reading chapter`,
        icon: subject.icon,
        to: `/learn/${topic.id}`,
      }));
    const courses = (payload?.courses ?? []).filter((course) =>
      !needle || `${course.title} ${course.provider} ${course.subject} ${course.topics.join(" ")}`.toLowerCase().includes(needle)
    ).slice(0, needle ? 6 : 4).map((course) => ({
      id: `course-${course.id}`,
      kind: "course" as const,
      title: course.title,
      subtitle: `${course.providerShort} · ${course.subject}`,
      icon: "globe" as const,
      to: `/course/${course.id}`,
    }));
    return [...actions, ...courses, ...topics];
  }, [payload?.courses, query]);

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
          placeholder="Search readings or jump to a screen…"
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
            <span>Try “calculus”, “Python” or “reading”.</span>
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
              <span className="command-result-kind">{result.kind === "topic" ? "Lesson" : result.kind === "course" ? "Course" : "Go"}</span>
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
