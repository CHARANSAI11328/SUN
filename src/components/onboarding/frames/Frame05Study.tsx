"use client";
import { useState, type FormEvent } from "react";
import {
  BatteryCharging,
  BookOpen,
  Brain,
  CheckSquare,
  FileEdit,
  Headphones,
  Layers,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Video,
} from "lucide-react";
import type {
  AcademicPriority,
  LearningMethod,
  StudyPreferencesData,
  StudyTimePreference,
} from "../../../lib/onboarding/types";
import { validateStep5 } from "../../../lib/onboarding/validation";
import { DurationSelector } from "../DurationSelector";
import { MultiSelectGroup, type MultiSelectOption } from "../MultiSelectGroup";
import { PreferenceCard } from "../PreferenceCard";
import { StepNavigation } from "../StepNavigation";
import { ValidationMessage } from "../ValidationMessage";

const STUDY_TIME_OPTIONS: ReadonlyArray<{
  value: StudyTimePreference;
  title: string;
  desc: string;
  icon: typeof Sun;
}> = [
  { value: "early_morning", title: "Early morning", desc: "Before college starts", icon: Sunrise },
  { value: "morning", title: "Morning", desc: "Mid-morning focus", icon: Sun },
  { value: "afternoon", title: "Afternoon", desc: "Post-lunch blocks", icon: Sun },
  { value: "evening", title: "Evening", desc: "After post-college rest", icon: Sunset },
  { value: "night", title: "Night", desc: "Quiet late-night hours", icon: Moon },
  { value: "flexible", title: "Flexible", desc: "Adapts around free slots", icon: Sparkles },
];

const LEARNING_METHOD_OPTIONS: ReadonlyArray<MultiSelectOption<LearningMethod>> = [
  { value: "reading_notes", title: "Reading notes", icon: <BookOpen size={18} /> },
  { value: "audio_learning", title: "Audio learning", icon: <Headphones size={18} /> },
  { value: "video_learning", title: "Video learning", icon: <Video size={18} /> },
  { value: "practice_questions", title: "Practice questions", icon: <CheckSquare size={18} /> },
  { value: "flashcards", title: "Flashcards", icon: <Layers size={18} /> },
  { value: "written_revision", title: "Written revision", icon: <FileEdit size={18} /> },
];

const PRIORITY_OPTIONS: ReadonlyArray<MultiSelectOption<AcademicPriority>> = [
  { value: "daily_revision", title: "Daily class revision", description: "Keep up with each day's lectures" },
  { value: "upcoming_exams", title: "Upcoming exams", description: "Prioritize test & midterm readiness" },
  { value: "assignments", title: "Assignments & labs", description: "Stay ahead of deadlines" },
  { value: "backlog_clearance", title: "Backlog & pending topics", description: "Catch up steadily" },
  { value: "skill_building", title: "Extra skills & projects", description: "Reserve time beyond coursework" },
  { value: "balanced", title: "Balanced mix", description: "Blend revision, tasks & prep" },
];

const WEEKEND_MODES: ReadonlyArray<{
  value: StudyPreferencesData["weekendPreferences"]["mode"];
  title: string;
  desc: string;
  defaultMinutes: number;
}> = [
  { value: "same", title: "Same daily pace", desc: "Keep weekday study hours", defaultMinutes: 90 },
  { value: "lighter", title: "Lighter review", desc: "Short revision & rest balance", defaultMinutes: 60 },
  { value: "focused", title: "Focused deep catch-up", desc: "Longer weekend blocks", defaultMinutes: 150 },
  { value: "rest", title: "Rest & recharge", desc: "Keep weekends study-free", defaultMinutes: 0 },
];

export function Frame05Study({
  value,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: StudyPreferencesData;
  onChange: (next: StudyPreferencesData) => void;
  onSave: (data: StudyPreferencesData) => Promise<void>;
  onBack: () => void;
  pending: boolean;
  serverError?: string;
  fieldErrors?: Record<string, string>;
  savedHint?: string;
}) {
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [localBanner, setLocalBanner] = useState("");
  const errors = { ...localErrors, ...fieldErrors };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep5(value);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please review your study preferences.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave(check.data);
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <div className="ob-card">
        <DurationSelector
          id="dailyStudyTargetMinutes"
          label="Preferred daily study duration"
          presets={[45, 60, 90, 120, 180]}
          value={value.dailyStudyTargetMinutes}
          min={15}
          max={720}
          step={15}
          onChange={(dailyStudyTargetMinutes) =>
            onChange({ ...value, dailyStudyTargetMinutes })
          }
          error={errors.dailyStudyTargetMinutes}
        />

        <DurationSelector
          id="sessionDurationMinutes"
          label="Preferred study session duration"
          presets={[15, 25, 45, 60]}
          value={value.sessionDurationMinutes}
          min={10}
          max={180}
          step={5}
          onChange={(sessionDurationMinutes) =>
            onChange({ ...value, sessionDurationMinutes })
          }
          error={errors.sessionDurationMinutes}
        />

        <DurationSelector
          id="breakDurationMinutes"
          label="Preferred break duration"
          presets={[5, 10, 15, 20]}
          value={value.breakDurationMinutes}
          min={5}
          max={60}
          step={5}
          onChange={(breakDurationMinutes) =>
            onChange({ ...value, breakDurationMinutes })
          }
          error={errors.breakDurationMinutes}
        />
      </div>

      <div className="ob-card">
        <span className="ob-label">Preferred study time</span>
        <div className="ob-pref-grid" role="group" aria-label="Preferred study time">
          {STUDY_TIME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <PreferenceCard
                key={opt.value}
                title={opt.title}
                description={opt.desc}
                icon={<Icon size={18} />}
                selected={value.preferredStudyTime === opt.value}
                onClick={() =>
                  onChange({ ...value, preferredStudyTime: opt.value })
                }
              />
            );
          })}
        </div>
        {errors.preferredStudyTime && (
          <p role="alert" className="ob-error-inline">
            {errors.preferredStudyTime}
          </p>
        )}
      </div>

      <div className="ob-card">
        <span className="ob-label">Preferred learning methods</span>
        <MultiSelectGroup
          options={LEARNING_METHOD_OPTIONS}
          selected={value.learningMethods}
          onChange={(learningMethods) =>
            onChange({ ...value, learningMethods })
          }
          label="Preferred learning methods"
        />
        {errors.learningMethods && (
          <p role="alert" className="ob-error-inline">
            {errors.learningMethods}
          </p>
        )}
      </div>

      <div className="ob-card">
        <p className="ob-card-title">
          <Brain size={18} aria-hidden="true" />
          Academic priorities
        </p>
        <MultiSelectGroup
          options={PRIORITY_OPTIONS}
          selected={value.academicPriorities}
          onChange={(academicPriorities) =>
            onChange({ ...value, academicPriorities })
          }
          label="Academic priorities"
        />
        {errors.academicPriorities && (
          <p role="alert" className="ob-error-inline">
            {errors.academicPriorities}
          </p>
        )}
      </div>

      <div className="ob-card">
        <span className="ob-label">Weekend study preferences</span>
        <div className="ob-pref-grid" role="group" aria-label="Weekend study mode">
          {WEEKEND_MODES.map((m) => (
            <PreferenceCard
              key={m.value}
              title={m.title}
              description={m.desc}
              selected={value.weekendPreferences.mode === m.value}
              onClick={() =>
                onChange({
                  ...value,
                  weekendPreferences: {
                    mode: m.value,
                    targetMinutes:
                      m.value === "rest"
                        ? 0
                        : value.weekendPreferences.targetMinutes || m.defaultMinutes,
                  },
                })
              }
            />
          ))}
        </div>

        {value.weekendPreferences.mode !== "rest" && (
          <DurationSelector
            id="weekendTargetMinutes"
            label="Weekend daily study target"
            presets={[30, 60, 90, 120, 180]}
            value={value.weekendPreferences.targetMinutes}
            min={15}
            max={720}
            step={15}
            onChange={(targetMinutes) =>
              onChange({
                ...value,
                weekendPreferences: {
                  ...value.weekendPreferences,
                  targetMinutes,
                },
              })
            }
            error={errors.weekendTargetMinutes}
          />
        )}
      </div>

      <div className="ob-card ob-card--tint-sage">
        <div className="ob-switch-row">
          <div style={{ display: "grid", gap: 3 }}>
            <strong
              style={{
                fontSize: 15,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <BatteryCharging size={18} aria-hidden="true" />
              Energy-based adaptive planning
            </strong>
            <span className="ob-hint" style={{ fontSize: 13 }}>
              Allow future study plans to lighten or adjust based on how tired or energetic
              you feel after college.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            className="ob-switch"
            aria-checked={value.energyBasedPlanningEnabled}
            aria-label="Enable energy-based adaptive planning"
            onClick={() =>
              onChange({
                ...value,
                energyBasedPlanningEnabled: !value.energyBasedPlanningEnabled,
              })
            }
          >
            <span className="ob-switch-thumb" />
          </button>
        </div>
      </div>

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
