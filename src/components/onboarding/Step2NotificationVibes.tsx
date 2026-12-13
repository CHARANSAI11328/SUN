"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Info,
  Moon,
  Sun,
} from "lucide-react";
import { Logo } from "../Logo";
import { NotificationVibesIllustration } from "./NotificationVibesIllustration";
import { saveOnboardingStepAction } from "../../lib/onboarding/actions";
import {
  sendTestSunLetterPush,
  subscribeToSunLetterPush,
} from "../../lib/notifications/webPushClient";
import type {
  NotificationCategory,
  NotificationsData,
} from "../../lib/onboarding/types";

type VibeKey =
  | "morning_greeting"
  | "daily_timetable"
  | "evening_study"
  | "personalized_letters"
  | "goodnight_message";

interface VibeOption {
  category: VibeKey;
  title: string;
  subtitle: string;
}

const VIBE_OPTIONS: VibeOption[] = [
  {
    category: "morning_greeting",
    title: "Morning Greeting",
    subtitle: "A sweet start to your day.",
  },
  {
    category: "daily_timetable",
    title: "Class & Timetable Reminders",
    subtitle: "Know what’s coming up today.",
  },
  {
    category: "evening_study",
    title: "Study Reminders",
    subtitle: "Gentle nudges to stay on track.",
  },
  {
    category: "personalized_letters",
    title: "SunLetters",
    subtitle: "Personalized messages just for you.",
  },
  {
    category: "goodnight_message",
    title: "Goodnight Reminder",
    subtitle: "A soft sign-off before sleep.",
  },
];

function renderVibeIcon(category: VibeKey) {
  switch (category) {
    case "morning_greeting":
      return <Sun size={21} strokeWidth={1.9} className="ob2-icon-sun" />;
    case "daily_timetable":
      return <CalendarDays size={20} strokeWidth={1.8} />;
    case "evening_study":
      return <BookOpen size={20} strokeWidth={1.8} />;
    case "personalized_letters":
      return (
        <span className="ob2-icon-logo">
          <Logo />
        </span>
      );
    case "goodnight_message":
      return <Moon size={20} strokeWidth={1.8} />;
  }
}

export function Step2NotificationVibes({
  initialData,
  backHref = "/onboarding",
  backLabel = "Back to Step 1",
}: {
  initialData: NotificationsData;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
  const [toggles, setToggles] = useState<Record<VibeKey, boolean>>(() => {
    const map = new Map(
      initialData.categories.map((c) => [c.category, c.enabled]),
    );
    return {
      morning_greeting: map.get("morning_greeting") ?? true,
      daily_timetable: map.get("daily_timetable") ?? true,
      evening_study: map.get("evening_study") ?? false,
      personalized_letters: map.get("personalized_letters") ?? true,
      goodnight_message: map.get("goodnight_message") ?? false,
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [pushStatus, setPushStatus] = useState("");
  const [pushBusy, setPushBusy] = useState(false);

  async function handleEnablePush() {
    if (pushBusy) return;
    setPushBusy(true);
    setPushStatus("");
    try {
      const sub = await subscribeToSunLetterPush();
      if (!sub.ok) {
        setPushStatus(sub.message);
        return;
      }
      const test = await sendTestSunLetterPush();
      setPushStatus(test.ok ? "Push enabled & test notification sent!" : sub.message);
    } finally {
      setPushBusy(false);
    }
  }

  function toggleCategory(category: VibeKey) {
    setToggles((prev) => ({ ...prev, [category]: !prev[category] }));
    if (error) setError("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    try {
      const detectedZone =
        typeof Intl !== "undefined"
          ? Intl.DateTimeFormat().resolvedOptions().timeZone ||
            initialData.settings.timezone
          : initialData.settings.timezone;

      const updatedCategories = initialData.categories.map((cat) => {
        if (cat.category in toggles) {
          return {
            ...cat,
            enabled: toggles[cat.category as VibeKey],
          };
        }
        return cat;
      });

      const anyEnabled = Object.values(toggles).some(Boolean);
      const payload: NotificationsData = {
        settings: {
          ...initialData.settings,
          globallyEnabled: anyEnabled ? true : initialData.settings.globallyEnabled,
          timezone: detectedZone || "UTC",
        },
        categories: updatedCategories as NotificationsData["categories"] &
          Array<{ category: NotificationCategory }>,
      };

      const result = await saveOnboardingStepAction(6, payload);
      if (!result.ok) {
        setError(
          result.error || "Could not save notification preferences. Please try again.",
        );
        setSaving(false);
        return;
      }

      router.push("/onboarding/timetable");
      router.refresh();
    } catch {
      setError("Could not save notification preferences. Please try again.");
      setSaving(false);
    }
  }

  return (
    <main id="main" className="ob1-shell">
      <Image
        className="ob1-botanical-tr"
        src="/assets/botanical.webp"
        width={1254}
        height={1254}
        alt=""
        aria-hidden="true"
      />
      <Image
        className="ob1-botanical-bl"
        src="/assets/botanical.webp"
        width={1254}
        height={1254}
        alt=""
        aria-hidden="true"
      />

      <div className="ob1-container">
        <header className="ob1-header">
          <Link
            href={backHref}
            className="ob1-back"
            aria-label={backLabel}
            title={backLabel}
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </Link>
          <div className="ob1-brand">
            <Logo />
            <span className="ob1-wordmark">SunLetter</span>
          </div>
          <span className="ob1-spacer" aria-hidden="true" />
        </header>

        <div className="ob1-stepper-wrap" aria-label="Step 2 of 5">
          <div className="ob1-step-label">
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M16 4L9 2M15 8L6 8M16 12L9 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>Step 2 of 5</span>
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M4 4L11 2M5 8L14 8M4 12L11 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <ol className="ob1-stepper">
            {[1, 2, 3, 4, 5].map((step) => {
              const isDone = step < 2;
              const isActive = step === 2;
              return (
                <li
                  key={step}
                  className={
                    isActive
                      ? "ob1-step is-active"
                      : isDone
                        ? "ob1-step is-done"
                        : "ob1-step"
                  }
                  aria-current={isActive ? "step" : undefined}
                >
                  <span className="ob1-step-dot">
                    {isDone ? <Check size={14} strokeWidth={2.8} /> : step}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="ob1-art">
          <NotificationVibesIllustration />
        </div>

        <div className="ob1-heading-block">
          <h1 className="ob1-title ob2-title">
            Choose your notification vibes
            <svg
              className="ob1-underline"
              viewBox="0 0 210 10"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 7C62 2.5 148 2.5 207 6.5"
                stroke="#F2C8D5"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </svg>
          </h1>
          <p className="ob1-subtitle">
            Pick the reminders and messages you&apos;d like SunLetter to send you.
            You can change them anytime later.
          </p>
        </div>

        <form className="ob2-form" onSubmit={handleSubmit} noValidate>
          <div className="ob2-list">
            {VIBE_OPTIONS.map((item) => {
              const checked = toggles[item.category];
              return (
                <div key={item.category} className="ob2-card">
                  <span className="ob2-card-icon" aria-hidden="true">
                    {renderVibeIcon(item.category)}
                  </span>
                  <span className="ob2-card-divider" aria-hidden="true" />
                  <div className="ob2-card-copy">
                    <span className="ob2-card-title">{item.title}</span>
                    <span className="ob2-card-sub">{item.subtitle}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    className={checked ? "ob2-switch is-on" : "ob2-switch"}
                    onClick={() => toggleCategory(item.category)}
                  >
                    <span className="ob2-switch-thumb" />
                  </button>
                </div>
              );
            })}
          </div>

          <p className="ob1-hint ob2-hint">
            <Info size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>
              These choices help personalize your reminders and messages.
            </span>
          </p>

          <div className="ob2-push-row">
            <button
              type="button"
              className="ob4-edit-btn"
              onClick={handleEnablePush}
              disabled={pushBusy}
            >
              {pushBusy ? "Connecting…" : "Enable Device Push & Test"}
            </button>
            {pushStatus ? (
              <span className="ob2-push-status" role="status">
                {pushStatus}
              </span>
            ) : null}
          </div>

          {error ? (
            <p className="ob1-error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="ob1-continue"
            disabled={saving}
            aria-busy={saving}
          >
            <span>{saving ? "Saving…" : "Continue"}</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  );
}
