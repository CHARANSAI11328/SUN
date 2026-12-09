import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authClient } from "../../../lib/auth/server";
import { authConfig } from "../../../lib/auth/config";
export async function GET(request: NextRequest) {
  const config = authConfig();
  const origin = config?.origin ?? request.nextUrl.origin;
  const finish = (path: string) => {
    const response = NextResponse.redirect(new URL(path, origin));
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  if (!config)
    return new NextResponse(null, {
      status: 303,
      headers: {
        Location: "/login?error=unavailable",
        "Cache-Control": "no-store",
      },
    });
  const code = request.nextUrl.searchParams.get("code");
  const token = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  try {
    const client = await authClient(true);
    if (token && (type === "signup" || type === "recovery")) {
      const { data, error } = await client.auth.verifyOtp({
        token_hash: token,
        type,
      });
      if (error || !data.user)
        return finish(
          type === "recovery"
            ? "/reset-password?error=expired"
            : "/verify-email?error=expired",
        );
      if (type === "recovery") {
        (await cookies()).set("sunletter-recovery", data.user.id, {
          httpOnly: true,
          secure: config.origin.startsWith("https://"),
          sameSite: "lax",
          path: "/",
          maxAge: 600,
        });
        return finish("/reset-password");
      }
      return finish("/auth/complete");
    }
    if (code) {
      const { error } = await client.auth.exchangeCodeForSession(code);
      if (!error) return finish("/auth/complete");
    }
  } catch {
    return finish("/login?error=callback");
  }
  return finish("/verify-email?error=expired");
}
