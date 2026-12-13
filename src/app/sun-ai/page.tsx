export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import { getMorningTimetableSummary } from "../../lib/timetable/dashboardQueries";
import { SunAIClient, type SunAIInitialMode } from "../../components/sun-ai/SunAIClient";
import type { FocusTaskRow } from "../../lib/dashboard/actions";

export const metadata: Metadata = {
  title: "SUN AI — SunLetter",
  robots: { index: false, follow: false },
};

const VALID_INITIAL_MODES = new Set<SunAIInitialMode>([
  "learn",
  "summary",
  "doubt",
  "revise",
  "flashcards",
  "explain",
]);

function resolveInitialMode(
  raw: string | string[] | undefined,
): SunAIInitialMode {
  const val = (Array.isArray(raw) ? raw[0] : raw ?? "").trim().toLowerCase();
  if (val === "summarize") return "summary";
  return VALID_INITIAL_MODES.has(val as SunAIInitialMode)
    ? (val as SunAIInitialMode)
    : "learn";
}

export default async function SunAIPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [resolvedParams, { client, user }] = await Promise.all([
    searchParams,
    requireUser(),
  ]);

  const initialMode = resolveInitialMode(resolvedParams?.mode);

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
      initialMode={initialMode}
    />
  );
}
