"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Pencil,
  User,
} from "lucide-react";
import { Logo } from "../Logo";

export interface Step4SummaryProps {
  preferredName: string;
  notificationsSummary: string;
  timetableSummary: string;
  timetableReady: boolean;
}

const STEP_LABELS = [
  "Your Name",
  "Notifications",
  "Timetable",
  "Confirm",
  "All Set",
];

export function Step4ConfirmSummary({
  preferredName,
  notificationsSummary,
  timetableSummary,
  timetableReady,
}: Step4SummaryProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);

  function handleConfirm() {
    if (confirming) return;
    setConfirming(true);
    router.push("/onboarding/complete");
    router.refresh();
  }

  const displayName = preferredName.trim() || "there";

  return (
    <main id="main" className="ob1-shell ob4-shell">
      <Image
        className="ob1-botanical-tr"
        src="/assets/botanical.webp"
        width={1254}
        height={1254}
        alt=""
        aria-hidden="true"
      />

      <div className="ob1-container">
        <header className="ob4-header">
          <Link
            href="/onboarding/timetable"
            className="ob1-back"
            aria-label="Back to Step 3"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </Link>
          <div className="ob4-brand-col">
            <div className="ob4-brand-top">
              <Logo />
              <span className="ob1-wordmark">SunLetter</span>
            </div>
            <p className="ob4-tagline">
              A little sunshine in your everyday life.{" "}
              <span aria-hidden="true">♡</span>
            </p>
          </div>
          <span className="ob4-step-pill">Step 4 of 5</span>
        </header>

        <ol className="ob4-stepper" aria-label="Onboarding progress">
          {STEP_LABELS.map((label, index) => {
            const stepNum = index + 1;
            const isDone = stepNum < 4;
            const isActive = stepNum === 4;
            return (
              <li
                key={label}
                className={
                  isActive
                    ? "ob4-step is-active"
                    : isDone
                      ? "ob4-step is-done"
                      : "ob4-step"
                }
                aria-current={isActive ? "step" : undefined}
              >
                <span className="ob4-step-dot">
                  {isDone ? <Check size={13} strokeWidth={3} /> : null}
                </span>
                <span className="ob4-step-label">{label}</span>
              </li>
            );
          })}
        </ol>

        <div className="ob3-banner-wrap ob4-banner">
          <Image
            src="/assets/timetable-desk-banner.jpg"
            width={1024}
            height={512}
            alt="A student smiling at her confirmed study schedule on her laptop."
            className="ob3-banner-img"
            priority
          />
        </div>

        <div className="ob1-heading-block ob4-heading">
          <h1 className="ob4-title">
            Looks good, <span className="ob4-name">{displayName}!</span>{" "}
            <span className="ob4-heart" aria-hidden="true">
              ♡
            </span>
          </h1>
          <p className="ob1-subtitle">
            We&apos;ve set up everything for you. Take a quick look and confirm
            to continue.
          </p>
        </div>

        <section className="ob4-summary-card" aria-label="Setup summary">
          <div className="ob4-row">
            <span className="ob4-row-icon is-lavender" aria-hidden="true">
              <User size={19} strokeWidth={1.8} />
            </span>
            <div className="ob4-row-copy">
              <span className="ob4-row-title">Name</span>
              <span className="ob4-row-val">{displayName}</span>
            </div>
            <Link href="/onboarding" className="ob4-edit-btn">
              <Pencil size={13} strokeWidth={2} aria-hidden="true" />
              <span>Edit</span>
            </Link>
          </div>

          <div className="ob4-row">
            <span className="ob4-row-icon is-sunshine" aria-hidden="true">
              <Bell size={19} strokeWidth={1.8} />
            </span>
            <div className="ob4-row-copy">
              <span className="ob4-row-title">Notifications</span>
              <span className="ob4-row-val">{notificationsSummary}</span>
            </div>
            <Link href="/onboarding/notifications" className="ob4-edit-btn">
              <Pencil size={13} strokeWidth={2} aria-hidden="true" />
              <span>Edit</span>
            </Link>
          </div>

          <div className="ob4-row">
            <span className="ob4-row-icon is-blush" aria-hidden="true">
              <CalendarDays size={19} strokeWidth={1.8} />
            </span>
            <div className="ob4-row-copy">
              <span className="ob4-row-title">Timetable</span>
              <span className="ob4-row-val">{timetableSummary}</span>
            </div>
            <div className="ob4-row-actions">
              <Link href="/onboarding/timetable" className="ob4-edit-btn">
                <Pencil size={13} strokeWidth={2} aria-hidden="true" />
                <span>Edit</span>
              </Link>
              {timetableReady ? (
                <span
                  className="ob4-ready-badge"
                  aria-label="Timetable ready"
                  title="Timetable ready"
                >
                  <Check size={12} strokeWidth={3} />
                </span>
              ) : null}
            </div>
          </div>
        </section>

        <button
          type="button"
          className="ob1-continue ob4-continue"
          onClick={handleConfirm}
          disabled={confirming}
          aria-busy={confirming}
        >
          <span>{confirming ? "Continuing…" : "Confirm & Continue"}</span>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      </div>

      {/* Soft pastel hills + rising sun footer accent */}
      <svg
        className="ob4-footer-hills"
        viewBox="0 0 430 68"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <circle cx="285" cy="48" r="18" fill="#F8D27A" opacity="0.7" />
        <path
          d="M0 36C75 18 150 26 225 42C300 58 365 32 430 28V68H0V36Z"
          fill="#EADAF4"
          opacity="0.72"
        />
        <path
          d="M0 50C90 36 175 56 265 44C335 35 390 46 430 40V68H0V50Z"
          fill="#DFCAEE"
          opacity="0.75"
        />
      </svg>
    </main>
  );
}
