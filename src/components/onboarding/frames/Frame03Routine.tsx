"use client";
import { useState, type FormEvent } from "react";
import { CalendarDays, Plus, Sun, Trash2 } from "lucide-react";
import { WEEKDAY_LABELS } from "../../../lib/onboarding/time";
import type { DailyRoutineData, Weekday } from "../../../lib/onboarding/types";
import { validateStep3 } from "../../../lib/onboarding/validation";
import { DurationSelector } from "../DurationSelector";
import { FormField } from "../FormField";
import { RoutineSummary } from "../RoutineSummary";
import { StepNavigation } from "../StepNavigation";
import { TimePicker } from "../TimePicker";
import { ValidationMessage } from "../ValidationMessage";
import { WeekdaySelector } from "../WeekdaySelector";

export function Frame03Routine({
  value,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: DailyRoutineData;
  onChange: (next: DailyRoutineData) => void;
  onSave: (data: DailyRoutineData) => Promise<void>;
  onBack: () => void;
  pending: boolean;
  serverError?: string;
  fieldErrors?: Record<string, string>;
  savedHint?: string;
}) {
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [localBanner, setLocalBanner] = useState("");
  const [showOverrides, setShowOverrides] = useState(
    Object.keys(value.dayOverrides).length > 0,
  );
  const errors = { ...localErrors, ...fieldErrors };

  const handleWorkingDaysChange = (days: Weekday[]) => {
    const active = new Set(days);
    const cleanedOverrides: DailyRoutineData["dayOverrides"] = {};
    for (const [k, v] of Object.entries(value.dayOverrides)) {
      const dayNum = Number(k) as Weekday;
      if (active.has(dayNum) && v) {
        cleanedOverrides[dayNum] = v;
      }
    }
    onChange({
      ...value,
      workingDays: days,
      dayOverrides: cleanedOverrides,
    });
  };

  const addOverrideForDay = (day: Weekday) => {
    onChange({
      ...value,
      dayOverrides: {
        ...value.dayOverrides,
        [day]: {
          collegeStartTime: value.collegeStartTime || "09:00",
          collegeEndTime: value.collegeEndTime || "16:00",
        },
      },
    });
  };

  const removeOverrideForDay = (day: Weekday) => {
    const copy = { ...value.dayOverrides };
    delete copy[day];
    onChange({ ...value, dayOverrides: copy });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep3(value);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please check your daily routine timings.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave(check.data);
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <div className="ob-card">
        <p className="ob-card-title">
          <Sun size={18} aria-hidden="true" />
          Sleep & College Schedule
        </p>
        <div className="ob-field-grid">
          <FormField
            label="Wake-up time"
            htmlFor="wakeUpTime"
            error={errors.wakeUpTime}
          >
            <TimePicker
              id="wakeUpTime"
              value={value.wakeUpTime}
              onChange={(wakeUpTime) => onChange({ ...value, wakeUpTime })}
              required
              invalid={!!errors.wakeUpTime}
            />
          </FormField>

          <FormField
            label="Bedtime"
            htmlFor="bedtime"
            hint="Supports late-night schedules past midnight."
            error={errors.bedtime}
          >
            <TimePicker
              id="bedtime"
              value={value.bedtime}
              onChange={(bedtime) => onChange({ ...value, bedtime })}
              required
              invalid={!!errors.bedtime}
            />
          </FormField>

          <FormField
            label="College starting time"
            htmlFor="collegeStartTime"
            error={errors.collegeStartTime}
          >
            <TimePicker
              id="collegeStartTime"
              value={value.collegeStartTime}
              onChange={(collegeStartTime) =>
                onChange({ ...value, collegeStartTime })
              }
              required
              invalid={!!errors.collegeStartTime}
            />
          </FormField>

          <FormField
            label="College ending time"
            htmlFor="collegeEndTime"
            error={errors.collegeEndTime}
          >
            <TimePicker
              id="collegeEndTime"
              value={value.collegeEndTime}
              onChange={(collegeEndTime) =>
                onChange({ ...value, collegeEndTime })
              }
              required
              invalid={!!errors.collegeEndTime}
            />
          </FormField>
        </div>
      </div>

      <div className="ob-card">
        <p className="ob-card-title">
          <CalendarDays size={18} aria-hidden="true" />
          Regular Working Days & Weekly Holidays
        </p>
        <WeekdaySelector
          selected={value.workingDays}
          onChange={handleWorkingDaysChange}
          label="Regular college working days"
          showHolidays
        />
        {errors.workingDays && (
          <p role="alert" className="ob-error-inline">
            {errors.workingDays}
          </p>
        )}

        <div>
          <button
            type="button"
            className="ob-icon-btn"
            onClick={() => setShowOverrides(!showOverrides)}
          >
            <Plus size={16} />
            {showOverrides
              ? "Hide day-specific timing overrides"
              : "Add day-specific college timing overrides (optional)"}
          </button>
        </div>

        {showOverrides && (
          <div style={{ display: "grid", gap: 10 }}>
            {value.workingDays.length === 0 ? (
              <p className="ob-hint">
                Select at least one regular working day above to configure day-specific timings.
              </p>
            ) : (
              value.workingDays.map((day) => {
                const ov = value.dayOverrides[day];
                const dayName = WEEKDAY_LABELS[day].full;
                return (
                  <div
                    key={day}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      border: "1px solid var(--border-soft)",
                      background: "var(--cream)",
                      display: "grid",
                      gap: 10,
                    }}
                  >
                    <div className="ob-switch-row">
                      <strong style={{ fontSize: 14 }}>{dayName}</strong>
                      {ov ? (
                        <button
                          type="button"
                          className="ob-icon-btn"
                          style={{ minHeight: 36, padding: "0 10px" }}
                          onClick={() => removeOverrideForDay(day)}
                        >
                          <Trash2 size={14} />
                          Use default
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ob-icon-btn"
                          style={{ minHeight: 36, padding: "0 10px" }}
                          onClick={() => addOverrideForDay(day)}
                        >
                          <Plus size={14} />
                          Customize {WEEKDAY_LABELS[day].short}
                        </button>
                      )}
                    </div>
                    {ov && (
                      <div className="ob-field-grid">
                        <FormField
                          label={`${WEEKDAY_LABELS[day].short} start`}
                          htmlFor={`ov-start-${day}`}
                        >
                          <TimePicker
                            id={`ov-start-${day}`}
                            value={ov.collegeStartTime}
                            onChange={(collegeStartTime) =>
                              onChange({
                                ...value,
                                dayOverrides: {
                                  ...value.dayOverrides,
                                  [day]: { ...ov, collegeStartTime },
                                },
                              })
                            }
                          />
                        </FormField>
                        <FormField
                          label={`${WEEKDAY_LABELS[day].short} end`}
                          htmlFor={`ov-end-${day}`}
                        >
                          <TimePicker
                            id={`ov-end-${day}`}
                            value={ov.collegeEndTime}
                            onChange={(collegeEndTime) =>
                              onChange({
                                ...value,
                                dayOverrides: {
                                  ...value.dayOverrides,
                                  [day]: { ...ov, collegeEndTime },
                                },
                              })
                            }
                          />
                        </FormField>
                      </div>
                    )}
                    {errors[`override_${day}`] && (
                      <p role="alert" className="ob-error-inline">
                        {errors[`override_${day}`]}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      <div className="ob-card">
        <div className="ob-field-grid">
          <FormField
            label="Breakfast time"
            htmlFor="breakfastTime"
            optional
            error={errors.breakfastTime}
          >
            <TimePicker
              id="breakfastTime"
              value={value.breakfastTime}
              onChange={(breakfastTime) =>
                onChange({ ...value, breakfastTime })
              }
              optionalClear
              invalid={!!errors.breakfastTime}
            />
          </FormField>

          <FormField
            label="Lunch time"
            htmlFor="lunchTime"
            optional
            error={errors.lunchTime}
          >
            <TimePicker
              id="lunchTime"
              value={value.lunchTime}
              onChange={(lunchTime) => onChange({ ...value, lunchTime })}
              optionalClear
              invalid={!!errors.lunchTime}
            />
          </FormField>

          <FormField
            label="Dinner time"
            htmlFor="dinnerTime"
            optional
            error={errors.dinnerTime}
          >
            <TimePicker
              id="dinnerTime"
              value={value.dinnerTime}
              onChange={(dinnerTime) => onChange({ ...value, dinnerTime })}
              optionalClear
              invalid={!!errors.dinnerTime}
            />
          </FormField>
        </div>

        <DurationSelector
          id="afterCollegeRestMinutes"
          label="Preferred rest duration after reaching home"
          presets={[15, 30, 45, 60, 90]}
          value={value.afterCollegeRestMinutes}
          min={0}
          max={360}
          onChange={(afterCollegeRestMinutes) =>
            onChange({ ...value, afterCollegeRestMinutes })
          }
          error={errors.afterCollegeRestMinutes}
        />
      </div>

      <RoutineSummary routine={value} />

      <ValidationMessage error={serverError || localBanner} />
      <StepNavigation
        onBack={onBack}
        continueLabel="Save & Continue"
        pending={pending}
        savedHint={savedHint}
      />
    </form>
  );
}
