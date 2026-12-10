export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import { ProfileClient } from "../../components/profile/ProfileClient";

export const metadata: Metadata = {
  title: "My Profile — SunLetter",
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const { client, user } = await requireUser();

  const [
    profileRes,
    studentRes,
    studyRes,
    subjectsRes,
    tasksRes,
    activeVersionRes,
  ] = await Promise.all([
    client
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    client
      .from("student_profiles")
      .select(
        "preferred_name, preferred_language, institution_name, degree, department, academic_year, semester, section, avatar_storage_path",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("study_preferences")
      .select("daily_study_target_minutes")
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("subjects")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("archived_at", null),
    client
      .from("daily_focus_tasks")
      .select("id, completed")
      .eq("user_id", user.id),
    client
      .from("timetable_versions")
      .select("id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle(),
  ]);

  let weeklyClassesCount = 0;
  if (activeVersionRes.data?.id) {
    const { count } = await client
      .from("timetable_entries")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("timetable_version_id", activeVersionRes.data.id);
    weeklyClassesCount = count ?? 0;
  }

  const fullName =
    profileRes.data?.full_name ||
    String(
      user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
    ).slice(0, 100);

  const avatarUrl = studentRes.data?.avatar_storage_path
    ? "/api/onboarding/avatar"
    : profileRes.data?.avatar_url ?? null;

  const taskRows = tasksRes.data ?? [];
  const tasksCompleted = taskRows.filter((t) => t.completed).length;

  return (
    <ProfileClient
      profile={{
        email: user.email ?? "",
        fullName,
        preferredName: studentRes.data?.preferred_name ?? "",
        institutionName: studentRes.data?.institution_name ?? "",
        degree: studentRes.data?.degree ?? "",
        department: studentRes.data?.department ?? "",
        academicYear: studentRes.data?.academic_year ?? "",
        semester: studentRes.data?.semester ?? "",
        section: studentRes.data?.section ?? "",
        preferredLanguage:
          studentRes.data?.preferred_language === "te" ? "te" : "en",
        avatarUrl,
      }}
      stats={{
        subjectsCount: subjectsRes.count ?? 0,
        weeklyClassesCount,
        tasksCompleted,
        tasksTotal: taskRows.length,
        studyTargetMinutes: studyRes.data?.daily_study_target_minutes ?? null,
        hasActiveTimetable: Boolean(activeVersionRes.data?.id),
      }}
    />
  );
}
