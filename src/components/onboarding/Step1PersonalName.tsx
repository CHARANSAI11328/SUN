"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Bell, Info, Tag, User } from "lucide-react";
import { Logo } from "../Logo";
import { SunLetterEnvelopeIllustration } from "./SunLetterEnvelopeIllustration";
import { saveOnboardingStepAction } from "../../lib/onboarding/actions";

interface Step1PersonalNameProps {
  initialFullName: string;
  initialPreferredName: string;
  initialLanguage: "en" | "te";
  backHref?: string;
  backLabel?: string;
}

export function Step1PersonalName({
  initialFullName,
  initialPreferredName,
  initialLanguage,
  backHref = "/",
  backLabel = "Back",
}: Step1PersonalNameProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialFullName);
  const [preferredName, setPreferredName] = useState(initialPreferredName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const previewName =
    preferredName.trim() || fullName.trim().split(/\s+/)[0] || "there";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const cleanFull = fullName.trim();
    const cleanPref = preferredName.trim();
    if (!cleanFull) {
      setError("Please enter your full name to continue.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const result = await saveOnboardingStepAction(1, {
        fullName: cleanFull,
        preferredName: cleanPref || cleanFull.split(/\s+/)[0],
        preferredLanguage: initialLanguage,
      });
      if (!result.ok) {
        setError(result.error || "Could not save your name. Please try again.");
        setSaving(false);
        return;
      }
      router.push("/onboarding/notifications");
      router.refresh();
    } catch {
      setError("Could not save your name. Please try again.");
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

        <div className="ob1-stepper-wrap" aria-label="Step 1 of 5">
          <div className="ob1-step-label">
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M16 4L9 2M15 8L6 8M16 12L9 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span>Step 1 of 5</span>
            <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
              <path d="M4 4L11 2M5 8L14 8M4 12L11 14" stroke="#E2B9C7" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
          <ol className="ob1-stepper">
            {[1, 2, 3, 4, 5].map((step) => (
              <li
                key={step}
                className={step === 1 ? "ob1-step is-active" : "ob1-step"}
                aria-current={step === 1 ? "step" : undefined}
              >
                <span className="ob1-step-dot">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="ob1-art">
          <SunLetterEnvelopeIllustration />
        </div>

        <div className="ob1-heading-block">
          <h1 className="ob1-title">
            What should we call you?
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
            Tell us your name so SunLetter can personalize your greetings,
            reminders, and daily messages.
          </p>
        </div>

        <form className="ob1-form" onSubmit={handleSubmit} noValidate>
          <label className="ob1-input-card">
            <span className="ob1-input-icon" aria-hidden="true">
              <User size={19} strokeWidth={1.8} />
            </span>
            <span className="ob1-input-divider" aria-hidden="true" />
            <input
              type="text"
              name="fullName"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError("");
              }}
              placeholder="Full Name"
              autoComplete="name"
              maxLength={100}
              required
              aria-label="Full Name"
            />
          </label>

          <label className="ob1-input-card">
            <span className="ob1-input-icon" aria-hidden="true">
              <Tag size={19} strokeWidth={1.8} />
            </span>
            <span className="ob1-input-divider" aria-hidden="true" />
            <input
              type="text"
              name="preferredName"
              value={preferredName}
              onChange={(e) => setPreferredName(e.target.value)}
              placeholder="Preferred Name or Nickname"
              autoComplete="nickname"
              maxLength={60}
              aria-label="Preferred Name or Nickname"
            />
          </label>

          <p className="ob1-hint">
            <Info size={15} strokeWidth={1.8} aria-hidden="true" />
            <span>
              We&apos;ll use this name in notifications and personalized messages.
            </span>
          </p>

          {error ? (
            <p className="ob1-error" role="alert">
              {error}
            </p>
          ) : null}

          <section
            className="ob1-preview-card"
            aria-label="Notification Preview"
          >
            <div className="ob1-preview-head">
              <span className="ob1-preview-bell" aria-hidden="true">
                <Bell size={18} strokeWidth={1.9} />
              </span>
              <span>Notification Preview</span>
            </div>
            <div className="ob1-preview-inner">
              <div className="ob1-preview-appicon" aria-hidden="true">
                <Logo />
              </div>
              <span className="ob1-preview-divider" aria-hidden="true" />
              <div className="ob1-preview-copy">
                <p className="ob1-preview-greeting">
                  Good morning, {previewName}{" "}
                  <span aria-hidden="true">☀️</span>
                </p>
                <p className="ob1-preview-sub">Your day is ready.</p>
              </div>
            </div>
          </section>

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
