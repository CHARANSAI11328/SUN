"use client";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Flame,
  FolderOpen,
  GraduationCap,
  Headphones,
  Home,
  LogOut,
  MoreHorizontal,
  Palette,
  Pencil,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  User,
  X,
} from "lucide-react";
import { Logo } from "../Logo";
import { logout } from "../../lib/auth/actions";
import { saveProfileDetailsAction } from "../../lib/profile/actions";

export interface ProfileClientProps {
  profile: {
    email: string;
    fullName: string;
    preferredName: string;
    institutionName: string;
    degree: string;
    department: string;
    academicYear: string;
    semester: string;
    section: string;
    preferredLanguage: "en" | "te";
    avatarUrl: string | null;
  };
  stats: {
    subjectsCount: number;
    weeklyClassesCount: number;
    tasksCompleted: number;
    tasksTotal: number;
    studyTargetMinutes: number | null;
    hasActiveTimetable: boolean;
  };
}

export function ProfileClient({ profile, stats }: ProfileClientProps) {
  const router = useRouter();
  const [data, setData] = useState(profile);
  const [avatarSrc, setAvatarSrc] = useState<string | null>(profile.avatarUrl);
  const [themeDot, setThemeDot] = useState<"lavender" | "blush" | "sky" | "cream">(
    "lavender",
  );
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const displayName =
    data.preferredName.trim() ||
    data.fullName.trim().split(/\s+/)[0] ||
    "Student";
  const initialLetter = displayName.charAt(0).toUpperCase();

  async function handleAvatarUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const form = new FormData();
    form.append("file", file);
    setNotice("Uploading photo…");
    try {
      const res = await fetch("/api/onboarding/avatar", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        setNotice("Could not upload photo. Try a JPG, PNG, or WEBP under 5 MB.");
        return;
      }
      setAvatarSrc(`/api/onboarding/avatar?t=${Date.now()}`);
      setNotice("Profile photo updated.");
      router.refresh();
    } catch {
      setNotice("Network error while uploading photo.");
    }
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setNotice("");
    const res = await saveProfileDetailsAction({
      fullName: data.fullName,
      preferredName: data.preferredName,
      institutionName: data.institutionName,
      degree: data.degree,
      department: data.department,
      academicYear: data.academicYear,
      semester: data.semester,
      section: data.section,
      preferredLanguage: data.preferredLanguage,
    });
    setSaving(false);
    if (!res.ok) {
      setNotice(res.error || "Could not update profile.");
      return;
    }
    setEditOpen(false);
    setNotice("Profile updated.");
    router.refresh();
  }

  const courseLine = [data.semester, data.degree, data.department]
    .filter(Boolean)
    .join(" · ");

  const achievements = [
    {
      label: "First Step",
      icon: Flame,
      unlocked: Boolean(data.preferredName.trim()),
    },
    {
      label: "Timetable Ready",
      icon: BookOpen,
      unlocked: stats.hasActiveTimetable,
    },
    {
      label: "Task Finisher",
      icon: Target,
      unlocked: stats.tasksCompleted > 0,
    },
    {
      label: "SUN AI Ready",
      icon: Headphones,
      unlocked: stats.subjectsCount > 0,
    },
    {
      label: "All Set",
      icon: Star,
      unlocked: Boolean(data.institutionName.trim()),
    },
  ];

  return (
    <main id="main" className="dash-shell prof-shell">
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
          <div className="tt-head-actions">
            <Link
              href="/onboarding/notifications"
              className="dash-circle-btn"
              aria-label="Notification settings"
            >
              <Settings size={18} strokeWidth={1.9} />
            </Link>
            <Link
              href="/timetable"
              className="dash-circle-btn"
              aria-label="Timetable"
            >
              <MoreHorizontal size={18} strokeWidth={1.9} />
            </Link>
          </div>
        </header>

        {/* Hero */}
        <section className="prof-hero-row" aria-label="Profile header">
          <div>
            <h1>
              My Profile <span className="ob4-heart" aria-hidden="true">♡</span>
            </h1>
            <p>Manage your space, progress and preferences.</p>
          </div>
          <div className="prof-hero-art">
            <Image
              src="/assets/sunset-bus-banner.webp"
              width={236}
              height={136}
              alt=""
              aria-hidden="true"
            />
          </div>
        </section>

        {/* Identity Card */}
        <section className="dash-card prof-identity-card" aria-label="Student profile">
          <div className="prof-identity-top">
            <div className="prof-avatar-wrap">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="prof-avatar-img"
                />
              ) : (
                <div className="prof-avatar-fallback" aria-hidden="true">
                  {initialLetter}
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarUpload}
                hidden
              />
              <button
                type="button"
                className="prof-avatar-edit"
                onClick={() => fileRef.current?.click()}
                aria-label="Update profile photo"
              >
                <Pencil size={13} />
              </button>
            </div>

            <div className="prof-identity-info">
              <div className="prof-identity-head">
                <h2>
                  {displayName} <span className="ob4-heart" aria-hidden="true">♡</span>
                </h2>
                <button
                  type="button"
                  className="prof-edit-pill"
                  onClick={() => setEditOpen(true)}
                >
                  <Pencil size={12} aria-hidden="true" />
                  <span>Edit Profile</span>
                </button>
              </div>
              <p className="prof-course-line">
                {courseLine || "Student Account"}
              </p>
              {data.institutionName ? (
                <p className="prof-meta-line">
                  <GraduationCap size={14} aria-hidden="true" />
                  <span>{data.institutionName}</span>
                </p>
              ) : null}
              <p className="prof-meta-line">
                <CalendarDays size={14} aria-hidden="true" />
                <span>{data.section ? `Section: ${data.section}` : data.email}</span>
              </p>
            </div>
          </div>

          <div className="prof-motto">
            “Learn ♡ Revise ♡ Grow ♡ Repeat…”
          </div>
        </section>

        {notice ? (
          <p className="ob1-hint" role="status">
            <span>{notice}</span>
          </p>
        ) : null}

        {/* 4 Real Progress Stat Cards */}
        <section className="prof-stats-grid" aria-label="Your progress stats">
          <div className="prof-stat-box">
            <BookOpen size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{stats.subjectsCount}</strong>
            <span>Subjects</span>
          </div>
          <div className="prof-stat-box">
            <CalendarDays size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>{stats.weeklyClassesCount}</strong>
            <span>Weekly Classes</span>
          </div>
          <div className="prof-stat-box">
            <CheckSquare size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>
              {stats.tasksCompleted}/{stats.tasksTotal}
            </strong>
            <span>Tasks Done</span>
          </div>
          <div className="prof-stat-box">
            <BarChart3 size={18} strokeWidth={1.9} aria-hidden="true" />
            <strong>
              {stats.studyTargetMinutes ? `${stats.studyTargetMinutes}m` : "—"}
            </strong>
            <span>Daily Target</span>
          </div>
        </section>

        {/* Achievements */}
        <section className="dash-card" aria-label="My Achievements">
          <div className="dash-card-head">
            <h2 className="dash-card-title">
              <Award size={18} aria-hidden="true" />
              <span>My Achievements</span>
            </h2>
            <Link href="/tasks" className="tt-pill-link">
              View All →
            </Link>
          </div>
          <div className="prof-badges-row">
            {achievements.map(({ label, icon: Icon, unlocked }) => (
              <div
                key={label}
                className={
                  unlocked
                    ? "prof-badge-item is-unlocked"
                    : "prof-badge-item"
                }
              >
                <span className="prof-badge-hex" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.9} />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Preferences List */}
        <section className="dash-card prof-menu-card" aria-label="Preferences">
          <button
            type="button"
            className="prof-menu-row"
            onClick={() => setEditOpen(true)}
          >
            <span className="prof-menu-icon" aria-hidden="true">
              <GraduationCap size={18} />
            </span>
            <div className="prof-menu-copy">
              <strong>Academic Details</strong>
              <span>College, degree, department &amp; semester</span>
            </div>
            <ChevronRight size={18} color="#8a7a9e" aria-hidden="true" />
          </button>

          <Link href="/onboarding" className="prof-menu-row">
            <span className="prof-menu-icon" aria-hidden="true">
              <SlidersHorizontal size={18} />
            </span>
            <div className="prof-menu-copy">
              <strong>Personalization &amp; Name</strong>
              <span>Update your preferred name &amp; greeting</span>
            </div>
            <ChevronRight size={18} color="#8a7a9e" aria-hidden="true" />
          </Link>

          <Link href="/onboarding/notifications" className="prof-menu-row">
            <span className="prof-menu-icon" aria-hidden="true">
              <Bell size={18} />
            </span>
            <div className="prof-menu-copy">
              <strong>Notifications &amp; Reminders</strong>
              <span>Morning, class, study, SunLetters &amp; bedtime</span>
            </div>
            <ChevronRight size={18} color="#8a7a9e" aria-hidden="true" />
          </Link>

          <Link href="/sun-ai" className="prof-menu-row">
            <span className="prof-menu-icon" aria-hidden="true">
              <FolderOpen size={18} />
            </span>
            <div className="prof-menu-copy">
              <strong>My Materials &amp; SUN AI</strong>
              <span>Uploaded notes, summaries &amp; voice study</span>
            </div>
            <ChevronRight size={18} color="#8a7a9e" aria-hidden="true" />
          </Link>

          <div className="prof-menu-row" style={{ cursor: "default" }}>
            <span className="prof-menu-icon" aria-hidden="true">
              <Palette size={18} />
            </span>
            <div className="prof-menu-copy">
              <strong>App Theme</strong>
              <span>Soft pastel palette</span>
            </div>
            <div className="prof-theme-dots" aria-label="Theme accent">
              {(
                [
                  ["lavender", "#9d7ec7"],
                  ["blush", "#f4cad8"],
                  ["sky", "#c8dbf5"],
                  ["cream", "#f5ddb0"],
                ] as const
              ).map(([name, color]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={`${name} theme`}
                  className={
                    themeDot === name ? "prof-dot is-active" : "prof-dot"
                  }
                  style={{ background: color }}
                  onClick={() => setThemeDot(name)}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Sign Out */}
        <section className="dash-card prof-logout-card">
          <form action={logout}>
            <button type="submit" className="prof-logout-btn">
              <LogOut size={18} aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </form>
          <span className="prof-version">v1.0.0</span>
        </section>
      </div>

      {/* Edit Profile Modal */}
      {editOpen ? (
        <div
          className="tasks-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Profile"
        >
          <form className="tasks-modal" onSubmit={handleSaveEdit}>
            <div className="tasks-modal-head">
              <h2>Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <label className="tasks-field">
              <span>Full Name</span>
              <input
                type="text"
                value={data.fullName}
                onChange={(e) =>
                  setData((p) => ({ ...p, fullName: e.target.value }))
                }
                required
              />
            </label>
            <label className="tasks-field">
              <span>Preferred Name</span>
              <input
                type="text"
                value={data.preferredName}
                onChange={(e) =>
                  setData((p) => ({ ...p, preferredName: e.target.value }))
                }
              />
            </label>
            <label className="tasks-field">
              <span>College / Institution</span>
              <input
                type="text"
                value={data.institutionName}
                onChange={(e) =>
                  setData((p) => ({ ...p, institutionName: e.target.value }))
                }
              />
            </label>
            <div className="tasks-modal-row">
              <label className="tasks-field">
                <span>Degree</span>
                <input
                  type="text"
                  value={data.degree}
                  onChange={(e) =>
                    setData((p) => ({ ...p, degree: e.target.value }))
                  }
                  placeholder="e.g. B.Tech"
                />
              </label>
              <label className="tasks-field">
                <span>Department</span>
                <input
                  type="text"
                  value={data.department}
                  onChange={(e) =>
                    setData((p) => ({ ...p, department: e.target.value }))
                  }
                  placeholder="e.g. CSE-DS"
                />
              </label>
            </div>
            <div className="tasks-modal-row">
              <label className="tasks-field">
                <span>Semester</span>
                <input
                  type="text"
                  value={data.semester}
                  onChange={(e) =>
                    setData((p) => ({ ...p, semester: e.target.value }))
                  }
                  placeholder="e.g. III-II"
                />
              </label>
              <label className="tasks-field">
                <span>Section / Roll</span>
                <input
                  type="text"
                  value={data.section}
                  onChange={(e) =>
                    setData((p) => ({ ...p, section: e.target.value }))
                  }
                />
              </label>
            </div>
            <button
              type="submit"
              className="ob1-continue"
              disabled={saving}
              aria-busy={saving}
            >
              {saving ? "Saving…" : "Save Changes"}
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
        <Link href="/tasks" className="dash-nav-item">
          <CheckSquare size={20} strokeWidth={1.9} />
          <span>Tasks</span>
        </Link>
        <Link href="/profile" className="dash-nav-item is-active">
          <User size={20} strokeWidth={2} />
          <span>Profile</span>
        </Link>
      </nav>
    </main>
  );
}
