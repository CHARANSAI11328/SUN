import * as webpush from "web-push";
import {
  requireTimetableApiUser,
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

export async function POST() {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    return timetableApiError(
      500,
      "unavailable",
      "Web Push VAPID keys are not configured.",
    );
  }

  webpush.setVapidDetails(
    "mailto:support@sunletter.app",
    publicKey,
    privateKey,
  );

  const { client, user } = auth;
  const { data: subs, error } = await client
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", user.id);

  if (error || !subs || subs.length === 0) {
    return timetableApiError(
      400,
      "validation",
      "Enable push notifications on this device first.",
    );
  }

  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify({
          title: "SunLetter",
          body: "Your gentle reminders are connected and ready! ☀️",
          url: "/dashboard",
        }),
      );
      sent += 1;
    } catch {
      // Remove expired/invalid subscriptions cleanly
      await client
        .from("push_subscriptions")
        .delete()
        .eq("id", sub.id)
        .eq("user_id", user.id);
    }
  }

  return timetableApiOk({ sent });
}
