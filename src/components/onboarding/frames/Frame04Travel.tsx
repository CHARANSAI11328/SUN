"use client";
import { useState, type FormEvent } from "react";
import {
  BookOpen,
  Bus,
  BusFront,
  Car,
  Coffee,
  Compass,
  Footprints,
  Headphones,
  HelpCircle,
  Home,
  Layers,
  Plus,
  TrainFront,
  Trash2,
  XCircle,
} from "lucide-react";
import { WEEKDAY_LABELS } from "../../../lib/onboarding/time";
import type {
  TravelActivity,
  TravelMethod,
  TravelRoutineData,
  Weekday,
} from "../../../lib/onboarding/types";
import { validateStep4 } from "../../../lib/onboarding/validation";
import { CommuteSummary } from "../CommuteSummary";
import { FormField } from "../FormField";
import { MultiSelectGroup, type MultiSelectOption } from "../MultiSelectGroup";
import { PreferenceCard } from "../PreferenceCard";
import { StepNavigation } from "../StepNavigation";
import { TimePicker } from "../TimePicker";
import { ValidationMessage } from "../ValidationMessage";

const TRAVEL_METHOD_OPTIONS: ReadonlyArray<{
  value: TravelMethod;
  title: string;
  desc: string;
  icon: typeof BusFront;
}> = [
  { value: "college_bus", title: "College bus", desc: "Campus shuttle or bus", icon: BusFront },
  { value: "public_bus", title: "Public bus", desc: "City or regional bus", icon: Bus },
  { value: "train", title: "Train / Metro", desc: "Rail or metro commute", icon: TrainFront },
  { value: "car", title: "Car / Two-wheeler", desc: "Personal or shared ride", icon: Car },
  { value: "walking", title: "Walking", desc: "Commuting on foot", icon: Footprints },
  { value: "other", title: "Other", desc: "Cycle, ferry, or mixed", icon: Compass },
  { value: "none", title: "No regular commute", desc: "Hostel, campus, or remote", icon: Home },
];

const TRAVEL_ACTIVITY_OPTIONS: ReadonlyArray<MultiSelectOption<TravelActivity>> = [
  {
    value: "audio_lessons",
    title: "Listening to audio lessons",
    description: "Voice summaries & chapter recaps",
    icon: <Headphones size={18} />,
  },
  {
    value: "short_notes",
    title: "Reading short notes",
    description: "Key takeaways on the go",
    icon: <BookOpen size={18} />,
  },
  {
    value: "flashcards",
    title: "Flashcard revision",
    description: "Quick memory recall cards",
    icon: <Layers size={18} />,
  },
  {
    value: "quick_quizzes",
    title: "Quick quizzes",
    description: "Short practice checks",
    icon: <HelpCircle size={18} />,
  },
  {
    value: "rest_relaxation",
    title: "Rest and relaxation",
    description: "Music, calm breathing, or downtime",
    icon: <Coffee size={18} />,
  },
  {
    value: "no_learning",
    title: "No learning during travel",
    description: "Keep commute completely study-free",
    icon: <XCircle size={18} />,
    exclusive: true,
  },
];

export function Frame04Travel({
  value,
  workingDays,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: TravelRoutineData;
  workingDays: Weekday[];
  onChange: (next: TravelRoutineData) => void;
  onSave: (data: TravelRoutineData) => Promise<void>;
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
  const isNone = value.travelMethod === "none";

  const addCommuteOverride = (day: Weekday) => {
    onChange({
      ...value,
      dayOverrides: {
        ...value.dayOverrides,
        [day]: {
          morningDeparture: value.morningDeparture || "07:30",
          morningArrival: value.morningArrival || "09:00",
          eveningDeparture: value.eveningDeparture || "16:30",
          eveningArrival: value.eveningArrival || "18:00",
        },
      },
    });
  };

  const removeCommuteOverride = (day: Weekday) => {
    const copy = { ...value.dayOverrides };
    delete copy[day];
    onChange({ ...value, dayOverrides: copy });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep4(value, workingDays);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please check your travel routine details.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave(check.data);
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <div className="ob-card">
        <span className="ob-label">Primary travel method</span>
        <div className="ob-pref-grid" role="group" aria-label="Primary travel method">
          {TRAVEL_METHOD_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <PreferenceCard
                key={opt.value}
                title={opt.title}
                description={opt.desc}
                icon={<Icon size={18} />}
                selected={value.travelMethod === opt.value}
                onClick={() =>
                  onChange({
                    ...value,
                    travelMethod: opt.value,
                    ...(opt.value === "none" ? { learningPreferences: [] } : {}),
                  })
                }
                fullWidth={opt.value === "none"}
              />
            );
          })}
        </div>
        {errors.travelMethod && (
          <p role="alert" className="ob-error-inline">
            {errors.travelMethod}
          </p>
        )}
      </div>

      {isNone ? (
        <ValidationMessage info="No regular commute selected — commute timing fields and travel activities are skipped." />
      ) : (
        <>
          <div className="ob-card">
            <span className="ob-label">Typical commute timings</span>
            <p className="ob-hint">
              SunLetter computes commute duration solely from these times—no GPS or location data is collected.
            </p>
            <div className="ob-field-grid">
              <FormField
                label="Departure from home"
                htmlFor="morningDeparture"
                error={errors.morningDeparture}
              >
                <TimePicker
                  id="morningDeparture"
                  value={value.morningDeparture}
                  onChange={(morningDeparture) =>
                    onChange({ ...value, morningDeparture })
                  }
                  required
                  invalid={!!errors.morningDeparture}
                />
              </FormField>

              <FormField
                label="Arrival at college"
                htmlFor="morningArrival"
                error={errors.morningArrival}
              >
                <TimePicker
                  id="morningArrival"
                  value={value.morningArrival}
                  onChange={(morningArrival) =>
                    onChange({ ...value, morningArrival })
                  }
                  required
                  invalid={!!errors.morningArrival}
                />
              </FormField>

              <FormField
                label="Departure from college"
                htmlFor="eveningDeparture"
                error={errors.eveningDeparture}
              >
                <TimePicker
                  id="eveningDeparture"
                  value={value.eveningDeparture}
                  onChange={(eveningDeparture) =>
                    onChange({ ...value, eveningDeparture })
                  }
                  required
                  invalid={!!errors.eveningDeparture}
                />
              </FormField>

              <FormField
                label="Arrival at home"
                htmlFor="eveningArrival"
                error={errors.eveningArrival}
              >
                <TimePicker
                  id="eveningArrival"
                  value={value.eveningArrival}
                  onChange={(eveningArrival) =>
                    onChange({ ...value, eveningArrival })
                  }
                  required
                  invalid={!!errors.eveningArrival}
                />
              </FormField>
            </div>

            <div>
              <button
                type="button"
                className="ob-icon-btn"
                onClick={() => setShowOverrides(!showOverrides)}
              >
                <Plus size={16} />
                {showOverrides
                  ? "Hide day-specific commute overrides"
                  : "Add day-specific commute timing overrides (optional)"}
              </button>
            </div>

            {showOverrides && (
              <div style={{ display: "grid", gap: 10 }}>
                {workingDays.map((day) => {
                  const ov = value.dayOverrides[day];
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
                        <strong style={{ fontSize: 14 }}>
                          {WEEKDAY_LABELS[day].full}
                        </strong>
                        {ov ? (
                          <button
                            type="button"
                            className="ob-icon-btn"
                            style={{ minHeight: 36, padding: "0 10px" }}
                            onClick={() => removeCommuteOverride(day)}
                          >
                            <Trash2 size={14} />
                            Use default
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="ob-icon-btn"
                            style={{ minHeight: 36, padding: "0 10px" }}
                            onClick={() => addCommuteOverride(day)}
                          >
                            <Plus size={14} />
                            Customize {WEEKDAY_LABELS[day].short}
                          </button>
                        )}
                      </div>
                      {ov && (
                        <div className="ob-field-grid">
                          <FormField
                            label="Home dep."
                            htmlFor={`cm-md-${day}`}
                          >
                            <TimePicker
                              id={`cm-md-${day}`}
                              value={ov.morningDeparture}
                              onChange={(morningDeparture) =>
                                onChange({
                                  ...value,
                                  dayOverrides: {
                                    ...value.dayOverrides,
                                    [day]: { ...ov, morningDeparture },
                                  },
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            label="College arr."
                            htmlFor={`cm-ma-${day}`}
                          >
                            <TimePicker
                              id={`cm-ma-${day}`}
                              value={ov.morningArrival}
                              onChange={(morningArrival) =>
                                onChange({
                                  ...value,
                                  dayOverrides: {
                                    ...value.dayOverrides,
                                    [day]: { ...ov, morningArrival },
                                  },
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            label="College dep."
                            htmlFor={`cm-ed-${day}`}
                          >
                            <TimePicker
                              id={`cm-ed-${day}`}
                              value={ov.eveningDeparture}
                              onChange={(eveningDeparture) =>
                                onChange({
                                  ...value,
                                  dayOverrides: {
                                    ...value.dayOverrides,
                                    [day]: { ...ov, eveningDeparture },
                                  },
                                })
                              }
                            />
                          </FormField>
                          <FormField
                            label="Home arr."
                            htmlFor={`cm-ea-${day}`}
                          >
                            <TimePicker
                              id={`cm-ea-${day}`}
                              value={ov.eveningArrival}
                              onChange={(eveningArrival) =>
                                onChange({
                                  ...value,
                                  dayOverrides: {
                                    ...value.dayOverrides,
                                    [day]: { ...ov, eveningArrival },
                                  },
                                })
                              }
                            />
                          </FormField>
                        </div>
                      )}
                      {errors[`commute_override_${day}`] && (
                        <p role="alert" className="ob-error-inline">
                          {errors[`commute_override_${day}`]}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="ob-card">
            <span className="ob-label">Preferred travel activities</span>
            <p className="ob-hint">
              Select one or more activities, or choose &ldquo;No learning during travel&rdquo; exclusively.
            </p>
            <MultiSelectGroup
              options={TRAVEL_ACTIVITY_OPTIONS}
              selected={value.learningPreferences}
              onChange={(learningPreferences) =>
                onChange({ ...value, learningPreferences })
              }
              label="Preferred travel activities"
            />
            {errors.learningPreferences && (
              <p role="alert" className="ob-error-inline">
                {errors.learningPreferences}
              </p>
            )}
          </div>
        </>
      )}

      <CommuteSummary workingDays={workingDays} commute={value} />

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
