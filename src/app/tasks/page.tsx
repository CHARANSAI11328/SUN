export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import { dateInZone } from "../../lib/timetable/logic";
import { TasksClient } from "../../components/tasks/TasksClient";
import type { FocusTaskRow } from "../../lib/dashboard/actions";

export const metadata: Metadata = {
  title: "Assignments & Deadlines — SunLetter",
  robots: { index: false, follow: false },
};

export default async function TasksPage() {
  const { client, user } = await requireUser();

  const [studentRes, subjectsRes, tasksRes] = await Promise.all([
    client
      .from("student_profiles")
      .select("timezone")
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
      .order("created_at", { ascending: false }),
  ]);

  const timezone = studentRes.data?.timezone || "UTC";
  const todayIso = dateInZone(new Date(), timezone);
  const subjects = Array.from(
    new Set(
      (subjectsRes.data ?? [])
        .map((s) => String(s.name ?? "").trim())
        .filter(Boolean),
    ),
  );

  return (
    <TasksClient
      initialTasks={(tasksRes.data ?? []) as FocusTaskRow[]}
      subjects={subjects}
      todayIso={todayIso}
    />
  );
}
