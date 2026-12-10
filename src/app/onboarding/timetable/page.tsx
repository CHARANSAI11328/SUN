export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../../lib/auth/server";
import { Step3TimetableChoice } from "../../../components/onboarding/Step3TimetableChoice";
import type { TimetableSetupPref } from "../../../lib/onboarding/types";

export const metadata: Metadata = {
  title: "Timetable Setup — SunLetter",
  robots: { index: false, follow: false },
};

export default async function OnboardingTimetablePage() {
  const { client, user } = await requireUser();

  const { data } = await client
    .from("onboarding_progress")
    .select("timetable_setup_preference")
    .eq("user_id", user.id)
    .maybeSingle();

  const pref = data?.timetable_setup_preference;
  const initialChoice: TimetableSetupPref | "" =
    pref === "image_upload" ||
    pref === "manual_entry" ||
    pref === "setup_later"
      ? pref
      : "";

  return <Step3TimetableChoice initialChoice={initialChoice} />;
}
