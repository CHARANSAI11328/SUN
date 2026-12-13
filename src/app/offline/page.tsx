"use client";

import Link from "next/link";
import { Home, RotateCw, WifiOff } from "lucide-react";
import { Logo } from "../../components/Logo";

export default function OfflinePage() {
  return (
    <main
      id="main"
      className="min-h-[100svh] flex items-center justify-center px-5 py-10"
    >
      <section
        aria-labelledby="offline-title"
        className="w-full max-w-md rounded-[28px] border p-7 sm:p-9 text-center shadow-sm"
        style={{
          background: "var(--surface-strong, rgba(255, 255, 255, 0.92))",
          borderColor: "var(--border-soft, #eae1f0)",
          boxShadow: "var(--shadow-soft, 0 10px 28px rgba(128, 101, 164, 0.08))",
        }}
      >
        <div className="mx-auto mb-5 flex items-center justify-center gap-3">
          <Logo />
          <span
            className="text-2xl font-semibold tracking-tight"
            style={{
              fontFamily: "var(--display, Georgia, serif)",
              color: "var(--focus, #543775)",
            }}
          >
            SunLetter
          </span>
        </div>

        <div
          className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{
            background: "var(--lavender-soft, #f2eaf8)",
            color: "var(--plum, #694790)",
          }}
          aria-hidden="true"
        >
          <WifiOff size={26} />
        </div>

        <h1
          id="offline-title"
          className="text-2xl sm:text-3xl font-semibold mb-3"
          style={{
            fontFamily: "var(--display, Georgia, serif)",
            color: "var(--ink, #392d4d)",
          }}
        >
          You&apos;re offline right now
        </h1>

        <p
          className="text-[15px] leading-relaxed mb-7"
          style={{ color: "var(--muted, #756b80)" }}
        >
          It looks like your internet connection paused. Reconnect to sync your
          classes, tasks, and Sun AI study notes.
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="button min-h-[48px] w-full rounded-[18px] px-5 py-3 text-[15px] font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <RotateCw size={18} aria-hidden="true" />
            Try Again
          </button>

          <Link
            href="/dashboard"
            className="min-h-[48px] w-full rounded-[18px] border px-5 py-3 text-[15px] font-semibold inline-flex items-center justify-center gap-2 no-underline transition-colors"
            style={{
              background: "var(--cream, #fff9ef)",
              borderColor: "var(--border, #d8cce0)",
              color: "var(--focus, #543775)",
            }}
          >
            <Home size={18} aria-hidden="true" />
            Back to Dashboard
          </Link>

          <Link
            href="/"
            className="min-h-[44px] inline-flex items-center justify-center text-sm font-semibold underline-offset-4 hover:underline"
            style={{ color: "var(--plum, #694790)" }}
          >
            Go to SunLetter Home
          </Link>
        </div>
      </section>
    </main>
  );
}
