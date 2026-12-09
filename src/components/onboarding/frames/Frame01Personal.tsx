"use client";
import { useState, type FormEvent } from "react";
import { Globe } from "lucide-react";
import type { PersonalInfoData } from "../../../lib/onboarding/types";
import { validateStep1 } from "../../../lib/onboarding/validation";
import { FormField } from "../FormField";
import { PreferenceCard } from "../PreferenceCard";
import { ProfileImageUploader } from "../ProfileImageUploader";
import { StepNavigation } from "../StepNavigation";
import { ValidationMessage } from "../ValidationMessage";

export function Frame01Personal({
  value,
  onChange,
  onSave,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: PersonalInfoData;
  onChange: (next: PersonalInfoData) => void;
  onSave: (data: PersonalInfoData) => Promise<void>;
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
    const check = validateStep1(value);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please check your details.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave({
      ...value,
      fullName: check.data.fullName,
      preferredName: check.data.preferredName,
      preferredLanguage: check.data.preferredLanguage,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <ProfileImageUploader
        preferredName={value.preferredName}
        fullName={value.fullName}
        hasUploadedAvatar={!!value.avatarStoragePath}
        oauthAvatarUrl={value.oauthAvatarUrl}
        onAvatarChange={({ hasUploaded, oauthAvatarUrl }) =>
          onChange({
            ...value,
            avatarStoragePath: hasUploaded ? "uploaded" : null,
            oauthAvatarUrl,
          })
        }
      />

      <div className="ob-card">
        <div className="ob-field-grid">
          <FormField
            label="Full name"
            htmlFor="fullName"
            hint="Prefilled from your SunLetter profile. You can refine it anytime."
            error={errors.fullName}
          >
            <input
              id="fullName"
              name="fullName"
              className="ob-input"
              value={value.fullName}
              onChange={(e) => onChange({ ...value, fullName: e.target.value })}
              maxLength={100}
              required
              placeholder="Enter your full name"
              aria-invalid={!!errors.fullName || undefined}
            />
          </FormField>

          <FormField
            label="Preferred name or nickname"
            htmlFor="preferredName"
            hint="Used in greetings and your daily planning space."
            error={errors.preferredName}
          >
            <input
              id="preferredName"
              name="preferredName"
              className="ob-input"
              value={value.preferredName}
              onChange={(e) =>
                onChange({ ...value, preferredName: e.target.value })
              }
              maxLength={80}
              required
              placeholder="What should we call you?"
              aria-invalid={!!errors.preferredName || undefined}
            />
          </FormField>
        </div>
      </div>

      <div className="ob-card">
        <span className="ob-label">Preferred application language</span>
        <div className="ob-pref-grid" role="group" aria-label="Preferred application language">
          <PreferenceCard
            title="English"
            description="Full interface and study guidance in English"
            icon={<Globe size={18} />}
            selected={value.preferredLanguage === "en"}
            onClick={() => onChange({ ...value, preferredLanguage: "en" })}
          />
          <PreferenceCard
            title="Telugu (తెలుగు)"
            description="Save Telugu as your preferred application language"
            icon={<Globe size={18} />}
            selected={value.preferredLanguage === "te"}
            onClick={() => onChange({ ...value, preferredLanguage: "te" })}
          />
        </div>
        {value.preferredLanguage === "te" && (
          <ValidationMessage info="Your Telugu language preference is saved to your profile for upcoming phases. The interface currently displays in English until Telugu translations are released." />
        )}
        {errors.preferredLanguage && (
          <p role="alert" className="ob-error-inline">
            {errors.preferredLanguage}
          </p>
        )}
      </div>

      <ValidationMessage error={serverError || localBanner} />
      <StepNavigation
        showBack={false}
        continueLabel="Save & Continue"
        pending={pending}
        savedHint={savedHint}
      />
    </form>
  );
}
