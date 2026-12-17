import * as webpush from "web-push";
import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

export async function POST(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  let body: {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return timetableApiError(400, "invalid-payload", "Invalid JSON payload.");
  }

  const endpoint = String(body.endpoint ?? "").trim();
  const p256dh = String(body.keys?.p256dh ?? "").trim();
  const pAuth = String(body.keys?.auth ?? "").trim();

  if (!endpoint.startsWith("https://") || !p256dh || !pAuth) {
    return timetableApiError(
      400,
      "validation",
      "Valid Web Push subscription endpoint and keys are required.",
    );
  }

  const { client, user } = auth;
  const { data: existingSubs } = await client
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .limit(1);

  const isFirstSubscription = !existingSubs || existingSubs.length === 0;

  const { error } = await client.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint,
      p256dh,
      auth: pAuth,
    },
    { onConflict: "user_id,endpoint" },
  );

  if (error) {
    return timetableApiError(
      500,
      "database-error",
      "Could not save push subscription.",
    );
  }

  if (isFirstSubscription) {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (publicKey && privateKey) {
      try {
        const [{ data: student }, { data: profile }] = await Promise.all([
          client
            .from("student_profiles")
            .select("preferred_name")
            .eq("user_id", user.id)
            .maybeSingle(),
          client
            .from("profiles")
            .select("full_name")
            .eq("id", user.id)
            .maybeSingle(),
        ]);

        const name =
          student?.preferred_name?.trim() ||
          profile?.full_name?.trim().split(/\s+/)[0] ||
          "there";

        webpush.setVapidDetails(
          "mailto:support@sunletter.app",
          publicKey,
          privateKey,
        );

        await webpush.sendNotification(
          {
            endpoint,
            keys: { p256dh, auth: pAuth },
          },
          JSON.stringify({
            title: `Welcome to SunLetter, ${name}! ☀️`,
            body: "Your personalized class & study reminders are now active.",
            url: "/dashboard",
          }),
        );
      } catch {
        // Non-fatal: subscription is saved even if welcome push fails
      }
    }
  }

  return timetableApiOk({ subscribed: true, welcomed: isFirstSubscription }, 201);
}

export async function DELETE(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { searchParams } = new URL(request.url);
  const endpoint = searchParams.get("endpoint") ?? "";
  const { client, user } = auth;

  if (endpoint) {
    await client
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint);
  } else {
    await client.from("push_subscriptions").delete().eq("user_id", user.id);
  }

  return timetableApiOk({ unsubscribed: true });
}
