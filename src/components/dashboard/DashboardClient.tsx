"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import {
  BusFront,
  CalendarDays,
  CheckCircle2,
  Circle,
  Home,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Logo } from "../Logo";
import { Button } from "../Button";
import { logout } from "../../lib/auth/actions";
import {
  addFocusTaskAction,
  deleteFocusTaskAction,
  toggleFocusTaskAction,
  updateProfileSettingsAction,
  type FocusTaskRow,
} from "../../lib/dashboard/actions";

export interface DashboardProfileData {
  email: string;
  fullName: string;
  preferredName: string;
  preferredLanguage: "en" | "te";
  institutionName: string;
  degree: string;
  department: string;
  academicYear: string;
  semester: string;
}

function getGreeting(hour: number): string {
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export function DashboardClient({
  initialProfile,
  initialTasks,
}: {
  initialProfile: DashboardProfileData;
  initialTasks: FocusTaskRow[];
}) {
  const [tab, setTab] = useState<"home" | "profile">("home");
  const [tasks, setTasks] = useState<FocusTaskRow[]>(initialTasks);
  const [newTask, setNewTask] = useState("");
  const [isTravelTask, setIsTravelTask] = useState(false);
  const [taskError, setTaskError] = useState("");

  const [profile, setProfile] = useState<DashboardProfileData>(initialProfile);
  const [profileStatus, setProfileStatus] = useState<{
    error?: string;
    success?: string;
  }>({});
  const [pending, startTransition] = useTransition();

  const displayName =
    profile.preferredName ||
    profile.fullName.split(" ")[0] ||
    profile.fullName ||
    "there";

  const completedCount = tasks.filter((t) => t.completed).length;
  const remainingCount = tasks.length - completedCount;
  const nextTask = tasks.find((t) => !t.completed) ?? null;

  const todayLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());

  const handleAddTask = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newTask.trim();
    if (!cleaned) {
      setTaskError("Enter a focus task first.");
      return;
    }
    setTaskError("");
    startTransition(async () => {
      const res = await addFocusTaskAction(cleaned, isTravelTask);
      if (!res.ok) {
        setTaskError(res.error ?? "Could not add task.");
        return;
      }
      setTasks((prev) => [
        {
          id: `temp-${Date.now()}`,
          title: cleaned,
          completed: false,
          is_travel_task: isTravelTask,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setNewTask("");
      setIsTravelTask(false);
    });
  };

  const handleToggle = (task: FocusTaskRow) => {
    const next = !task.completed;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, completed: next } : t)),
    );
    startTransition(async () => {
      await toggleFocusTaskAction(task.id, next);
    });
  };

  const handleDelete = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    startTransition(async () => {
      await deleteFocusTaskAction(taskId);
    });
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    setProfileStatus({});
    startTransition(async () => {
      const res = await updateProfileSettingsAction({
        fullName: profile.fullName,
        preferredName: profile.preferredName,
        institutionName: profile.institutionName,
        degree: profile.degree,
        department: profile.department,
        academicYear: profile.academicYear,
        semester: profile.semester,
        preferredLanguage: profile.preferredLanguage,
      });
      if (!res.ok) {
        setProfileStatus({ error: res.error ?? "Could not save profile." });
        return;
      }
      setProfileStatus({ success: "Profile & preferences saved." });
    });
  };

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
          <Link href="/dashboard" className="ob-brand-pill">
            <Logo />
            <span>SunLetter</span>
          </Link>
        </div>

        <div className="ob-chip-row">
          <button
            type="button"
            className="ob-chip"
            aria-pressed={tab === "home"}
            onClick={() => setTab("home")}
          >
            <Home size={16} aria-hidden="true" />
            Home
          </button>
          <button
            type="button"
            className="ob-chip"
            aria-pressed={tab === "profile"}
            onClick={() => setTab("profile")}
          >
            <Settings size={16} aria-hidden="true" />
            Profile
          </button>
          <form action={logout}>
            <button type="submit" className="ob-icon-btn">
              <LogOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </header>

      <main id="main" className="ob-main-card" style={{ maxWidth: 920, margin: "0 auto" }}>
        {tab === "home" ? (
          <>
            <div className="ob-header">
              <h1>
                {getGreeting(new Date().getHours())}, {displayName}!
              </h1>
              <p>
                A little sunshine in your everyday life.{" "}
                {profile.institutionName
                  ? `· ${profile.institutionName}${profile.degree ? ` (${profile.degree})` : ""}`
                  : ""}
              </p>
            </div>

            <div className="ob-completion-grid">
              <div className="ob-card ob-card--tint-lavender">
                <p className="ob-card-title">
                  <CalendarDays size={18} aria-hidden="true" />
                  Today · {todayLabel}
                </p>
                <div className="ob-summary-metrics">
                  <div className="ob-metric-box">
                    <span>Focus Completed</span>
                    <strong>{completedCount}</strong>
                  </div>
                  <div className="ob-metric-box">
                    <span>Remaining Today</span>
                    <strong>{remainingCount}</strong>
                  </div>
                </div>
              </div>

              <div className="ob-card ob-card--tint-sun">
                <p className="ob-card-title">
                  <Sparkles size={18} aria-hidden="true" />
                  Next Up
                </p>
                {nextTask ? (
                  <div style={{ display: "grid", gap: 6 }}>
                    <strong style={{ fontSize: 16 }}>{nextTask.title}</strong>
                    <span className="ob-hint">
                      {nextTask.is_travel_task
                        ? "Travel-friendly focus item"
                        : "Daily study priority"}
                    </span>
                  </div>
                ) : (
                  <p className="ob-hint" style={{ fontSize: 14 }}>
                    You&apos;re all caught up. Add a focus task below to plan your day.
                  </p>
                )}
              </div>
            </div>

            <div className="ob-card">
              <p className="ob-card-title">Today&apos;s Focus</p>

              <form
                onSubmit={handleAddTask}
                style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}
              >
                <input
                  type="text"
                  className="ob-input"
                  style={{ flex: "1 1 240px" }}
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  maxLength={160}
                  placeholder="Add a study task or revision goal…"
                  aria-label="New focus task"
                />
                <button
                  type="button"
                  className="ob-chip"
                  aria-pressed={isTravelTask}
                  onClick={() => setIsTravelTask(!isTravelTask)}
                >
                  <BusFront size={16} aria-hidden="true" />
                  Travel
                </button>
                <button
                  type="submit"
                  className="ob-icon-btn"
                  style={{
                    background: "var(--lavender-deep)",
                    color: "#fff",
                    borderColor: "var(--lavender-deep)",
                  }}
                  disabled={pending}
                >
                  <Plus size={16} aria-hidden="true" />
                  Add
                </button>
              </form>

              {taskError && (
                <p role="alert" className="ob-error-inline">
                  {taskError}
                </p>
              )}

              {tasks.length === 0 ? (
                <p className="ob-hint">
                  No focus tasks added yet. Your saved items will appear here.
                </p>
              ) : (
                <ul className="ob-timeline">
                  {tasks.map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => handleToggle(task)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          border: 0,
                          background: "transparent",
                          cursor: "pointer",
                          textAlign: "left",
                          flex: 1,
                          padding: 0,
                          color: task.completed ? "var(--muted)" : "var(--text)",
                          textDecoration: task.completed ? "line-through" : "none",
                        }}
                      >
                        {task.completed ? (
                          <CheckCircle2 size={20} color="var(--lavender-deep)" />
                        ) : (
                          <Circle size={20} color="var(--muted)" />
                        )}
                        <span style={{ fontWeight: 600 }}>{task.title}</span>
                        {task.is_travel_task && (
                          <span className="ob-label-tag" style={{ marginLeft: 4 }}>
                            (Travel)
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        className="ob-icon-btn"
                        style={{ minHeight: 36, minWidth: 36, padding: "0 8px" }}
                        onClick={() => handleDelete(task.id)}
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleSaveProfile} className="ob-section">
            <div className="ob-header">
              <h1>Profile & Settings</h1>
              <p>Signed in as {profile.email}</p>
            </div>

            <div className="ob-card">
              <div className="ob-field-grid">
                <div className="ob-field">
                  <label className="ob-label" htmlFor="dash-fullName">
                    Full name
                  </label>
                  <input
                    id="dash-fullName"
                    className="ob-input"
                    value={profile.fullName}
                    onChange={(e) =>
                      setProfile({ ...profile, fullName: e.target.value })
                    }
                    required
                    maxLength={100}
                  />
                </div>

                <div className="ob-field">
                  <label className="ob-label" htmlFor="dash-preferredName">
                    Preferred name
                  </label>
                  <input
                    id="dash-preferredName"
                    className="ob-input"
                    value={profile.preferredName}
                    onChange={(e) =>
                      setProfile({ ...profile, preferredName: e.target.value })
                    }
                    maxLength={80}
                    placeholder="Nickname or first name"
                  />
                </div>

                <div className="ob-field ob-field--full">
                  <label className="ob-label" htmlFor="dash-institution">
                    College or institution
                  </label>
                  <input
                    id="dash-institution"
                    className="ob-input"
                    value={profile.institutionName}
                    onChange={(e) =>
                      setProfile({ ...profile, institutionName: e.target.value })
                    }
                    maxLength={160}
                    placeholder="Optional"
                  />
                </div>

                <div className="ob-field">
                  <label className="ob-label" htmlFor="dash-degree">
                    Degree or course
                  </label>
                  <input
                    id="dash-degree"
                    className="ob-input"
                    value={profile.degree}
                    onChange={(e) =>
                      setProfile({ ...profile, degree: e.target.value })
                    }
                    maxLength={100}
                    placeholder="Optional"
                  />
                </div>

                <div className="ob-field">
                  <label className="ob-label" htmlFor="dash-department">
                    Department
                  </label>
                  <input
                    id="dash-department"
                    className="ob-input"
                    value={profile.department}
                    onChange={(e) =>
                      setProfile({ ...profile, department: e.target.value })
                    }
                    maxLength={120}
                    placeholder="Optional"
                  />
                </div>
              </div>
            </div>

            {profileStatus.error && (
              <p role="alert" className="ob-banner-error">
                {profileStatus.error}
              </p>
            )}
            {profileStatus.success && (
              <p role="status" className="ob-banner-success">
                {profileStatus.success}
              </p>
            )}

            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save Profile"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
