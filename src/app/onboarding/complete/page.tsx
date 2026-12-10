export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../../lib/auth/server";
import { Step5AllSet } from "../../../components/onboarding/Step5AllSet";

export const metadata: Metadata = {
  title: "You’re All Set — SunLetter",
  robots: { index: false, follow: false },
};

export default async function OnboardingCompletePage() {
  const { client, user } = await requireUser();

  await client
    .from("profiles")
    .update({ onboarding_completed: true })
    .eq("id", user.id);

  const [profileRes, studentRes] = await Promise.all([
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

  return <Step5AllSet preferredName={preferredName} />;
}
