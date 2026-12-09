import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authConfig } from "./config";
export async function authClient(writable = false, remember?: boolean) {
  const config = authConfig();
  if (!config) throw new Error("Authentication is not configured.");
  const store = await cookies();
  const persistent =
    remember ?? store.get("sunletter-remember")?.value === "yes";
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        if (writable)
          for (const { name, value, options } of values) {
            const settings = {
              ...options,
              httpOnly: true,
              secure: config.origin.startsWith("https://"),
              sameSite: "lax" as const,
              path: "/",
            };
            if (!persistent && settings.maxAge !== 0) {
              delete settings.maxAge;
              delete settings.expires;
            }
            store.set(name, value, settings);
          }
      },
    },
  });
}
export async function requireUser() {
  if (!authConfig()) redirect("/login");
  const client = await authClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  if (!user.email_confirmed_at) redirect("/verify-email");
  return { client, user };
}
