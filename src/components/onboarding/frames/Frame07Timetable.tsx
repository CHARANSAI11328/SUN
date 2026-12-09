"use client";
import { useState, type FormEvent } from "react";
import { CalendarPlus, Clock, ImagePlus } from "lucide-react";
import type {
  TimetablePrepData,
  TimetableSetupPref,
} from "../../../lib/onboarding/types";
import { validateStep7 } from "../../../lib/onboarding/validation";
import { PreferenceCard } from "../PreferenceCard";
import { StepNavigation } from "../StepNavigation";
import { ValidationMessage } from "../ValidationMessage";

const TIMETABLE_OPTIONS: ReadonlyArray<{
  value: TimetableSetupPref;
  title: string;
  description: string;
  icon: typeof ImagePlus;
}> = [
  {
    value: "image_upload",
    title: "I have a timetable image",
    description:
      "Prepare to upload your college schedule image when the Phase 04 timetable module opens.",
    icon: ImagePlus,
  },
  {
    value: "manual_entry",
    title: "I prefer manual timetable entry",
    description:
      "Enter classes, rooms, and timings directly into a clean weekly timetable builder in Phase 04.",
    icon: CalendarPlus,
  },
  {
    value: "setup_later",
    title: "I'll set up my timetable later",
    description:
      "Finish onboarding now and configure your class schedule whenever you are ready.",
    icon: Clock,
  },
];

export function Frame07Timetable({
  value,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: TimetablePrepData;
  onChange: (next: TimetablePrepData) => void;
  onSave: (data: TimetablePrepData) => Promise<void>;
  onBack: () => void;
  pending: boolean;
  serverError?: string;
  fieldErrors?: Record<string, string>;
  savedHint?: string;
}) {
  const [localError, setLocalError] = useState("");
  const errorMsg =
    serverError || localError || fieldErrors?.preference || "";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep7(value);
    if (!check.ok || !check.data) {
      setLocalError(
        check.error ?? "Select how you would like to prepare your timetable.",
      );
      return;
    }
    setLocalError("");
    await onSave(check.data);
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <div className="ob-card">
        <span className="ob-label">Choose your timetable setup path</span>
        <div
          style={{ display: "grid", gap: 12 }}
          role="group"
          aria-label="Timetable setup preference"
        >
          {TIMETABLE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <PreferenceCard
                key={opt.value}
                title={opt.title}
                description={opt.description}
                icon={<Icon size={20} />}
                selected={value.preference === opt.value}
                onClick={() =>
                  onChange({
                    preference: opt.value,
                    hasTimetableImage: opt.value === "image_upload",
                  })
                }
                fullWidth
              />
            );
          })}
        </div>
      </div>

      <ValidationMessage info="No timetable images are scanned or classes fabricated during Phase 03. Your chosen preference sets up your Phase 04 timetable workspace." />
      <ValidationMessage error={errorMsg} />

      <StepNavigation
        onBack={onBack}
        continueLabel="Review & Finish"
        pending={pending}
        savedHint={savedHint}
      />
    </form>
  );
}
