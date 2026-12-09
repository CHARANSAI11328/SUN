"use client";
import Image from "next/image";
import {
  Bell,
  BookOpen,
  BusFront,
  CalendarDays,
  Check,
  Edit3,
  GraduationCap,
  LoaderCircle,
  LogOut,
  User,
} from "lucide-react";
import { logout } from "../../../lib/auth/actions";
import { NOTIFICATION_CATEGORY_META } from "../../../lib/onboarding/defaults";
import {
  WEEKDAY_LABELS,
  calculateCommuteMetrics,
  formatDuration,
} from "../../../lib/onboarding/time";
import type { OnboardingState } from "../../../lib/onboarding/types";
import { Button } from "../../Button";
import { ValidationMessage } from "../ValidationMessage";

const TIMETABLE_LABELS: Record<string, string> = {
  image_upload: "I have a timetable image (Phase 04 upload)",
  manual_entry: "Manual weekly timetable entry",
  setup_later: "Set up timetable later",
};

export function OnboardingCompletion({
  state,
  onEditStep,
  onFinishSetup,
  pending,
  error,
}: {
  state: OnboardingState;
  onEditStep: (step: number) => void;
  onFinishSetup: () => Promise<void>;
  pending: boolean;
  error?: string;
}) {
  const commuteMetrics = calculateCommuteMetrics(
    state.routine.workingDays,
    state.commute,
  );
  const enabledCategories = state.notifications.categories
    .filter((c) => c.enabled)
    .map(
      (c) =>
        NOTIFICATION_CATEGORY_META.find((m) => m.category === c.category)
          ?.title ?? c.category,
    );

  return (
    <div className="ob-section">
      <div style={{ textAlign: "center", display: "grid", gap: 10 }}>
        <Image
          className="ob-completion-art"
          src="/assets/timetable-confirmed.webp"
          width={1254}
          height={1254}
          alt="A pastel weekly calendar with a green confirmation badge."
          priority
        />
        <h1
          style={{
            font: "normal clamp(28px, 3.2vw, 36px)/1.15 Georgia, serif",
            margin: 0,
          }}
        >
          You&apos;re all set for a brighter day!
        </h1>
        <p className="ob-hint" style={{ fontSize: 15, maxWidth: 560, margin: "0 auto" }}>
          {state.onboardingCompleted
            ? "Your personalized SunLetter onboarding details are saved and verified."
            : "Review your saved details below and finish setup to confirm your onboarding."}
        </p>
      </div>

      {state.onboardingCompleted && (
        <ValidationMessage success="Setup complete — your SunLetter student profile is active. Dashboard and Phase 04 timetable setup will connect here in the next phase." />
      )}

      <div className="ob-completion-grid">
        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <User size={16} /> Personal
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(1)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>{state.personal.preferredName}</p>
          <p className="ob-hint">
            Full name: {state.personal.fullName} · Language:{" "}
            {state.personal.preferredLanguage === "te" ? "Telugu (preference saved)" : "English"}
          </p>
        </div>

        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <GraduationCap size={16} /> Academic
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(2)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>
            {state.academic.institutionName}
          </p>
          <p className="ob-hint">
            {state.academic.degree} · {state.academic.department} ·{" "}
            {state.academic.academicYear} ({state.academic.semester}
            {state.academic.section ? `, Sec ${state.academic.section}` : ""})
          </p>
        </div>

        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <CalendarDays size={16} /> College Days
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(3)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>
            {state.routine.workingDays
              .map((d) => WEEKDAY_LABELS[d].short)
              .join(", ")}
          </p>
          <p className="ob-hint">
            {state.routine.workingDays.length} working day
            {state.routine.workingDays.length === 1 ? "" : "s"} per week
          </p>
        </div>

        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <BusFront size={16} /> Commute
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(4)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>
            {commuteMetrics.active
              ? `${formatDuration(commuteMetrics.dailyMinutes)} / day`
              : "No regular commute"}
          </p>
          <p className="ob-hint">
            {commuteMetrics.active
              ? `Estimated weekly: ${formatDuration(commuteMetrics.weeklyMinutes)}`
              : "Commute time set to 0 min"}
          </p>
        </div>

        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <BookOpen size={16} /> Study Pace
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(5)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>
            {formatDuration(state.study.dailyStudyTargetMinutes)} daily target
          </p>
          <p className="ob-hint">
            {formatDuration(state.study.sessionDurationMinutes)} focus ·{" "}
            {formatDuration(state.study.breakDurationMinutes)} breaks
          </p>
        </div>

        <div className="ob-card">
          <div className="ob-switch-row">
            <p className="ob-card-title">
              <Bell size={16} /> Notifications & Timetable
            </p>
            <button
              type="button"
              className="ob-icon-btn"
              style={{ minHeight: 36, padding: "0 10px", fontSize: 12 }}
              onClick={() => onEditStep(6)}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
          <p style={{ margin: 0, fontWeight: 700 }}>
            {enabledCategories.length} enabled categor
            {enabledCategories.length === 1 ? "y" : "ies"}
          </p>
          <p className="ob-hint">
            {enabledCategories.length > 0
              ? enabledCategories.join(", ")
              : "All reminders paused/disabled"}
          </p>
          <p className="ob-hint">
            Timetable:{" "}
            {TIMETABLE_LABELS[state.timetable.preference] ?? "Not selected"}
          </p>
        </div>
      </div>

      <ValidationMessage error={error} />

      <div className="ob-nav-footer" style={{ flexWrap: "wrap" }}>
        <button
          type="button"
          className="ob-btn-secondary"
          onClick={() => onEditStep(1)}
          disabled={pending}
        >
          <Edit3 size={18} aria-hidden="true" />
          Edit Details
        </button>

        {!state.onboardingCompleted ? (
          <Button
            type="button"
            disabled={pending}
            onClick={() => void onFinishSetup()}
          >
            {pending ? (
              <>
                <LoaderCircle className="spinner" size={18} />
                Finalizing Setup…
              </>
            ) : (
              <>
                Finish Setup
                <Check size={20} aria-hidden="true" />
              </>
            )}
          </Button>
        ) : (
          <form action={logout} style={{ flex: 1, display: "flex" }}>
            <Button type="submit">
              <LogOut size={18} aria-hidden="true" />
              Sign out
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
