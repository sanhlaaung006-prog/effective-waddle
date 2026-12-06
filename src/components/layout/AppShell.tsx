import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { Icon } from "../ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";
import { OrbitalNav } from "./OrbitalNav";
import { activeNavItem } from "./navigation";

export function AppShell({ children }: { children: ReactNode }) {
  const { online, connectionName } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const active = activeNavItem(location.pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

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
    </div>
  );
}