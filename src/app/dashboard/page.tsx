export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "../../lib/auth/server";
import {
  DashboardClient,
  type DashboardProfileData,
} from "../../components/dashboard/DashboardClient";
import type { FocusTaskRow } from "../../lib/dashboard/actions";

export const metadata: Metadata = {
  title: "Dashboard — SunLetter",
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const { client, user } = await requireUser();

  const [profileRes, studentRes, tasksRes] = await Promise.all([
    client
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    client
      .from("student_profiles")
      .select(
        "preferred_name, preferred_language, institution_name, degree, department, academic_year, semester",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("daily_focus_tasks")
      .select("id, title, completed, is_travel_task, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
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

  const initialProfile: DashboardProfileData = {
    email: user.email ?? "",
    fullName,
    preferredName: studentRes.data?.preferred_name ?? "",
    preferredLanguage:
      studentRes.data?.preferred_language === "te" ? "te" : "en",
    institutionName: studentRes.data?.institution_name ?? "",
    degree: studentRes.data?.degree ?? "",
    department: studentRes.data?.department ?? "",
    academicYear: studentRes.data?.academic_year ?? "",
    semester: studentRes.data?.semester ?? "",
  };

  const initialTasks: FocusTaskRow[] = (tasksRes.data ?? []) as FocusTaskRow[];

  return (
    <DashboardClient
      initialProfile={initialProfile}
      initialTasks={initialTasks}
    />
  );
}
