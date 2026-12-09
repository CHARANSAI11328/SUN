"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "./server";
import { authConfig } from "./config";
export type FormState = {
  error?: string;
  message?: string;
  email?: string;
  cooldown?: number;
};
export async function authenticate(
  mode: string,
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  const config = authConfig();
  if (!config)
    return {
      error:
        "Authentication is temporarily unavailable. Please try again after setup is complete.",
    };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const fullName = String(form.get("full_name") ?? "").trim();
  if (
    ![
      "login",
      "signup",
      "forgot-password",
      "reset-password",
      "verify-email",
    ].includes(mode)
  )
    return { error: "Invalid request." };
  if (
    mode !== "reset-password" &&
    (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
  )
    return { error: "Enter a valid email address." };
  if (
    ["signup", "reset-password"].includes(mode) &&
    (password.length < 12 ||
      password.length > 128 ||
      password !== form.get("confirm"))
  )
    return {
      error: "Use 12–128 characters and make sure both passwords match.",
    };
  if (mode === "signup" && (!fullName || fullName.length > 100))
    return { error: "Enter your name using up to 100 characters." };
  if (mode === "login" && (!password || password.length > 128))
    return { error: "Enter your password." };
  const store = await cookies();
  const remember = form.get("remember") === "on";
  let destination = "";
  try {
    const client = await authClient(
      true,
      mode === "login" ? remember : undefined,
    );
    if (mode === "login") {
      const { data, error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error)
        return {
          error:
            error.status === 429
              ? "Too many attempts. Please wait before trying again."
              : error.code === "email_not_confirmed"
                ? "Please verify your email before signing in. Use the verification link below."
                : "Unable to sign in. Check your email and password, then try again.",
        };
      if (!data.user.email_confirmed_at)
        return { error: "Please verify your email before signing in." };
      store.set("sunletter-remember", remember ? "yes" : "no", {
        httpOnly: true,
        secure: config.origin.startsWith("https://"),
        sameSite: "lax",
        path: "/",
        ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
      });
      destination = "/auth/complete";
    } else if (mode === "signup") {
      const { error } = await client.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: config.origin + "/auth/callback",
        },
      });
      if (error && error.code !== "user_already_exists")
        return {
          error:
            error.status === 429
              ? "Please wait before requesting another email."
              : "Unable to process registration. Please try again later.",
        };
      return {
        message:
          "If this address can be registered, check your inbox to verify it. Already registered? Sign in or reset your password.",
        email,
      };
    } else if (mode === "forgot-password" || mode === "verify-email") {
      const last = Number(store.get("sunletter-email-cooldown")?.value ?? 0);
      if (Date.now() - last < 60000)
        return {
          error: "Please wait a minute before requesting another email.",
        };
      const result =
        mode === "forgot-password"
          ? await client.auth.resetPasswordForEmail(email, {
              redirectTo: config.origin + "/auth/callback",
            })
          : await client.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: config.origin + "/auth/callback" },
            });
      if (result.error)
        return {
          error:
            result.error.status === 429
              ? "Email requests are temporarily limited. Please try again later."
              : "Unable to request email right now. Please try again later.",
        };
      store.set("sunletter-email-cooldown", String(Date.now()), {
        httpOnly: true,
        secure: config.origin.startsWith("https://"),
        sameSite: "lax",
        path: "/",
        maxAge: 60,
      });
      return {
        message:
          "Request accepted. If this address is eligible, an email will arrive with the next steps.",
        email,
        cooldown: Date.now() + 60000,
      };
    } else {
      const {
        data: { user },
      } = await client.auth.getUser();
      if (!user || store.get("sunletter-recovery")?.value !== user.id)
        return {
          error: "This reset link is invalid or expired. Request a new link.",
        };
      const { error } = await client.auth.updateUser({ password });
      if (error)
        return {
          error:
            "Unable to update your password. Request a fresh link or choose a different password.",
        };
      store.delete("sunletter-recovery");
      const { error: logoutError } = await client.auth.signOut({
        scope: "global",
      });
      if (logoutError)
        return {
          message: "Password updated. Please sign out before signing in again.",
        };
      destination = "/login?reset=complete";
    }
  } catch {
    return {
      error: "We could not reach the authentication service. Please try again.",
    };
  }
  if (destination) redirect(destination);
  return {};
}
export async function googleSignIn(): Promise<void> {
  const config = authConfig();
  if (!config) redirect("/login?error=unavailable");
  let destination = "/login?error=oauth";
  try {
    const client = await authClient(true);
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: config.origin + "/auth/callback",
        skipBrowserRedirect: true,
      },
    });
    if (!error && data.url) destination = data.url;
  } catch {
    destination = "/login?error=oauth";
  }
  redirect(destination);
}

export async function logout(): Promise<void> {
  const client = await authClient(true);
  const { error } = await client.auth.signOut();
  if (error) redirect("/auth/complete?error=logout");
  const store = await cookies();
  store.delete("sunletter-recovery");
  store.delete("sunletter-remember");
  redirect("/login");
}
