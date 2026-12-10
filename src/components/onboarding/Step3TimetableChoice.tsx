"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Clock,
  Info,
  PenLine,
} from "lucide-react";
import { Logo } from "../Logo";
import { saveOnboardingStepAction } from "../../lib/onboarding/actions";
import type { TimetableSetupPref } from "../../lib/onboarding/types";

interface ChoiceOption {
  choice: TimetableSetupPref;
  title: string;
  subtitle: string;
  destination: string;
}

const CHOICES: ChoiceOption[] = [
  {
    choice: "image_upload",
    title: "Upload timetable photo",
    subtitle: "Extract your weekly classes from an image.",
    destination: "/timetable/upload",
  },
  {
    choice: "manual_entry",
    title: "Enter classes manually",
    subtitle: "Add your subjects, rooms, and timings yourself.",
    destination: "/timetable/manual",
  },
  {
    choice: "setup_later",
    title: "I’ll set it up later",
    subtitle: "Head to the final confirmation step for now.",
    destination: "/onboarding/confirm",
  },
];

function renderChoiceIcon(choice: TimetableSetupPref) {
  switch (choice) {
    case "image_upload":
      return <Camera size={20} strokeWidth={1.8} />;
    case "manual_entry":
      return <PenLine size={20} strokeWidth={1.8} />;
    case "setup_later":
      return <Clock size={20} strokeWidth={1.8} />;
  }
}

export function Step3TimetableChoice({
  initialChoice,
}: {
  initialChoice: TimetableSetupPref | "";
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<TimetableSetupPref>(
    initialChoice || "image_upload",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleContinue() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await saveOnboardingStepAction(7, {
        preference: selected,
        hasTimetableImage: selected === "image_upload",
      });
      if (!result.ok) {
        setError(
          result.error || "Could not save your timetable preference. Please try again.",
        );
        setSaving(false);
        return;
      }
      const target =
        CHOICES.find((c) => c.choice === selected)?.destination ??
        "/onboarding/confirm";
      router.push(target);
      router.refresh();
    } catch {
      setError("Could not save your timetable preference. Please try again.");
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
            href="/onboarding/notifications"
            className="ob1-back"
            aria-label="Back to Step 2"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </Link>
          <div className="ob1-brand">
            <Logo />
            <span className="ob1-wordmark">SunLetter</span>
          </div>
          <span className="ob1-spacer" aria-hidden="true" />
        </header>

        <div className="ob1-stepper-wrap" aria-label="Step 3 of 5">
          <div className="ob1-step-label">
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M16 4L9 2M15 8L6 8M16 12L9 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>Step 3 of 5</span>
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M4 4L11 2M5 8L14 8M4 12L11 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <ol className="ob1-stepper">
            {[1, 2, 3, 4, 5].map((step) => {
              const isDone = step < 3;
              const isActive = step === 3;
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

        <div className="ob3-banner-wrap">
          <Image
            src="/assets/timetable-desk-banner.jpg"
            width={1024}
            height={512}
            alt="A student looking at her colorful weekly college timetable on her laptop."
            className="ob3-banner-img"
            priority
          />
        </div>

        <div className="ob1-heading-block">
          <h1 className="ob1-title ob2-title">
            Your college timetable, simplified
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
            Choose how you&apos;d like to bring your weekly classes into
            SunLetter.
          </p>
        </div>

        <div className="ob2-form">
          <div className="ob2-list" role="radiogroup" aria-label="Timetable setup method">
            {CHOICES.map((item) => {
              const isSelected = selected === item.choice;
              return (
                <button
                  key={item.choice}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={
                    isSelected ? "ob2-card ob3-choice is-selected" : "ob2-card ob3-choice"
                  }
                  onClick={() => {
                    setSelected(item.choice);
                    if (error) setError("");
                  }}
                >
                  <span className="ob2-card-icon" aria-hidden="true">
                    {renderChoiceIcon(item.choice)}
                  </span>
                  <span className="ob2-card-divider" aria-hidden="true" />
                  <div className="ob2-card-copy">
                    <span className="ob2-card-title">{item.title}</span>
                    <span className="ob2-card-sub">{item.subtitle}</span>
                  </div>
                  <span
                    className={
                      isSelected ? "ob3-radio is-checked" : "ob3-radio"
                    }
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <p className="ob1-hint ob2-hint">
            <Info size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>
              You can upload, edit, or switch timetable versions anytime.
            </span>
          </p>

          {error ? (
            <p className="ob1-error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="button"
            className="ob1-continue"
            onClick={handleContinue}
            disabled={saving}
            aria-busy={saving}
          >
            <span>{saving ? "Saving…" : "Continue"}</span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </main>
  );
}
