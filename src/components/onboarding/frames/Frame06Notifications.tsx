"use client";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Bell, Globe, MoonStar } from "lucide-react";
import { NOTIFICATION_CATEGORY_META } from "../../../lib/onboarding/defaults";
import type {
  NotificationCategoryPreference,
  NotificationFrequency,
  NotificationsData,
} from "../../../lib/onboarding/types";
import { validateStep6 } from "../../../lib/onboarding/validation";
import { FormField } from "../FormField";
import { NotificationPreferenceRow } from "../NotificationPreferenceRow";
import { PreferenceCard } from "../PreferenceCard";
import { StepNavigation } from "../StepNavigation";
import { TimePicker } from "../TimePicker";
import { ValidationMessage } from "../ValidationMessage";

const COMMON_TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export function Frame06Notifications({
  value,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: NotificationsData;
  onChange: (next: NotificationsData) => void;
  onSave: (data: NotificationsData) => Promise<void>;
  onBack: () => void;
  pending: boolean;
  serverError?: string;
  fieldErrors?: Record<string, string>;
  savedHint?: string;
}) {
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [localBanner, setLocalBanner] = useState("");
  const detectedTz = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const errors = { ...localErrors, ...fieldErrors };

  const updateCategory = (nextCat: NotificationCategoryPreference) => {
    onChange({
      ...value,
      categories: value.categories.map((c) =>
        c.category === nextCat.category ? nextCat : c,
      ),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep6(value);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please review your notification settings.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave(check.data);
  };

  const standardMeta = NOTIFICATION_CATEGORY_META.filter(
    (m) => m.category !== "personalized_letters",
  );
  const letterMeta = NOTIFICATION_CATEGORY_META.find(
    (m) => m.category === "personalized_letters",
  )!;
  const letterItem =
    value.categories.find((c) => c.category === "personalized_letters") ??
    value.categories[value.categories.length - 1];

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <ValidationMessage info="Phase 03 saves your notification and letter preferences securely. Actual push notification delivery and browser permission prompts will be connected in a future phase." />

      <div className="ob-card">
        <p className="ob-card-title">
          <Bell size={18} aria-hidden="true" />
          Global Notification Settings
        </p>

        <div className="ob-switch-row">
          <div style={{ display: "grid", gap: 3 }}>
            <strong style={{ fontSize: 15 }}>Enable notifications</strong>
            <span className="ob-hint">
              Master switch for reminders once notification delivery connects.
            </span>
          </div>
          <button
            type="button"
            role="switch"
            className="ob-switch"
            aria-checked={value.settings.globallyEnabled}
            aria-label="Enable notifications globally"
            onClick={() =>
              onChange({
                ...value,
                settings: {
                  ...value.settings,
                  globallyEnabled: !value.settings.globallyEnabled,
                },
              })
            }
          >
            <span className="ob-switch-thumb" />
          </button>
        </div>

        <div
          style={{
            paddingTop: 10,
            borderTop: "1px solid var(--border-soft)",
            display: "grid",
            gap: 12,
          }}
        >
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
                <MoonStar size={16} aria-hidden="true" />
                Quiet hours
              </strong>
              <span className="ob-hint">
                Pause non-urgent reminders during your rest hours.
              </span>
            </div>
            <button
              type="button"
              role="switch"
              className="ob-switch"
              aria-checked={value.settings.quietHoursEnabled}
              aria-label="Enable quiet hours"
              onClick={() =>
                onChange({
                  ...value,
                  settings: {
                    ...value.settings,
                    quietHoursEnabled: !value.settings.quietHoursEnabled,
                  },
                })
              }
            >
              <span className="ob-switch-thumb" />
            </button>
          </div>

          {value.settings.quietHoursEnabled && (
            <div className="ob-field-grid">
              <FormField label="Quiet hours from" htmlFor="quietHoursStart">
                <TimePicker
                  id="quietHoursStart"
                  value={value.settings.quietHoursStart}
                  onChange={(quietHoursStart) =>
                    onChange({
                      ...value,
                      settings: { ...value.settings, quietHoursStart },
                    })
                  }
                  invalid={!!errors.quietHours}
                />
              </FormField>
              <FormField label="Quiet hours to" htmlFor="quietHoursEnd">
                <TimePicker
                  id="quietHoursEnd"
                  value={value.settings.quietHoursEnd}
                  onChange={(quietHoursEnd) =>
                    onChange({
                      ...value,
                      settings: { ...value.settings, quietHoursEnd },
                    })
                  }
                  invalid={!!errors.quietHours}
                />
              </FormField>
            </div>
          )}
          {errors.quietHours && (
            <p role="alert" className="ob-error-inline">
              {errors.quietHours}
            </p>
          )}
        </div>

        <FormField
          label="Timezone"
          htmlFor="timezone"
          hint={
            detectedTz
              ? `Detected device timezone: ${detectedTz}. Edit if your college is in another zone.`
              : "Use an IANA timezone such as Asia/Kolkata or America/New_York."
          }
          error={errors.timezone}
          fullWidth
        >
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Globe size={18} color="var(--focus)" aria-hidden="true" />
            <input
              id="timezone"
              list="sunletter-timezones"
              className="ob-input"
              value={value.settings.timezone}
              onChange={(e) =>
                onChange({
                  ...value,
                  settings: { ...value.settings, timezone: e.target.value },
                })
              }
              required
              aria-invalid={!!errors.timezone || undefined}
            />
          </div>
          {detectedTz && value.settings.timezone !== detectedTz && (
            <div style={{ marginTop: 6 }}>
              <button
                type="button"
                className="ob-chip"
                style={{ minHeight: 38, fontSize: 12, padding: "4px 12px" }}
                onClick={() =>
                  onChange({
                    ...value,
                    settings: { ...value.settings, timezone: detectedTz },
                  })
                }
              >
                Use device timezone ({detectedTz})
              </button>
            </div>
          )}
          <datalist id="sunletter-timezones">
            {Array.from(new Set([detectedTz, ...COMMON_TIMEZONES].filter(Boolean))).map(
              (tz) => (
                <option key={tz} value={tz} />
              ),
            )}
          </datalist>
        </FormField>

        <div className="ob-field">
          <span className="ob-label">Notification frequency</span>
          <div className="ob-pref-grid" role="group" aria-label="Notification frequency">
            {(
              [
                {
                  value: "minimal",
                  title: "Minimal",
                  desc: "Only essential class & exam cues",
                },
                {
                  value: "balanced",
                  title: "Balanced",
                  desc: "Thoughtful daily nudges without noise",
                },
                {
                  value: "frequent",
                  title: "Frequent",
                  desc: "Include hydration & extra check-ins",
                },
              ] as const
            ).map((opt) => (
              <PreferenceCard
                key={opt.value}
                title={opt.title}
                description={opt.desc}
                selected={value.settings.frequency === opt.value}
                onClick={() =>
                  onChange({
                    ...value,
                    settings: {
                      ...value.settings,
                      frequency: opt.value as NotificationFrequency,
                    },
                  })
                }
                fullWidth={opt.value === "frequent"}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="ob-card">
        <span className="ob-label">Notification categories (10 routine reminders)</span>
        <div style={{ display: "grid", gap: 10 }}>
          {standardMeta.map((meta) => {
            const item = value.categories.find(
              (c) => c.category === meta.category,
            );
            if (!item) return null;
            return (
              <NotificationPreferenceRow
                key={meta.category}
                title={meta.title}
                description={meta.description}
                item={item}
                globalDisabled={!value.settings.globallyEnabled}
                onChange={updateCategory}
                errorTime={errors[`cat_time_${meta.category}`]}
                errorDays={errors[`cat_days_${meta.category}`]}
              />
            );
          })}
        </div>
      </div>

      <div className="ob-card ob-card--tint-blush">
        <span className="ob-label">Optional Personalized Letters</span>
        <p className="ob-hint" style={{ fontSize: 13 }}>
          Unlike automatic study reminders, personalized letters may be written by another
          person rather than generated automatically. This preference is strictly optional,
          disabled by default, and carries no automatic subscription or delivery in Phase 03.
        </p>
        <NotificationPreferenceRow
          title={letterMeta.title}
          description={letterMeta.description}
          item={letterItem}
          globalDisabled={!value.settings.globallyEnabled}
          onChange={updateCategory}
          errorTime={errors.cat_time_personalized_letters}
          errorDays={errors.cat_days_personalized_letters}
        />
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
