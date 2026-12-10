export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import { Step1PersonalName } from "../../components/onboarding/Step1PersonalName";

export const metadata: Metadata = {
  title: "Personalize SunLetter",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage() {
  const { client, user } = await requireUser();

  const [profileRes, studentRes] = await Promise.all([
    client
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle(),
    client
      .from("student_profiles")
      .select("preferred_name, preferred_language")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const fullName =
    profileRes.data?.full_name ||
    String(
      user.user_metadata?.full_name ?? user.user_metadata?.name ?? "",
    ).slice(0, 100);

  const preferredName = studentRes.data?.preferred_name ?? "";
  const preferredLanguage =
    studentRes.data?.preferred_language === "te" ? "te" : "en";

  return (
    <Step1PersonalName
      initialFullName={fullName}
      initialPreferredName={preferredName}
      initialLanguage={preferredLanguage}
    />
  );
}
