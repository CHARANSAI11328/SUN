"use client";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Mail,
  Sprout,
  Target,
} from "lucide-react";
import { Logo } from "../Logo";

const STEP_LABELS = [
  "Your Name",
  "Notifications",
  "Timetable",
  "Confirm",
  "All Set",
];

const HIGHLIGHTS = [
  {
    icon: CalendarDays,
    label: "Your\nTimetable",
    tone: "is-lavender",
    href: "/timetable",
  },
  {
    icon: Bell,
    label: "Smart\nReminders",
    tone: "is-sunshine",
    href: "/onboarding/notifications",
  },
  {
    icon: Mail,
    label: "Personal\nSunLetters",
    tone: "is-blush",
    href: "/dashboard",
  },
  {
    icon: Target,
    label: "Goals &\nTasks",
    tone: "is-coral",
    href: "/dashboard",
  },
  {
    icon: Sprout,
    label: "And\nMore...",
    tone: "is-sage",
    href: "/dashboard",
  },
];

export function Step5AllSet({ preferredName }: { preferredName: string }) {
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
        <header className="ob5-header">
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
        </header>

        <ol className="ob4-stepper" aria-label="Onboarding completed">
          {STEP_LABELS.map((label, index) => {
            const isLast = index === STEP_LABELS.length - 1;
            return (
              <li
                key={label}
                className={
                  isLast ? "ob4-step is-done ob5-step-last" : "ob4-step is-done"
                }
                aria-current={isLast ? "step" : undefined}
              >
                <span className="ob4-step-dot">
                  <Check size={13} strokeWidth={3} />
                </span>
                <span className="ob4-step-label">{label}</span>
              </li>
            );
          })}
        </ol>

        <div className="ob5-banner-wrap">
          <Image
            src="/assets/all-set-desk-banner.jpg"
            width={1024}
            height={576}
            alt="A student stretching happily at her sunny desk with her sleeping cat, coffee mug, and laptop."
            className="ob5-banner-img"
            priority
          />
        </div>

        <div className="ob1-heading-block ob5-heading">
          <h1 className="ob4-title">
            You&apos;re all set, <span className="ob4-name">{displayName}!</span>{" "}
            <span className="ob4-heart" aria-hidden="true">
              ♡
            </span>
          </h1>
          <p className="ob1-subtitle">
            SunLetter is ready for you. Your timetable, reminders and little
            sunletters will now be part of your day.
          </p>
        </div>

        <section className="ob5-grid" aria-label="What is ready for you">
          {HIGHLIGHTS.map(({ icon: Icon, label, tone, href }) => (
            <Link key={label} href={href} className="ob5-mini-card">
              <span className={`ob5-mini-icon ${tone}`} aria-hidden="true">
                <Icon size={20} strokeWidth={1.9} />
              </span>
              <span className="ob5-mini-label">{label}</span>
            </Link>
          ))}
        </section>

        <Link href="/dashboard" className="ob1-continue ob5-cta">
          <span>Go to My SunLetter</span>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </div>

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
