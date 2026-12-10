export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../../lib/auth/server";
import { Step4ConfirmSummary } from "../../../components/onboarding/Step4ConfirmSummary";

export const metadata: Metadata = {
  title: "Confirm Setup — SunLetter",
  robots: { index: false, follow: false },
};

const VIBE_LABELS: Record<string, string> = {
  morning_greeting: "Morning",
  daily_timetable: "Class",
  evening_study: "Study",
  personalized_letters: "SunLetters",
  goodnight_message: "Goodnight",
};

export default async function OnboardingConfirmPage() {
  const { client, user } = await requireUser();

  const [profileRes, studentRes, prefsRes, progressRes, versionRes] =
    await Promise.all([
      client
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle(),
      client
        .from("student_profiles")
        .select("preferred_name")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("notification_preferences")
        .select("category, enabled")
        .eq("user_id", user.id),
      client
        .from("onboarding_progress")
        .select("timetable_setup_preference")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("timetable_versions")
        .select("id, status, title")
        .eq("user_id", user.id)
        .in("status", ["active", "draft"])
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const fullName =
    profileRes.data?.full_name ||
    String(
      user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
    ).slice(0, 100);
  const preferredName =
    studentRes.data?.preferred_name?.trim() ||
    fullName.trim().split(/\s+/)[0] ||
    "";

  const enabledLabels = (prefsRes.data ?? [])
    .filter((r) => r.enabled && VIBE_LABELS[String(r.category)])
    .map((r) => VIBE_LABELS[String(r.category)]);

  const notificationsSummary =
    enabledLabels.length === 0
      ? "Reminders paused"
      : enabledLabels.length <= 3
        ? enabledLabels.join(", ")
        : `${enabledLabels.slice(0, 3).join(", ")} & more`;

  let timetableSummary = "Not set up yet";
  let timetableReady = false;
  if (versionRes.data) {
    timetableReady = true;
    timetableSummary =
      versionRes.data.status === "active"
        ? "Uploaded & processed"
        : "Draft saved";
  } else if (progressRes.data?.timetable_setup_preference === "image_upload") {
    timetableSummary = "Photo upload selected";
  } else if (progressRes.data?.timetable_setup_preference === "manual_entry") {
    timetableSummary = "Manual entry selected";
  } else if (progressRes.data?.timetable_setup_preference === "setup_later") {
    timetableSummary = "Set up later";
  }

  return (
    <Step4ConfirmSummary
      preferredName={preferredName}
      notificationsSummary={notificationsSummary}
      timetableSummary={timetableSummary}
      timetableReady={timetableReady}
    />
  );
}
