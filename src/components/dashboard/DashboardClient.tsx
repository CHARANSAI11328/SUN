"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Backpack,
  Bell,
  BusFront,
  CalendarDays,
  Check,
  CheckSquare,
  FileText,
  Headphones,
  Home,
  Info,
  Moon,
  Play,
  Plus,
  Sparkles,
  Trash2,
  User,
  Utensils,
} from "lucide-react";
import { Logo } from "../Logo";
import { SunLetterEnvelopeIllustration } from "../onboarding/SunLetterEnvelopeIllustration";
import {
  createFocusTaskAction,
  deleteFocusTaskAction,
  toggleFocusTaskAction,
  type FocusTaskRow,
} from "../../lib/dashboard/actions";
import { syncTimezoneAction } from "../../lib/profile/actions";
import type { TimetableEntry } from "../../lib/timetable/types";

export interface DashboardDataProps {
  preferredName: string;
  greeting: string;
  dateLabel: string;
  todayClasses: TimetableEntry[];
  nextClass: TimetableEntry | null;
  hasTimetable: boolean;
  remindersActive: boolean;
  initialTasks: FocusTaskRow[];
}

export function DashboardClient({
  preferredName,
  greeting,
  dateLabel,
  todayClasses,
  nextClass,
  hasTimetable,
  remindersActive,
  initialTasks,
}: DashboardDataProps) {
  const [tasks, setTasks] = useState<FocusTaskRow[]>(initialTasks);
  const [newTask, setNewTask] = useState("");
  const [taskBusy, setTaskBusy] = useState(false);
  const [taskError, setTaskError] = useState("");
  const [localGreeting, setLocalGreeting] = useState(greeting);
  const [localDateLabel, setLocalDateLabel] = useState(dateLabel);

  const taskInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateLocalHeader = () => {
      const now = new Date();
      const hour = now.getHours();
      const nextGreeting =
        hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
      const nextDateLabel = new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(now);
      setLocalGreeting(nextGreeting);
      setLocalDateLabel(nextDateLabel);
    };

    updateLocalHeader();
    const timer = setInterval(updateLocalHeader, 60_000);

    try {
      const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (browserTz) {
        void syncTimezoneAction(browserTz);
      }
    } catch {
      // Ignore if Intl is unavailable
    }

    return () => clearInterval(timer);
  }, []);

  async function handleAddTask(event: FormEvent) {
    event.preventDefault();
    if (taskBusy) return;
    const clean = newTask.trim();
    if (!clean) return;

    setTaskBusy(true);
    setTaskError("");
    const res = await createFocusTaskAction(clean, false);
    if (!res.ok || !res.task) {
      setTaskError(res.error || "Could not add task.");
    } else {
      setTasks((prev) => [res.task!, ...prev]);
      setNewTask("");
    }
    setTaskBusy(false);
  }

  async function handleToggleTask(task: FocusTaskRow) {
    const nextDone = !task.completed;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: nextDone } : t)),
    );
    const res = await toggleFocusTaskAction(task.id, nextDone);
    if (!res.ok) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, completed: task.completed } : t,
        ),
      );
      setTaskError(res.error || "Could not update task.");
    }
  }

  async function handleDeleteTask(taskId: string) {
    const previous = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const res = await deleteFocusTaskAction(taskId);
    if (!res.ok) {
      setTasks(previous);
      setTaskError(res.error || "Could not delete task.");
    }
  }

  const displayName = preferredName.trim() || "there";
  const openTasks = tasks.filter(
    (t) => !t.completed && t.status !== "completed",
  );
  const doneTasks = tasks.filter(
    (t) => t.completed || t.status === "completed",
  );
  const pendingCount = openTasks.length;
  const visibleTasks = [...openTasks, ...doneTasks].slice(0, 6);

  return (
    <main id="main" className="dash-shell home-shell">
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

      <div className="dash-container">
        {/* Top Bar */}
        <header className="dash-topbar">
          <Link
            href="/onboarding/notifications"
            className="dash-circle-btn"
            aria-label="Notification preferences"
          >
            <Bell size={19} strokeWidth={1.9} />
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
          <Link
            href="/profile"
            className="dash-circle-btn"
            aria-label="My Profile"
          >
            <User size={19} strokeWidth={1.9} />
          </Link>
        </header>

        <div className="home-morning">
          <section className="dash-greeting-block" aria-label="Daily greeting">
            <h1 className="dash-greeting">
              {localGreeting},{" "}
              <span className="dash-greeting-name">{displayName}</span>{" "}
              <span className="ob4-heart" aria-hidden="true">
                ♡
              </span>
            </h1>
            <p className="dash-sub">Here’s what’s on your plate today.</p>
            <div className="dash-date-pill">
              <CalendarDays size={15} strokeWidth={2} aria-hidden="true" />
              <span>{localDateLabel}</span>
            </div>
          </section>

          {/* Sunny Desk Illustration Banner */}
          <div className="dash-hero-banner">
            <Image
              src="/assets/all-set-desk-banner.jpg"
              width={1024}
              height={576}
              alt="A student looking out at the sunrise from her study desk."
              className="dash-hero-img"
              priority
            />
          </div>
        </div>
        {/* Today's Classes */}
        <section className="dash-card" aria-labelledby="today-classes-title">
          <div className="dash-card-head">
            <h2 id="today-classes-title" className="dash-card-title">
              <CalendarDays size={19} strokeWidth={2} aria-hidden="true" />
              <span>Today&apos;s Classes</span>
            </h2>
            {todayClasses.length > 0 && (
              <Link href="/timetable" className="dash-next-pill">
                <Play size={11} fill="currentColor" aria-hidden="true" />
                <span>
                  {nextClass
                    ? `Next: ${nextClass.subject.name} at ${nextClass.startTime}`
                    : hasTimetable
                      ? "View timetable"
                      : "Set up timetable"}
                </span>
              </Link>
            )}
          </div>

          <div className="dash-classes-body">
            <Image
              src="/assets/books-potted-plant.webp"
              width={184}
              height={184}
              alt=""
              className="dash-books-art"
              aria-hidden="true"
            />
            {todayClasses.length > 0 ? (
              <ul className="dash-schedule-list">
                {todayClasses.map((entry) => {
                  const isBreak =
                    entry.sessionType === "break" ||
                    entry.sessionType === "free";
                  const isNext = nextClass?.id === entry.id;
                  return (
                    <li
                      key={entry.id}
                      className={
                        isBreak
                          ? "dash-class-row is-break"
                          : isNext
                            ? "dash-class-row is-next"
                            : "dash-class-row"
                      }
                    >
                      {isBreak ? (
                        <>
                          <Utensils
                            size={14}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <span className="dash-class-name">
                            {entry.subject.name || "Break"}
                          </span>
                          <span className="dash-time-chip">
                            {entry.startTime} – {entry.endTime}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="dash-time-chip">
                            {entry.startTime} – {entry.endTime}
                          </span>
                          <span className="dash-class-name">
                            {entry.subject.name}
                            {entry.room ? ` (${entry.room})` : ""}
                          </span>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="dash-empty-box">
                <p>
                  {hasTimetable
                    ? "No classes scheduled for today."
                    : "You haven't added a timetable yet."}
                </p>
                <Link
                  href={hasTimetable ? "/timetable" : "/timetable/setup"}
                  className="dash-setup-link"
                >
                  {hasTimetable ? "Open weekly view" : "Set up timetable"}
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Journey Mode */}
        <section className="dash-card" aria-labelledby="journey-mode-title">
          <div className="dash-journey-head">
            <div>
              <h2 id="journey-mode-title" className="dash-card-title">
                <BusFront size={19} strokeWidth={2} aria-hidden="true" />
                <span>Journey Mode</span>
              </h2>
              <p className="dash-journey-sub">
                A study break for your commute.
              </p>
            </div>
            <Image
              src="/assets/sunset-bus-banner.webp"
              width={192}
              height={104}
              alt=""
              className="dash-journey-art"
              aria-hidden="true"
            />
          </div>

          <div className="dash-journey-actions">
            <Link href="/sun-ai?mode=learn" className="dash-pill-action">
              <Headphones size={16} aria-hidden="true" />
              <span>Listen to concept</span>
            </Link>
            <Link href="/sun-ai?mode=summary" className="dash-pill-action">
              <FileText size={16} aria-hidden="true" />
              <span>Quick summary</span>
            </Link>
            <Link href="/sun-ai?mode=doubt" className="dash-pill-action">
              <Sparkles size={16} aria-hidden="true" />
              <span>Ask SUN AI</span>
            </Link>
          </div>

          <p className="dash-info-note">
            <Info size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>
              SUN AI can explain your material, read it aloud, and answer doubts
              by text during your journey.
            </span>
          </p>
        </section>

        {/* Pending for You */}
        <section className="dash-card" aria-labelledby="pending-tasks-title">
          <div className="dash-card-head">
            <h2 id="pending-tasks-title" className="dash-card-title">
              <CheckSquare size={19} strokeWidth={2} aria-hidden="true" />
              <span>Pending for You</span>
            </h2>
            <Link
              href="/onboarding/notifications?from=dashboard"
              className={
                remindersActive
                  ? "dash-status-pill"
                  : "dash-status-pill is-paused"
              }
            >
              <Check size={12} strokeWidth={2.8} aria-hidden="true" />
              <span>
                {remindersActive ? "Reminders active" : "Reminders paused"}
              </span>
            </Link>
          </div>

          <div className="dash-tasks-body">
            <div className="dash-env-art" aria-hidden="true">
              <SunLetterEnvelopeIllustration />
            </div>
            <div>
              {visibleTasks.length > 0 ? (
                <ul className="dash-task-list">
                  {visibleTasks.map((task) => (
                    <li key={task.id} className="dash-task-item">
                      <input
                        type="checkbox"
                        className="dash-task-check"
                        checked={task.completed}
                        onChange={() => handleToggleTask(task)}
                        aria-label={task.title}
                      />
                      <span
                        className={
                          task.completed
                            ? "dash-task-label is-done"
                            : "dash-task-label"
                        }
                      >
                        {task.title}
                      </span>
                      <button
                        type="button"
                        className="dash-task-del"
                        onClick={() => handleDeleteTask(task.id)}
                        aria-label={`Remove ${task.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dash-sub" style={{ marginBottom: "8px" }}>
                  No pending items yet. Add one below!
                </p>
              )}

              <form className="dash-add-task" onSubmit={handleAddTask}>
                <input
                  ref={taskInputRef}
                  type="text"
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="Add an assignment or reminder…"
                  maxLength={140}
                  aria-label="New task"
                />
                <button type="submit" disabled={taskBusy}>
                  <Plus size={14} style={{ display: "inline" }} /> Add
                </button>
              </form>
              {taskError ? (
                <p className="ob1-error" role="alert" style={{ marginTop: 8 }}>
                  {taskError}
                </p>
              ) : null}
              <div className="dash-tasks-footer">
                {tasks.length > visibleTasks.length ? (
                  <span className="dash-sub">
                    Showing {visibleTasks.length} of {tasks.length} items
                  </span>
                ) : (
                  <span />
                )}
                <Link href="/tasks" className="tt-pill-link dash-view-all-link">
                  View all in Tasks →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Tonight's little reminder */}
        <section
          className="dash-card dash-tonight-card"
          aria-labelledby="tonight-title"
        >
          <div className="dash-tonight-copy">
            <h2 id="tonight-title" className="dash-card-title">
              <Moon size={18} strokeWidth={2} aria-hidden="true" />
              <span>Tonight&apos;s little reminder</span>
            </h2>
            <p>
              {pendingCount > 0
                ? `You have ${pendingCount} pending ${pendingCount === 1 ? "item" : "items"} to wrap up before sleep.`
                : "Before sleep, SunLetter will remind you what to pack for tomorrow and any work left to finish."}
            </p>
          </div>
          <div className="dash-tonight-icon" aria-hidden="true">
            <Backpack size={26} strokeWidth={1.8} />
          </div>
        </section>
      </div>

      {/* Bottom Navigation Bar */}
      <nav className="dash-bottom-nav" aria-label="Main navigation">
        <Link href="/dashboard" className="dash-nav-item is-active">
          <Home size={20} strokeWidth={2} />
          <span>Home</span>
        </Link>
        <Link href="/timetable" className="dash-nav-item">
          <CalendarDays size={20} strokeWidth={1.9} />
          <span>Timetable</span>
        </Link>
        <Link href="/sun-ai" className="dash-nav-item">
          <Sparkles size={20} strokeWidth={1.9} />
          <span>SUN AI</span>
        </Link>
        <Link href="/tasks" className="dash-nav-item">
          <CheckSquare size={20} strokeWidth={1.9} />
          <span>Tasks</span>
        </Link>
        <Link href="/profile" className="dash-nav-item">
          <User size={20} strokeWidth={1.9} />
          <span>Profile</span>
        </Link>
      </nav>
    </main>
  );
}
