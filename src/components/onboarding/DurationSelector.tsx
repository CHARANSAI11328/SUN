"use client";
import { useState } from "react";
import { formatDuration } from "../../lib/onboarding/time";

export function DurationSelector({
  id,
  label,
  presets,
  value,
  min,
  max,
  step = 5,
  onChange,
  hint,
  error,
}: {
  id: string;
  label: string;
  presets: number[];
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (minutes: number) => void;
  hint?: string;
  error?: string;
}) {
  const isPreset = presets.includes(value);
  const [customOpen, setCustomOpen] = useState(!isPreset);

  return (
    <div className="ob-field ob-field--full">
      <div className="ob-label">
        <span>{label}</span>
        <span className="ob-label-tag">{formatDuration(value)}</span>
      </div>
      <div className="ob-chip-row" role="group" aria-label={label}>
        {presets.map((mins) => (
          <button
            key={mins}
            type="button"
            className="ob-chip"
            aria-pressed={!customOpen && value === mins}
            onClick={() => {
              setCustomOpen(false);
              onChange(mins);
            }}
          >
            {formatDuration(mins)}
          </button>
        ))}
        <button
          type="button"
          className="ob-chip"
          aria-pressed={customOpen}
          onClick={() => setCustomOpen(true)}
        >
          Custom
        </button>
      </div>
      {customOpen && (
        <div className="ob-time-wrap" style={{ marginTop: 4 }}>
          <input
            id={id}
            type="number"
            className="ob-input"
            style={{ maxWidth: 160 }}
            min={min}
            max={max}
            step={step}
            value={Number.isFinite(value) ? value : ""}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed)) {
                onChange(parsed);
              }
            }}
          />
          <span className="ob-time-badge">minutes ({min}–{max})</span>
        </div>
      )}
      {hint && !error && <p className="ob-hint">{hint}</p>}
      {error && (
        <p role="alert" className="ob-error-inline">
          {error}
        </p>
      )}
    </div>
  );
}
