import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthLayout } from "./AuthLayout";
import { AuthForm } from "./AuthForm";
import { authConfig } from "../../lib/auth/config";
import { authClient } from "../../lib/auth/server";
import Image from "next/image";
const copy: Record<string, [string, string]> = {
  login: ["Welcome back!", "A little sunshine awaits you today."],
  signup: [
    "Your brighter days start here.",
    "Let’s make every day a little easier.",
  ],
  "forgot-password": [
    "A fresh start.",
    "Enter your email and we’ll help you reset your password.",
  ],
  "reset-password": [
    "Choose a new password.",
    "Make it unique, and keep it just for you.",
  ],
  "verify-email": [
    "A little sunshine in your inbox.",
    "Open your verification email to confirm your address. You can request another below, or use a different address.",
  ],
};
export async function AuthPage({
  mode,
  searchParams,
}: {
  mode: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  let resetAllowed = mode !== "reset-password";
  if (authConfig()) {
    const client = await authClient();
    const {
      data: { user },
    } = await client.auth.getUser();
    if (
      user &&
      user.email_confirmed_at &&
      (mode === "login" || mode === "signup") &&
      !params.error &&
      !params.reset
    ) {
      redirect("/onboarding");
    }
    if (mode === "reset-password") {
      resetAllowed =
        !!user && (await cookies()).get("sunletter-recovery")?.value === user.id;
    }
  }
  return (
    <AuthLayout>
      <h1>{copy[mode][0]}</h1>
      <p className="auth-subtitle">{copy[mode][1]}</p>
      {mode === "verify-email" && (
        <Image
          className="verification-art"
          src="/assets/verification-reminder.webp"
          width={1254}
          height={1254}
          alt="A cheerful phone surrounded by reminder envelopes."
        />
      )}
      {params.error && (
        <p role="alert" className="form-error">
          We couldn’t complete that request. The link may be invalid or expired.
          Please try again or request a fresh email.
        </p>
      )}
      {params.reset === "complete" && (
        <p role="status">Your password was updated. Please sign in.</p>
      )}
      {mode === "reset-password" && !resetAllowed && (
        <p role="alert" className="form-error">
          Open a valid password recovery link to continue.
        </p>
      )}
      <AuthForm
        mode={mode}
        configured={!!authConfig()}
        resetAllowed={resetAllowed}
      />
    </AuthLayout>
  );
}
