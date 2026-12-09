"use client";
import { Mail } from "lucide-react";
import type {
  NotificationCategoryPreference,
  NotificationSchedulingPref,
} from "../../lib/onboarding/types";
import { TimePicker } from "./TimePicker";
import { WeekdaySelector } from "./WeekdaySelector";

export function NotificationPreferenceRow({
  title,
  description,
  item,
  globalDisabled,
  onChange,
  errorTime,
  errorDays,
}: {
  title: string;
  description: string;
  item: NotificationCategoryPreference;
  globalDisabled: boolean;
  onChange: (next: NotificationCategoryPreference) => void;
  errorTime?: string;
  errorDays?: string;
}) {
  const isLetter = item.category === "personalized_letters";

  return (
    <div
      className={`ob-notif-row ${isLetter ? "ob-notif-row--letter" : ""}`}
    >
      <div className="ob-switch-row">
        <div style={{ display: "grid", gap: 3 }}>
          <strong style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
            {isLetter && <Mail size={16} aria-hidden="true" />}
            {title}
          </strong>
          <span className="ob-hint" style={{ fontSize: 13 }}>
            {description}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          className="ob-switch"
          aria-checked={item.enabled}
          aria-label={`Enable ${title}`}
          onClick={() => onChange({ ...item, enabled: !item.enabled })}
        >
          <span className="ob-switch-thumb" />
        </button>
      </div>

      {isLetter && (
        <p className="ob-hint" style={{ color: "#5f3947" }}>
          Opt-in only and disabled by default. You can enable or disable this independently
          at any time. No letters are delivered or auto-subscribed during Phase 03.
        </p>
      )}

      {item.enabled && (
        <div style={{ display: "grid", gap: 12, paddingTop: 4 }}>
          {globalDisabled && (
            <p className="ob-hint">
              Global notifications are paused above, so this schedule will stay saved until
              you re-enable notifications.
            </p>
          )}
          <div className="ob-field-grid">
            <div className="ob-field">
              <label className="ob-label" htmlFor={`time-${item.category}`}>
                Preferred time
              </label>
              <TimePicker
                id={`time-${item.category}`}
                value={item.preferredTime}
                onChange={(preferredTime) => onChange({ ...item, preferredTime })}
                invalid={!!errorTime}
              />
              {errorTime && <p className="ob-error-inline">{errorTime}</p>}
            </div>

            <div className="ob-field">
              <label className="ob-label" htmlFor={`sched-${item.category}`}>
                Scheduling style
              </label>
              <select
                id={`sched-${item.category}`}
                className="ob-select"
                value={item.schedulingPreference}
                onChange={(e) =>
                  onChange({
                    ...item,
                    schedulingPreference: e.target
                      .value as NotificationSchedulingPref,
                  })
                }
              >
                <option value="standard">At exact preferred time</option>
                <option value="before_event">Before class / event</option>
                <option value="gentle_window">Gentle flexible window</option>
                <option value="exam_countdown">Countdown cadence</option>
              </select>
            </div>
          </div>

          <div className="ob-field">
            <span className="ob-label">Applicable weekdays</span>
            <WeekdaySelector
              selected={item.applicableDays}
              onChange={(applicableDays) => onChange({ ...item, applicableDays })}
              label={`Applicable days for ${title}`}
            />
            {errorDays && <p className="ob-error-inline">{errorDays}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
