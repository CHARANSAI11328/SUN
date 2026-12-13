export const dynamic = "force-dynamic";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth/server";
import { logout } from "../../../lib/auth/actions";
import { AuthLayout } from "../../../components/auth/AuthLayout";
import { Button } from "../../../components/Button";
export default async function Complete({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { client, user } = await requireUser();
  const { data: profile, error } = await client
    .from("profiles")
    .select("full_name,onboarding_completed")
    .eq("id", user.id)
    .single();
  const params = await searchParams;
  if (!error && profile && !params.error) {
    redirect("/dashboard");
  }
  return (
    <AuthLayout>
      <h1>You’re signed in.</h1>
      <p className="auth-subtitle">
        Your email is verified and your SunLetter session is active.
      </p>
      {error || !profile ? (
        <p role="alert">
          Your profile could not be loaded. Please try refreshing. Account setup
          needs attention if this continues.
        </p>
      ) : (
        <div className="auth-form">
          <p>
            {profile.onboarding_completed
              ? "Your SunLetter space is ready. Continue to your dashboard whenever you’re ready."
              : "Finish a quick personalized setup so your dashboard, timetable, and reminders feel just right."}
          </p>
          <Link
            href={profile.onboarding_completed ? "/dashboard" : "/onboarding"}
            className="button"
          >
            {profile.onboarding_completed
              ? "Go to Dashboard"
              : "Continue Setup"}
          </Link>
        </div>
      )}
      {params.error && (
        <p role="alert">Sign-out could not be completed. Please try again.</p>
      )}
      <form action={logout}>
        <Button>Sign out</Button>
      </form>
    </AuthLayout>
  );
}
