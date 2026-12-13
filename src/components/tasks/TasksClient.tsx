"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  FileText,
  Flame,
  Home,
  Laptop,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Logo } from "../Logo";
import {
  createFocusTaskAction,
  deleteFocusTaskAction,
  toggleFocusTaskAction,
  type AssignmentStatus,
  type FocusTaskRow,
} from "../../lib/dashboard/actions";

interface TasksClientProps {
  initialTasks: FocusTaskRow[];
  subjects: string[];
  todayIso: string;
}

type FilterTab = "all" | "pending" | "in_progress" | "completed";

function daysUntil(dueDate: string | null, todayIso: string): number | null {
  if (!dueDate) return null;
  const due = new Date(`${dueDate}T00:00:00Z`).getTime();
  const today = new Date(`${todayIso}T00:00:00Z`).getTime();
  if (Number.isNaN(due) || Number.isNaN(today)) return null;
  return Math.round((due - today) / 86_400_000);
}

function formatDueDate(iso: string | null): string {
  if (!iso) return "No due date";
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
}

function formatCompletedDate(iso: string | null): string {
  if (!iso) return "Completed";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Completed";
  return `Completed on ${new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
  }).format(d)}`;
}

export function TasksClient({
  initialTasks,
  subjects,
  todayIso,
}: TasksClientProps) {
  const [tasks, setTasks] = useState<FocusTaskRow[]>(initialTasks);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<"pending" | "in_progress">("pending");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        setModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, saving]);

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (!title.trim()) {
      setError("Please enter an assignment title.");
      return;
    }

    setSaving(true);
    setError("");
    const res = await createFocusTaskAction(title.trim(), false, {
      description,
      subjectName,
      dueDate: dueDate || null,
      status,
    });

    if (!res.ok || !res.task) {
      setError(res.error || "Could not save assignment.");
      setSaving(false);
      return;
    }

    setTasks((prev) => [res.task!, ...prev]);
    setTitle("");
    setDescription("");
    setSubjectName("");
    setDueDate("");
    setStatus("pending");
    setSaving(false);
    setModalOpen(false);
  }

  async function handleToggle(task: FocusTaskRow) {
    setActionError("");
    const nextDone = !task.completed;
    const nextStatus: AssignmentStatus = nextDone ? "completed" : "pending";
    const nextCompletedAt = nextDone ? new Date().toISOString() : null;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              completed: nextDone,
              status: nextStatus,
              completed_at: nextCompletedAt,
            }
          : t,
      ),
    );

    const res = await toggleFocusTaskAction(task.id, nextDone, nextStatus);
    if (!res.ok) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      setActionError(res.error || "Could not update assignment.");
    }
  }

  async function handleStatusToggle(task: FocusTaskRow) {
    setActionError("");
    const nextStatus: AssignmentStatus =
      task.status === "in_progress" ? "pending" : "in_progress";

    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              completed: false,
              status: nextStatus,
              completed_at: null,
            }
          : t,
      ),
    );

    const res = await toggleFocusTaskAction(task.id, false, nextStatus);
    if (!res.ok) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)));
      setActionError(res.error || "Could not update assignment status.");
    }
  }

  async function handleDelete(taskId: string) {
    setActionError("");
    const previous = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    const res = await deleteFocusTaskAction(taskId);
    if (!res.ok) {
      setTasks(previous);
      setActionError(res.error || "Could not delete assignment.");
    }
  }

  const totalCount = tasks.length;
  const completedTasks = tasks.filter(
    (t) => t.completed || t.status === "completed",
  );
  const openTasks = tasks.filter(
    (t) => !t.completed && t.status !== "completed",
  );
  const dueSoonTasks = openTasks.filter((t) => {
    const diff = daysUntil(t.due_date, todayIso);
    return diff !== null && diff <= 4;
  });
  const upcomingAllCount = openTasks.filter((t) => {
    const diff = daysUntil(t.due_date, todayIso);
    return diff === null || diff > 4;
  }).length;
  const thisWeekCount = openTasks.filter((t) => {
    const diff = daysUntil(t.due_date, todayIso);
    return diff !== null && diff >= 0 && diff <= 7;
  }).length;

  const filteredOpen = openTasks.filter((t) => {
    if (filter === "completed") return false;
    if (filter === "in_progress") return t.status === "in_progress";
    if (filter === "pending") return t.status !== "in_progress";
    return true;
  });

  const dueSoonList = filteredOpen.filter((t) => {
    const diff = daysUntil(t.due_date, todayIso);
    return diff !== null && diff <= 4;
  });
  const upcomingList = filteredOpen.filter((t) => {
    const diff = daysUntil(t.due_date, todayIso);
    return diff === null || diff > 4;
  });

  return (
    <main id="main" className="dash-shell tasks-shell">
      <Image
        className="ob1-botanical-tr"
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
            href="/dashboard"
            className="dash-circle-btn"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft size={19} strokeWidth={2} />
          </Link>
          <div className="ob4-brand-col">
            <div className="ob4-brand-top">
              <Logo />
              <span className="ob1-wordmark">SunLetter</span>
            </div>
          </div>
          <Link
            href="/timetable"
            className="dash-circle-btn"
            aria-label="Timetable"
          >
            <CalendarDays size={19} strokeWidth={1.9} />
          </Link>
        </header>

        {/* Hero Row */}
        <section className="tasks-hero" aria-label="Assignments & Deadlines">
          <div className="tasks-hero-left">
            <div className="tasks-hero-badge" aria-hidden="true">
              <CheckSquare size={22} strokeWidth={2} />
            </div>
            <div>
              <h1>
                Assignments &amp; Deadlines{" "}
                <span className="ob4-heart" aria-hidden="true">
                  ♡
                </span>
              </h1>
              <p>Never miss a submission again.</p>
            </div>
          </div>
          <div className="tasks-hero-art">
            <Image
              src="/assets/study-planner-latte.webp"
              width={240}
              height={140}
              alt=""
              aria-hidden="true"
            />
          </div>
        </section>

        {/* Segmented Filter */}
        <div className="tasks-tabs" role="tablist" aria-label="Filter tasks">
          {(
            [
              ["all", "All"],
              ["pending", "Pending"],
              ["in_progress", "In Progress"],
              ["completed", "Completed"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? "tasks-tab is-active" : "tasks-tab"}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 4 Summary Stat Cards */}
        <section className="tasks-stats" aria-label="Assignment statistics">
          <div className="tasks-stat-card is-lavender">
            <FileText size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{totalCount}</strong>
            <span>Total</span>
          </div>
          <div className="tasks-stat-card is-sunshine">
            <Clock size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{dueSoonTasks.length}</strong>
            <span>Due Soon</span>
          </div>
          <div className="tasks-stat-card is-sage">
            <CheckCircle2 size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{completedTasks.length}</strong>
            <span>Completed</span>
          </div>
          <div className="tasks-stat-card is-sky">
            <Calendar size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{thisWeekCount}</strong>
            <span>This Week</span>
          </div>
        </section>

        {actionError ? (
          <div className="tasks-error-banner" role="alert">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError("")}
              aria-label="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        ) : null}

        <div className="assignment-lists">
          {filter !== "completed" && dueSoonList.length > 0 ? (
            <section className="dash-card tasks-section" aria-label="Due Soon">
              <div className="dash-card-head">
                <h2 className="dash-card-title">
                  <Flame size={18} className="tasks-flame" aria-hidden="true" />
                  <span>Due Soon</span>
                </h2>
                {filter !== "all" ? (
                  <button
                    type="button"
                    className="tt-pill-link"
                    onClick={() => setFilter("all")}
                  >
                    Show all ({dueSoonTasks.length})
                  </button>
                ) : null}
              </div>
              <div className="tasks-list">
                {dueSoonList.map((task) => {
                  const diff = daysUntil(task.due_date, todayIso);
                  const inProgress = task.status === "in_progress";
                  return (
                    <article key={task.id} className="tasks-item is-due">
                      <span
                        className="tasks-item-icon is-due"
                        aria-hidden="true"
                      >
                        <Laptop size={18} />
                      </span>
                      <div className="tasks-item-body">
                        <h3>{task.title}</h3>
                        {task.description ? <p>{task.description}</p> : null}
                        <div className="tasks-item-pills">
                          {task.subject_name ? (
                            <span className="tasks-subject-pill">
                              {task.subject_name}
                            </span>
                          ) : null}
                          {inProgress ? (
                            <span className="tasks-progress-pill">
                              In Progress
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="tasks-item-meta">
                        <span className="tasks-due-date">
                          <Calendar size={12} aria-hidden="true" />
                          {formatDueDate(task.due_date)}
                        </span>
                        {diff !== null ? (
                          <span className="tasks-days-left is-urgent">
                            {diff < 0
                              ? `${Math.abs(diff)}d overdue`
                              : diff === 0
                                ? "Due today"
                                : `${diff} ${diff === 1 ? "day" : "days"} left`}
                          </span>
                        ) : null}
                      </div>
                      <div className="tasks-item-actions">
                        <button
                          type="button"
                          className={
                            inProgress
                              ? "tasks-status-btn is-running"
                              : "tasks-status-btn"
                          }
                          onClick={() => handleStatusToggle(task)}
                          aria-label={
                            inProgress
                              ? `Pause ${task.title}`
                              : `Start ${task.title}`
                          }
                        >
                          {inProgress ? (
                            <>
                              <Pause size={13} aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play size={13} aria-hidden="true" />
                              <span>Start</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="tasks-check-circle"
                          onClick={() => handleToggle(task)}
                          aria-label={`Mark ${task.title} completed`}
                        >
                          <span className="tasks-check-dot" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="dash-task-del"
                          onClick={() => handleDelete(task.id)}
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Upcoming Section */}
          {filter !== "completed" &&
          (upcomingList.length > 0 || dueSoonList.length === 0) ? (
            <section className="dash-card tasks-section" aria-label="Upcoming">
              <div className="dash-card-head">
                <h2 className="dash-card-title">
                  <BookOpen size={18} aria-hidden="true" />
                  <span>Upcoming</span>
                </h2>
                {filter !== "all" ? (
                  <button
                    type="button"
                    className="tt-pill-link"
                    onClick={() => setFilter("all")}
                  >
                    Show all ({upcomingAllCount})
                  </button>
                ) : null}
              </div>
              {upcomingList.length > 0 ? (
                <div className="tasks-list">
                  {upcomingList.map((task) => {
                    const diff = daysUntil(task.due_date, todayIso);
                    const inProgress = task.status === "in_progress";
                    return (
                      <article key={task.id} className="tasks-item">
                        <span className="tasks-item-icon" aria-hidden="true">
                          <BookOpen size={18} />
                        </span>
                        <div className="tasks-item-body">
                          <h3>{task.title}</h3>
                          {task.description ? <p>{task.description}</p> : null}
                          <div className="tasks-item-pills">
                            {task.subject_name ? (
                              <span className="tasks-subject-pill">
                                {task.subject_name}
                              </span>
                            ) : null}
                            {inProgress ? (
                              <span className="tasks-progress-pill">
                                In Progress
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="tasks-item-meta">
                          <span className="tasks-due-date">
                            <Calendar size={12} aria-hidden="true" />
                            {formatDueDate(task.due_date)}
                          </span>
                          {diff !== null ? (
                            <span className="tasks-days-left">
                              {diff} {diff === 1 ? "day" : "days"} left
                            </span>
                          ) : null}
                        </div>
                        <div className="tasks-item-actions">
                          <button
                            type="button"
                            className={
                              inProgress
                                ? "tasks-status-btn is-running"
                                : "tasks-status-btn"
                            }
                            onClick={() => handleStatusToggle(task)}
                            aria-label={
                              inProgress
                                ? `Pause ${task.title}`
                                : `Start ${task.title}`
                            }
                          >
                            {inProgress ? (
                              <>
                                <Pause size={13} aria-hidden="true" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play size={13} aria-hidden="true" />
                                <span>Start</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            className="tasks-check-circle"
                            onClick={() => handleToggle(task)}
                            aria-label={`Mark ${task.title} completed`}
                          >
                            <span className="tasks-check-dot" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="dash-task-del"
                            onClick={() => handleDelete(task.id)}
                            aria-label={`Delete ${task.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="dash-empty-box">
                  <p>
                    No upcoming assignments. Use Add Assignment to plan your
                    next deadline.
                  </p>
                </div>
              )}
            </section>
          ) : null}

          {/* Completed Section */}
          {(filter === "all" || filter === "completed") &&
          completedTasks.length > 0 ? (
            <section className="dash-card tasks-section" aria-label="Completed">
              <div className="dash-card-head">
                <h2 className="dash-card-title">
                  <CheckCircle2
                    size={18}
                    className="tasks-green"
                    aria-hidden="true"
                  />
                  <span>Completed</span>
                </h2>
                {filter !== "completed" ? (
                  <button
                    type="button"
                    className="tt-pill-link"
                    onClick={() => setFilter("completed")}
                  >
                    Show completed ({completedTasks.length})
                  </button>
                ) : null}
              </div>
              <div className="tasks-list">
                {completedTasks.map((task) => (
                  <article key={task.id} className="tasks-item is-completed">
                    <span
                      className="tasks-item-icon is-done"
                      aria-hidden="true"
                    >
                      <FileText size={18} />
                    </span>
                    <div className="tasks-item-body">
                      <h3>{task.title}</h3>
                      {task.description ? <p>{task.description}</p> : null}
                      {task.subject_name ? (
                        <span className="tasks-subject-pill">
                          {task.subject_name}
                        </span>
                      ) : null}
                    </div>
                    <div className="tasks-completed-meta">
                      <button
                        type="button"
                        className="tasks-done-pill"
                        onClick={() => handleToggle(task)}
                        aria-label={`Reopen ${task.title}`}
                      >
                        <span className="tasks-done-dot">
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span>{formatCompletedDate(task.completed_at)}</span>
                      </button>
                      <button
                        type="button"
                        className="dash-task-del"
                        onClick={() => handleDelete(task.id)}
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
        <div className="tasks-fab-row">
          <button
            type="button"
            className="tasks-fab"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            <span>Add Assignment</span>
          </button>
        </div>
      </div>

      {/* Add Assignment Modal */}
      {modalOpen ? (
        <div
          className="tasks-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Add Assignment"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) {
              setModalOpen(false);
            }
          }}
        >
          <form className="tasks-modal" onSubmit={handleAdd}>
            <div className="tasks-modal-head">
              <h2>Add Assignment</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label className="tasks-field">
              <span>Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. OS Assignment"
                maxLength={140}
                required
              />
            </label>
            <label className="tasks-field">
              <span>Details (optional)</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Write 5 questions with answers"
                maxLength={300}
              />
            </label>
            <label className="tasks-field">
              <span>Subject (optional)</span>
              <input
                type="text"
                list="sunletter-subjects"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Operating Systems"
                maxLength={80}
              />
              <datalist id="sunletter-subjects">
                {subjects.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>
            <div className="tasks-modal-row">
              <label className="tasks-field">
                <span>Due Date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </label>
              <label className="tasks-field">
                <span>Status</span>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(
                      e.target.value === "in_progress"
                        ? "in_progress"
                        : "pending",
                    )
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                </select>
              </label>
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
              {saving ? "Saving…" : "Save Assignment"}
            </button>
          </form>
        </div>
      ) : null}

      {/* Bottom Navigation Bar */}
      <nav className="dash-bottom-nav" aria-label="Main navigation">
        <Link href="/dashboard" className="dash-nav-item">
          <Home size={20} strokeWidth={1.9} />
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
        <Link href="/tasks" className="dash-nav-item is-active">
          <CheckSquare size={20} strokeWidth={2} />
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
