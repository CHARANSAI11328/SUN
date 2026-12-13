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

  const { error: completeError } = await client.rpc("complete_light_onboarding");
  if (completeError) {
    console.warn(
      "[onboarding/complete] complete_light_onboarding RPC failed (apply supabase/migrations/202612130001_onboarding_complete_flag.sql if missing):",
      completeError.message,
    );
  }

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
