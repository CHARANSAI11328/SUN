import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "./lib/auth/config";
export async function proxy(request: NextRequest) {
  const config = authConfig();
  if (!config) return NextResponse.next();
  let response = NextResponse.next({ request });
  const client = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) {
          const settings = {
            ...options,
            httpOnly: true,
            secure: config.origin.startsWith("https://"),
            sameSite: "lax" as const,
            path: "/",
          };
          if (
            request.cookies.get("sunletter-remember")?.value !== "yes" &&
            settings.maxAge !== 0
          ) {
            delete settings.maxAge;
            delete settings.expires;
          }
          response.cookies.set(name, value, settings);
        }
      },
    },
  });
  await client.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
export const config = {
  matcher: [
    "/login",
    "/signup",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
    "/auth/:path*",
  ],
};
