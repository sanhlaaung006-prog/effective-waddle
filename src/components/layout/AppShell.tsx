import { useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Icon, type IconName } from "../ui/Icon";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";

const NAV: { to: string; label: string; mobileLabel?: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/learn", label: "Learn", icon: "book" },
  { to: "/quiz", label: "Quiz", icon: "quiz" },
  { to: "/cards", label: "Cards", icon: "cards" },
  { to: "/tutor", label: "AI Tutor", mobileLabel: "Tutor", icon: "tutor" },
  { to: "/library", label: "Library", icon: "library" },
  { to: "/settings", label: "Settings", icon: "settings" },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { online, connectionName } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="TutorTwin home">
          <span className="brand-mark"><Icon name="book" size={21} /></span>
          <span>
            <strong>TutorTwin</strong>
            <span>GED &amp; IGCSE study</span>
          </span>
        </Link>

        <nav className="nav" aria-label="Main navigation">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
            >
              <Icon name={item.icon} size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="side-footer">
          <div className="side-status">
            <span className={`status-dot ${online ? "on" : ""}`} />
            <span>
              {online ? "Tutor online" : "Offline tutor"}
              <small>{connectionName}</small>
            </span>
          </div>
          <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
            <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="mobile-bar">
          <Link to="/" className="mobile-brand" aria-label="TutorTwin home">
            <span className="brand-mark small"><Icon name="book" size={18} /></span>
            <strong>TutorTwin</strong>
          </Link>
          <div className="mobile-actions">
            <span className={`api-pill ${online ? "on" : ""}`}>
              <span className="status-dot" />
              {online ? "Online" : "Offline"}
            </span>
            <button className="icon-button" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
            </button>
          </div>
        </header>
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `bottom-item ${isActive ? "active" : ""}`}
          >
            <span className="bottom-icon"><Icon name={item.icon} size={20} /></span>
            <span>{item.mobileLabel ?? item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
