"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import {
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  Home,
  Settings2,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { Logo } from "../Logo";
import { weekdays } from "../../lib/timetable/logic";
import type { Weekday } from "../../lib/timetable/types";

const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/timetable", label: "Timetable", icon: CalendarDays },
  { href: "/sun-ai", label: "Sun AI", icon: Sparkles },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/profile", label: "Profile", icon: User },
] as const;

export function TimetableShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/timetable";
  return (
    <div className="tt-shell">
      <header className="tt-brand">
        <Link href="/dashboard" aria-label="SunLetter home">
          <Logo />
          <span>
            SunLetter<small>A little sunshine in your everyday life.</small>
          </span>
        </Link>
        <span className="tt-brand-note">
          A little structure. A lighter day.
        </span>
      </header>
      <div className="tt-workspace">
        <aside className="tt-sidebar">
          <p>Your college week</p>
          <Link href="/timetable">
            <CalendarDays size={19} /> My timetable
          </Link>
          <Link href="/timetable/setup">
            <Check size={19} /> Set up a timetable
          </Link>
          <Link href="/timetable/manage">
            <Settings2 size={19} /> Manage timetables
          </Link>
          <Link href="/dashboard">
            <Home size={19} /> Back to home
          </Link>
          <Image
            src="/assets/books-potted-plant.webp"
            alt=""
            width={200}
            height={200}
          />
          <p>
            Make room for learning.
            <br />
            And a little breathing space.
          </p>
        </aside>
        <main id="main" className="tt-main">
          {children}
        </main>
      </div>
      <nav className="tt-mobile-nav" aria-label="Main navigation">
        {mobileNavItems.map(({ href, label, icon: Icon }) => {
          const isActive =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={isActive ? "is-active" : undefined}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={isActive ? 2 : 1.9} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
export function PageHeading({
  title,
  description,
  back = "/timetable",
  children,
}: {
  title: string;
  description?: string;
  back?: string;
  children?: ReactNode;
}) {
  return (
    <header className="tt-heading">
      <Link className="tt-back" href={back}>
        <ChevronLeft size={18} /> Back
      </Link>
      <Image
        className="tt-botanical"
        src="/assets/botanical.webp"
        width={120}
        height={120}
        alt=""
      />
      <div className="tt-heading-row">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
export function Illustration({
  kind = "upload",
}: {
  kind?: "upload" | "confirmed" | "error";
}) {
  return (
    <Image
      className="tt-illustration"
      src={`/assets/${kind === "error" ? "worried-cloud" : kind === "confirmed" ? "timetable-confirmed" : "timetable-upload"}.webp`}
      width={360}
      height={290}
      alt=""
      priority={kind === "upload"}
    />
  );
}
export function StatePanel({
  title,
  message,
  kind = "empty",
  children,
}: {
  title: string;
  message: string;
  kind?: "empty" | "error" | "loading" | "pending";
  children?: ReactNode;
}) {
  return (
    <section
      className={`tt-state tt-state-${kind}`}
      role={kind === "error" ? "alert" : "status"}
    >
      <Illustration kind={kind === "error" ? "error" : "upload"} />
      {kind === "loading" && <div className="tt-spinner" aria-hidden="true" />}
      <h2>{title}</h2>
      <p>{message}</p>
      {children}
    </section>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <p
      className={`tt-notice ${error ? "tt-notice-error" : ""}`}
      role={error ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
export function WeekdaySelector({
  value,
  onChange,
  today,
}: {
  value: Weekday;
  onChange: (day: Weekday) => void;
  today?: Weekday;
}) {
  return (
    <div className="tt-days" aria-label="Choose a weekday">
      {weekdays.map((day) => (
        <button
          type="button"
          key={day.value}
          aria-pressed={day.value === value}
          aria-label={`${day.label}${today === day.value ? ", today" : ""}`}
          onClick={() => onChange(day.value)}
        >
          {day.short}
          <span>{day.value === today ? "Today" : ""}</span>
        </button>
      ))}
    </div>
  );
}
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div className="tt-segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    const prior = document.activeElement as HTMLElement | null;
    el?.showModal();
    return () => {
      el?.close();
      prior?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="tt-dialog"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const dialog = event.currentTarget;
        const controls = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ).filter(
          (element) =>
            element.closest("dialog") === dialog &&
            element.getClientRects().length > 0,
        );
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (!first) {
          event.preventDefault();
          dialog.focus();
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tt-dialog-inner">
        <div className="tt-row">
          <h2>{title}</h2>
          <button
            type="button"
            className="tt-icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function ConfirmDialog({
  title,
  message,
  onConfirm,
  onClose,
  busy = false,
}: {
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p>{message}</p>
      <div className="tt-actions">
        <button
          type="button"
          className="tt-button tt-secondary"
          autoFocus
          disabled={busy}
          onClick={onClose}
        >
          Keep it
        </button>
        <button
          type="button"
          className="tt-button"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Please wait…" : "Confirm"}
        </button>
      </div>
    </Dialog>
  );
}
