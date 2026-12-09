"use client";
import Image from "next/image";
import Link from "next/link";
import { Check, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "../Logo";
import { logout } from "../../lib/auth/actions";
import { ONBOARDING_STEP_TITLES } from "./OnboardingProgress";

export function OnboardingLayout({
  currentStep,
  completedSteps,
  maxReachableStep,
  onSelectStep,
  illustration,
  asideExtra,
  singleColumn = false,
  children,
}: {
  currentStep: number;
  completedSteps: number[];
  maxReachableStep: number;
  onSelectStep: (step: number) => void;
  illustration?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    banner?: boolean;
  };
  asideExtra?: ReactNode;
  singleColumn?: boolean;
  children: ReactNode;
}) {
  const doneSet = new Set(completedSteps);

  return (
    <div className="ob-shell">
      <Image
        className="botanical"
        src="/assets/botanical.webp"
        width={1254}
        height={1254}
        alt=""
        aria-hidden="true"
      />
      <header className="ob-topbar">
        <div className="ob-topbar-left">
          <Link href="/" className="ob-brand-pill">
            <Logo />
            <span>SunLetter</span>
          </Link>
        </div>
        <form action={logout}>
          <button type="submit" className="ob-icon-btn">
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </header>

      <div className={`ob-grid ${singleColumn ? "ob-grid--single" : ""}`}>
        {!singleColumn && (
          <aside className="ob-aside" aria-label="Onboarding overview">
            {illustration && (
              <Image
                className={
                  illustration.banner ? "ob-aside-banner" : "ob-aside-art"
                }
                src={illustration.src}
                width={illustration.width}
                height={illustration.height}
                alt={illustration.alt}
                priority
              />
            )}

            {asideExtra}

            <ol className="ob-step-list">
              {ONBOARDING_STEP_TITLES.map((title, idx) => {
                const stepNum = idx + 1;
                const isActive = currentStep === stepNum;
                const isDone = doneSet.has(stepNum);
                const reachable = stepNum <= maxReachableStep;
                const state = isActive ? "active" : isDone ? "done" : "todo";

                return (
                  <li key={title} className="ob-step-item">
                    <button
                      type="button"
                      data-state={state}
                      disabled={!reachable}
                      onClick={() => reachable && onSelectStep(stepNum)}
                    >
                      <span className="ob-step-badge" aria-hidden="true">
                        {isDone && !isActive ? <Check size={14} /> : stepNum}
                      </span>
                      <span>{title}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}

        <main id="main" className="ob-main-card">
          {children}
        </main>
      </div>
    </div>
  );
}
