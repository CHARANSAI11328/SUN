import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "./lib/auth/config";
export async function proxy(request: NextRequest) {
  const config = authConfig();
  const isDashboard =
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/timetable") ||
    request.nextUrl.pathname.startsWith("/sun-ai") ||
    request.nextUrl.pathname.startsWith("/tasks") ||
    request.nextUrl.pathname.startsWith("/profile") ||
    request.nextUrl.pathname.startsWith("/onboarding");
  if (!config) {
    if (isDashboard) {
      const redir = NextResponse.redirect(new URL("/login", request.url));
      redir.headers.set("Cache-Control", "private, no-store");
      return redir;
    }
    return NextResponse.next();
  }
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
  const {
    data: { user },
  } = await client.auth.getUser();
  if (isDashboard && (!user || !user.email_confirmed_at)) {
    const dest = new URL(!user ? "/login" : "/verify-email", config.origin);
    const redir = NextResponse.redirect(dest);
    redir.headers.set("Cache-Control", "private, no-store");
    return redir;
  }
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
    "/dashboard",
    "/dashboard/:path*",
    "/onboarding",
    "/onboarding/:path*",
    "/sun-ai",
    "/sun-ai/:path*",
    "/tasks",
    "/tasks/:path*",
    "/profile",
    "/profile/:path*",
    "/timetable",
    "/timetable/:path*",
    "/api/timetable/:path*",
    "/api/notifications/:path*",
    "/api/sun-ai/:path*",
    "/api/onboarding/:path*",
  ],
};
