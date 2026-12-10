export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth/server";
import { getMorningTimetableSummary } from "../../lib/timetable/dashboardQueries";
import { DashboardClient } from "../../components/dashboard/DashboardClient";
import type { FocusTaskRow } from "../../lib/dashboard/actions";

export const metadata: Metadata = {
  title: "Dashboard — SunLetter",
  robots: { index: false, follow: false },
};

function formatLocalHeader(timezone: string) {
  const tz = timezone || "UTC";
  const now = new Date();
  let hour = now.getUTCHours();
  let dateLabel = "";
  try {
    hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        hour12: false,
      }).format(now),
    );
    dateLabel = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(now);
  } catch {
    dateLabel = new Intl.DateTimeFormat("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(now);
  }

  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return { greeting, dateLabel };
}

export default async function DashboardPage() {
  const { client, user } = await requireUser();

  const [profileRes, studentRes, settingsRes, tasksRes, morning] =
    await Promise.all([
      client
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle(),
      client
        .from("student_profiles")
        .select("preferred_name, timezone")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("notification_settings")
        .select("globally_enabled")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("daily_focus_tasks")
        .select(
          "id, title, description, subject_name, due_date, status, completed, completed_at, is_travel_task, created_at",
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      getMorningTimetableSummary(client, user.id),
    ]);

  const preferredName = studentRes.data?.preferred_name?.trim() ?? "";
  if (!preferredName) {
    redirect("/onboarding");
  }

  const fullName =
    profileRes.data?.full_name ||
    String(
      user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
    ).slice(0, 100);

  const displayName =
    preferredName || fullName.trim().split(/\s+/)[0] || "there";
  const timezone = studentRes.data?.timezone || "UTC";
  const { greeting, dateLabel } = formatLocalHeader(timezone);

  return (
    <DashboardClient
      preferredName={displayName}
      greeting={greeting}
      dateLabel={dateLabel}
      todayClasses={morning.classes}
      nextClass={morning.nextClass}
      hasTimetable={morning.hasActiveTimetable}
      remindersActive={settingsRes.data?.globally_enabled ?? true}
      initialTasks={(tasksRes.data ?? []) as FocusTaskRow[]}
    />
  );
}
