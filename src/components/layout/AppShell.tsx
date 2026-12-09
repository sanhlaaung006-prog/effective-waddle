import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useStudyData } from "../../state/StudyDataContext";
import { useTheme } from "../../state/ThemeContext";
import { Icon } from "../ui/Icon";
import { CommandMenu } from "./CommandMenu";
import { OrbitalNav } from "./OrbitalNav";
import {
  activeNavItem,
  MOBILE_NAV_ITEMS,
  NAV_GROUPS,
  SETTINGS_NAV_ITEM,
} from "./navigation";

export function AppShell({ children }: { children: ReactNode }) {
  const { online } = useStudyData();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const active = activeNavItem(location.pathname);
  const [commandOpen, setCommandOpen] = useState(false);
  const immersive = location.pathname === "/tutor";
  const lessonFocus = /^\/learn\/[^/]+\/?$/.test(location.pathname);
  const hideChrome = immersive || lessonFocus;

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

  function renderMobileLink(item: (typeof MOBILE_NAV_ITEMS)[number]) {
    const isActive = item.to === active.to;
    return (
      <Link
        key={item.to}
        to={item.to}
        className={isActive ? "active" : ""}
        aria-current={isActive ? "page" : undefined}
      >
        <Icon name={item.icon} size={19} />
        <span>{item.shortLabel ?? item.label}</span>
      </Link>
    );
  }

  return (
    <div className={`app-shell ${immersive ? "immersive" : ""} ${lessonFocus ? "lesson-mode" : ""}`}>
      <a className="skip-link" href="#main-content">Skip to study content</a>

      {!hideChrome && (
        <aside className="app-sidebar" aria-label="Primary navigation">
          <Link to="/" className="sidebar-brand" aria-label="OpenStart home">
            <span className="brand-mark"><Icon name="book" size={19} /></span>
            <span className="brand-copy">
              <strong>OpenStart</strong>
              <small>Open learning, your way</small>
            </span>
          </Link>

          <nav className="sidebar-nav">
            {NAV_GROUPS.map((group) => (
              <div className="sidebar-group" key={group.label}>
                <span className="sidebar-group-label">{group.label}</span>
                <div className="sidebar-group-links">
                  {group.items.map((item) => {
                    const isActive = item.to === active.to;
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={`sidebar-link ${isActive ? "active" : ""}`}
                        aria-current={isActive ? "page" : undefined}
                      >
                        <Icon name={item.icon} size={17} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <Link
              to={SETTINGS_NAV_ITEM.to}
              className={`sidebar-link ${active.to === SETTINGS_NAV_ITEM.to ? "active" : ""}`}
              aria-current={active.to === SETTINGS_NAV_ITEM.to ? "page" : undefined}
            >
              <Icon name={SETTINGS_NAV_ITEM.icon} size={17} />
              <span>{SETTINGS_NAV_ITEM.label}</span>
            </Link>
            <div className={`sidebar-status ${online ? "online" : ""}`}>
              <span className="status-dot" aria-hidden="true" />
              <span>
                <strong>{online ? "Online" : "Offline"}</strong>
                <small>{online ? "Progress saved on this device" : "Local study still available"}</small>
              </span>
            </div>
          </div>
        </aside>
      )}

      <div className="app-workspace">
        {!hideChrome && (
          <header className="topbar">
            <div className="topbar-leading">
              <Link to="/" className="mobile-brand" aria-label="OpenStart home">
                <span className="brand-mark"><Icon name="book" size={17} /></span>
                <strong>OpenStart</strong>
              </Link>
              <div className="breadcrumb" aria-label={`Current section: ${active.label}`}>
                <span>Workspace</span>
                <Icon name="chevron-right" size={13} />
                <strong>{active.label}</strong>
              </div>
            </div>

            <div className="topbar-actions">
              <button
                className="command-trigger"
                type="button"
                onClick={() => setCommandOpen(true)}
                aria-label="Search readings, courses and screens"
                aria-keyshortcuts="Meta+K Control+K"
              >
                <Icon name="search" size={15} />
                <span>Search courses or jump to…</span>
                <kbd>⌘K</kbd>
              </button>
              <button
                className="icon-button theme-button"
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
                title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              >
                <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
              </button>
              <button
                className="btn btn-small btn-secondary ai-launch"
                type="button"
                onClick={() => navigate("/tutor")}
                aria-label="Open Caveman tutor"
              >
                <Icon name="tutor" size={15} />
                <span>Ask Caveman</span>
              </button>
              <span className={`mobile-connection ${online ? "online" : ""}`} title={online ? "Online" : "Offline"}>
                <span className="status-dot" aria-hidden="true" />
              </span>
            </div>
          </header>
        )}

        <main
          id="main-content"
          className={immersive ? "main-immersive" : lessonFocus ? "main-lesson-focus" : "main"}
        >
          <div className="route-stage" key={location.pathname}>{children}</div>
        </main>
      </div>

      {!hideChrome && (
        <>
          <nav className="mobile-tabbar" aria-label="Primary mobile navigation">
            {MOBILE_NAV_ITEMS.slice(0, 2).map(renderMobileLink)}
            <span className="mobile-tabbar-spacer" aria-hidden="true" />
            {MOBILE_NAV_ITEMS.slice(2).map(renderMobileLink)}
          </nav>
          <OrbitalNav />
        </>
      )}
      <CommandMenu open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
