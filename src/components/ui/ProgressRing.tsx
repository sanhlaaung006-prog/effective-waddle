import type { CSSProperties } from "react";

export function ProgressRing({
  value,
  size = 132,
  strokeWidth = 9,
  label = "complete",
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const safeValue = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safeValue / 100) * circumference;

  return (
    <div
      className="progress-ring"
      style={{ "--ring-size": `${size}px` } as CSSProperties}
      role="img"
      aria-label={`${safeValue}% ${label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          className="progress-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
        />
        <circle
          className="progress-ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="progress-ring-label">
        <strong>{safeValue}<small>%</small></strong>
        <span>{label}</span>
      </span>
    </div>
  );
}