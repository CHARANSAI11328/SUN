export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { requireUser } from "../../../lib/auth/server";
import { futureDestination } from "../../../lib/auth/config";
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
    redirect("/onboarding");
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
        <p>
          {profile.onboarding_completed
            ? "Your account is ready. Dashboard development is a future phase."
            : "Onboarding is the next development phase."}
          <span className="field-hint">
            {" "}
            Future destination:{" "}
            {futureDestination(profile.onboarding_completed)}
          </span>
        </p>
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
