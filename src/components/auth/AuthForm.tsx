"use client";
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import {
  authenticate,
  googleSignIn,
  type FormState,
} from "../../lib/auth/actions";
import { Button } from "../Button";
import { GoogleButton } from "./GoogleButton";
import { PasswordInput } from "./PasswordInput";
const labels: Record<string, string> = {
  login: "Sign In",
  signup: "Create Account",
  "forgot-password": "Send Reset Link",
  "reset-password": "Update Password",
  "verify-email": "Resend verification email",
};
export function AuthForm({
  mode,
  configured,
  resetAllowed = true,
}: {
  mode: string;
  configured: boolean;
  resetAllowed?: boolean;
}) {
  const [state, action, pending] = useActionState(
    authenticate.bind(null, mode),
    {} as FormState,
  );
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!state.cooldown) return;
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((state.cooldown! - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.cooldown]);
  const account = mode === "signup" || mode === "login";
  return (
    <>
      <form
        action={action}
        className="auth-form"
        aria-describedby="form-status"
        aria-busy={pending}
      >
        {mode === "signup" && (
          <label className="field" htmlFor="full_name">
            Full name
            <input
              id="full_name"
              name="full_name"
              autoComplete="name"
              required
              maxLength={100}
            />
          </label>
        )}
        {mode !== "reset-password" && (
          <label className="field" htmlFor="email">
            Email address
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              maxLength={254}
            />
          </label>
        )}
        {(account || mode === "reset-password") && (
          <PasswordInput
            name="password"
            label={mode === "reset-password" ? "New password" : "Password"}
            newPassword={mode !== "login"}
          />
        )}
        {(mode === "signup" || mode === "reset-password") && (
          <>
            <p id="password-guidance" className="field-hint">
              Use 12–128 characters. A long, unique passphrase is best.
            </p>
            <PasswordInput
              name="confirm"
              label="Confirm password"
              newPassword
            />
          </>
        )}
        {mode === "login" && (
          <>
            <div className="form-options">
              <label>
                <input type="checkbox" name="remember" />
                Remember me
              </label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <p className="field-hint">
              Keep this checked to stay signed in on your personal device. Leave
              it unchecked and sign out when using a shared device.
            </p>
          </>
        )}
        <div
          id="form-status"
          aria-live="polite"
          role={state.error ? "alert" : "status"}
        >
          {state.error && <p className="form-error">{state.error}</p>}
          {state.message && <p className="form-message">{state.message}</p>}
          {state.email && (
            <p className="field-hint">
              Address: {state.email.slice(0, 1)}•••@{state.email.split("@")[1]}
            </p>
          )}
        </div>
        {!configured && (
          <p className="form-message">
            Authentication setup is in progress. Sign-in and email requests are
            currently unavailable.
          </p>
        )}
        <Button
          disabled={pending || !configured || !resetAllowed || seconds > 0}
        >
          {pending ? (
            <>
              <LoaderCircle className="spinner" size={18} />
              Please wait…
            </>
          ) : seconds > 0 ? (
            `Try again in ${seconds}s`
          ) : (
            labels[mode]
          )}
        </Button>
      </form>
      {account && (
        <>
          <div className="auth-divider">or continue with</div>
          <form action={googleSignIn}>
            <GoogleButton configured={configured} />
          </form>
        </>
      )}
      <nav className="auth-links" aria-label="Authentication">
        {mode === "login" ? (
          <>
            <p>
              New to SunLetter? <Link href="/signup">Create an account</Link>
            </p>
            <Link href="/verify-email">Verify your email</Link>
          </>
        ) : (
          <Link href="/login">Return to sign in</Link>
        )}
        {mode === "signup" && (
          <p>
            <Link href="/verify-email">Check verification instructions</Link>
          </p>
        )}
        {mode === "reset-password" && (
          <p>
            <Link href="/forgot-password">Request a new reset link</Link>
          </p>
        )}
      </nav>
    </>
  );
}
