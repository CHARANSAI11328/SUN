"use client";
import { ALL_WEEKDAYS, WEEKDAY_LABELS } from "../../lib/onboarding/time";
import type { Weekday } from "../../lib/onboarding/types";

export function WeekdaySelector({
  selected,
  onChange,
  label = "Select days",
  showHolidays = false,
}: {
  selected: Weekday[];
  onChange: (days: Weekday[]) => void;
  label?: string;
  showHolidays?: boolean;
}) {
  const activeSet = new Set(selected);

  const toggle = (day: Weekday) => {
    const next = new Set(activeSet);
    if (next.has(day)) {
      next.delete(day);
    } else {
      next.add(day);
    }
    onChange(Array.from(next).sort((a, b) => a - b));
  };

  const holidays = ALL_WEEKDAYS.filter((d) => !activeSet.has(d));

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div
        className="ob-week-grid"
        role="group"
        aria-label={label}
      >
        {ALL_WEEKDAYS.map((day) => {
          const isSelected = activeSet.has(day);
          const meta = WEEKDAY_LABELS[day];
          return (
            <button
              key={day}
              type="button"
              className="ob-week-btn"
              aria-pressed={isSelected}
              aria-label={meta.full}
              onClick={() => toggle(day)}
            >
              {meta.short}
            </button>
          );
        })}
      </div>
      {showHolidays && (
        <p className="ob-hint">
          {selected.length > 0
            ? `Working days: ${selected.map((d) => WEEKDAY_LABELS[d].short).join(", ")} · Weekly holidays: ${
                holidays.length > 0
                  ? holidays.map((d) => WEEKDAY_LABELS[d].short).join(", ")
                  : "None"
              }`
            : "Tap your regular college working days above; remaining days become weekly holidays."}
        </p>
      )}
    </div>
  );
}
