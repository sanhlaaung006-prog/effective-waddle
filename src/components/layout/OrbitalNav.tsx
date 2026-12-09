import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../ui/Icon";
import { activeNavItem, NAV_ITEMS } from "./navigation";

const HOLD_MS = 190;
const ARC_START = 190;
const ARC_END = 350;
// Lift the destination arc clear of the persistent mobile tab bar. The orb
// itself remains anchored under the user's finger while the arc opens above it.
const ORBIT_LIFT = 48;

interface PressState {
  pointerId: number;
  startX: number;
  startY: number;
  held: boolean;
  timer: number;
}

function angularDistance(a: number, b: number): number {
  return Math.abs(((a - b + 540) % 360) - 180);
}

/**
 * Hold the orb to reveal destinations, then sweep toward one and release.
 * A normal tap and keyboard navigation remain available as accessible fallbacks.
 */
export function OrbitalNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const active = activeNavItem(location.pathname);
  const [open, setOpen] = useState(false);
  const [sweep, setSweep] = useState<number | null>(null);
  const [radius, setRadius] = useState(170);
  const orbRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<PressState | null>(null);
  const sweepRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const angles = NAV_ITEMS.map(
    (_, index) => ARC_START + ((ARC_END - ARC_START) * index) / (NAV_ITEMS.length - 1)
  );

  function updateSweep(index: number | null) {
    sweepRef.current = index;
    setSweep(index);
  }

  function closeMenu() {
    setOpen(false);
    updateSweep(null);
  }

  function goTo(index: number) {
    const destination = NAV_ITEMS[index];
    if (!destination) return;
    closeMenu();
    navigate(destination.to);
  }

  useEffect(() => {
    closeMenu();
    // Route changes should always dismiss the transient navigation surface.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    const updateRadius = () => {
      const width = window.innerWidth;
      // Keep neighbouring circular targets separated and inside the viewport.
      // Compact handsets use smaller targets, so they can use a tighter arc.
      const ideal = width <= 380 ? 130 : width <= 580 ? 158 : 182;
      const horizontalRoom = Math.max(112, width / 2 - (width <= 380 ? 22 : 30));
      setRadius(Math.min(ideal, horizontalRoom));
    };
    updateRadius();
    window.addEventListener("resize", updateRadius);
    return () => {
      window.removeEventListener("resize", updateRadius);
      if (pressRef.current) window.clearTimeout(pressRef.current.timer);
    };
  }, []);

  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    const timer = window.setTimeout(() => {
      const press = pressRef.current;
      if (!press) return;
      press.held = true;
      setOpen(true);
      updateSweep(null);
      if (event.pointerType === "touch" && "vibrate" in navigator) navigator.vibrate(8);
    }, HOLD_MS);

    pressRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      held: false,
      timer,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;

    const dx = event.clientX - press.startX;
    const dy = event.clientY - press.startY;
    const travel = Math.hypot(dx, dy);

    // The orb stays anchored while pressed; only the destination arc responds.
    if (!press.held || travel < 22) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const fromCenterX = event.clientX - (rect.left + rect.width / 2);
    const fromCenterY = event.clientY - (rect.top + rect.height / 2);
    if (fromCenterY > 16) {
      updateSweep(null);
      return;
    }

    let angle = (Math.atan2(fromCenterY, fromCenterX) * 180) / Math.PI;
    if (angle < 0) angle += 360;

    // Targets are lifted above the tab bar, so derive their angular positions
    // from the rendered geometry rather than assuming they circle the orb.
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const destinations = menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [];
    let nearest: number | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    destinations.forEach((destination, index) => {
      const target = destination.getBoundingClientRect();
      let targetAngle = (Math.atan2(
        target.top + target.height / 2 - centerY,
        target.left + target.width / 2 - centerX
      ) * 180) / Math.PI;
      if (targetAngle < 0) targetAngle += 360;
      const distance = angularDistance(angle, targetAngle);
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    updateSweep(nearestDistance <= 30 ? nearest : null);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const press = pressRef.current;
    if (!press || press.pointerId !== event.pointerId) return;
    window.clearTimeout(press.timer);
    pressRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (press.held) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 400);
      const selected = sweepRef.current;
      if (selected !== null) goTo(selected);
      else setOpen(true);
    } else {
      updateSweep(null);
    }
  }

  function onPointerCancel() {
    if (pressRef.current) window.clearTimeout(pressRef.current.timer);
    pressRef.current = null;
    closeMenu();
  }

  function onOrbClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    updateSweep(null);
    const next = !open;
    setOpen(next);
    // Keyboard activation moves focus into the menu; pointer activation stays lightweight.
    if (next && event.detail === 0) requestAnimationFrame(() => focusDestination(0));
  }

  function focusDestination(index: number) {
    const buttons = menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]");
    buttons?.[index]?.focus();
  }

  return (
    <>
      {open && <button className="orb-scrim" type="button" aria-label="Close navigation" onClick={closeMenu} />}
      <div
        className={`orb-nav ${open ? "open" : ""}`}
        style={{
          "--orbit-radius": `${radius}px`,
          "--orbit-lift": `${ORBIT_LIFT}px`,
        } as CSSProperties}
      >
        {open && (
          <div className="orb-hint" role="status">
            {sweep === null ? "Sweep to a destination" : NAV_ITEMS[sweep].label}
          </div>
        )}
        <div
          id="orb-navigation-menu"
          ref={menuRef}
          className="orb-menu"
          role="menu"
          aria-label="Study destinations"
          aria-hidden={!open}
        >
        {NAV_ITEMS.map((item, index) => {
          const radians = (angles[index] * Math.PI) / 180;
          const style = {
            "--x": `${Math.cos(radians) * radius}px`,
            "--y": `${Math.sin(radians) * radius - ORBIT_LIFT}px`,
            "--delay": `${index * 22}ms`,
          } as CSSProperties;
          const isActive = item.to === active.to;
          return (
            <button
              key={item.to}
              type="button"
              role="menuitem"
              tabIndex={open ? 0 : -1}
              className={`orb-destination ${isActive ? "active" : ""} ${sweep === index ? "swept" : ""}`}
              style={style}
              onClick={() => goTo(index)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  closeMenu();
                  orbRef.current?.focus();
                } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                  event.preventDefault();
                  focusDestination((index + 1) % NAV_ITEMS.length);
                } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                  event.preventDefault();
                  focusDestination((index - 1 + NAV_ITEMS.length) % NAV_ITEMS.length);
                }
              }}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon name={item.icon} size={19} />
              <span>{item.shortLabel ?? item.label}</span>
            </button>
          );
        })}
      </div>

      <button
        ref={orbRef}
        type="button"
        className="orb-button"
        aria-label="More destinations. Hold and sweep, or tap to open navigation."
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="orb-navigation-menu"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClick={onOrbClick}
        onKeyDown={(event) => {
          if (event.key === "Escape") closeMenu();
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            requestAnimationFrame(() => focusDestination(0));
          }
        }}
      >
        <span className="orb-surface">
          <Icon name={active.icon} size={24} />
        </span>
      </button>
        {!open && <span className="orb-caption">More</span>}
      </div>
    </>
  );
}