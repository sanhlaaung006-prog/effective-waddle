import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";
import { Icon } from "../ui/Icon";
import { CommandMenu } from "./CommandMenu";
import { OrbitalNav } from "./OrbitalNav";
import { activeNavItem } from "./navigation";

export function AppShell({ children }: { children: ReactNode }) {
  const { online, connectionName } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const active = activeNavItem(location.pathname);
  const [commandOpen, setCommandOpen] = useState(false);
  const immersive = location.pathname === "/tutor";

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
    <div className={`app-shell ${immersive ? "immersive" : ""}`}>
      <a className="skip-link" href="#main-content">Skip to study content</a>

      {!immersive && (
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
                className="theme-button"
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} size={14} />
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </button>
              <button
                className="ai-launch"
                type="button"
                onClick={() => navigate("/tutor")}
                aria-label="Open full-screen AI chat"
              >
                <Icon name="tutor" size={16} />
                <span>AI chat</span>
              </button>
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
            </div>
          </div>
        </header>
      )}

      <main id="main-content" className={immersive ? "main-immersive" : "main"}>{children}</main>
      {!immersive && <OrbitalNav />}
      <CommandMenu open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
