"use client";
import { X } from "lucide-react";
import { formatTime12Hour } from "../../lib/onboarding/time";

export function TimePicker({
  id,
  value,
  onChange,
  required = false,
  optionalClear = false,
  invalid = false,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  optionalClear?: boolean;
  invalid?: boolean;
}) {
  return (
    <div className="ob-time-wrap">
      <input
        id={id}
        type="time"
        className="ob-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        aria-invalid={invalid || undefined}
      />
      {value && <span className="ob-time-badge">{formatTime12Hour(value)}</span>}
      {optionalClear && value && (
        <button
          type="button"
          className="ob-icon-btn"
          style={{ minWidth: 40, minHeight: 40, padding: "0 10px" }}
          onClick={() => onChange("")}
          aria-label="Clear time"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
