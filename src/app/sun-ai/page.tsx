export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import { getMorningTimetableSummary } from "../../lib/timetable/dashboardQueries";
import { SunAIClient } from "../../components/sun-ai/SunAIClient";
import type { FocusTaskRow } from "../../lib/dashboard/actions";

export const metadata: Metadata = {
  title: "SUN AI — SunLetter",
  robots: { index: false, follow: false },
};

export default async function SunAIPage() {
  const { client, user } = await requireUser();

  const [studentRes, subjectsRes, tasksRes, morning] = await Promise.all([
    client
      .from("student_profiles")
      .select("preferred_name")
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("subjects")
      .select("name")
      .eq("user_id", user.id)
      .is("archived_at", null)
      .order("name", { ascending: true }),
    client
      .from("daily_focus_tasks")
      .select(
        "id, title, description, subject_name, due_date, status, completed, completed_at, is_travel_task, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1),
    getMorningTimetableSummary(client, user.id),
  ]);

  const preferredName = studentRes.data?.preferred_name?.trim() ?? "";
  const subjects = Array.from(
    new Set(
      (subjectsRes.data ?? [])
        .map((s) => String(s.name ?? "").trim())
        .filter(Boolean),
    ),
  );
  const todayTopics = Array.from(
    new Set(
      morning.classes
        .filter((c) => c.sessionType !== "break" && c.sessionType !== "free")
        .map((c) => c.subject.name)
        .filter(Boolean),
    ),
  );

  return (
    <SunAIClient
      preferredName={preferredName}
      subjects={subjects}
      todayTopics={todayTopics}
      initialLatestTask={((tasksRes.data ?? [])[0] as FocusTaskRow) ?? null}
    />
  );
}
