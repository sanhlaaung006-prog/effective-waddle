import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "../ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";
import { OrbitalNav } from "./OrbitalNav";
import { activeNavItem } from "./navigation";
import { CommandMenu } from "./CommandMenu";

export function AppShell({ children }: { children: ReactNode }) {
  const { online, connectionName } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const active = activeNavItem(location.pathname);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to study content</a>

      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label="TutorTwin home">
            <span className="brand-mark"><Icon name="book" size={20} /></span>
            <span className="brand-copy">
              <strong>TutorTwin</strong>
              <small>Learn at your pace</small>
            </span>
          </Link>

          <div className="topbar-context" aria-label={`Current section: ${active.label}`}>
            <strong>{active.label}</strong>
            <span>GED + IGCSE</span>
          </div>

          <div className="topbar-actions">
            <button
              className="command-trigger"
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Search topics and screens"
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Icon name="search" size={15} />
              <span>Search topics</span>
              <kbd>⌘K</kbd>
            </button>
            <span className={`connection-pill ${online ? "online" : ""}`} title={connectionName}>
              <span className="status-dot" />
              <span>{online ? "Online" : "Offline"}</span>
            </span>
            <button
              className="theme-button"
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
              <span>{theme === "dark" ? "Light" : "Dark"}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="main">{children}</main>
      <OrbitalNav />
      <CommandMenu open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}