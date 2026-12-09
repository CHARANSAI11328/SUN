"use client";
import type { ReactNode } from "react";

export function PreferenceCard({
  title,
  description,
  icon,
  selected,
  onClick,
  fullWidth = false,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  selected: boolean;
  onClick: () => void;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="button"
      className={`ob-pref-card ${fullWidth ? "ob-field--full" : ""}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {icon && <span className="ob-pref-icon">{icon}</span>}
      <span>
        <span className="ob-pref-title">{title}</span>
        {description && <span className="ob-pref-desc">{description}</span>}
      </span>
    </button>
  );
}
