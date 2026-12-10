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

  return timetableApiOk({ subscribed: true }, 201);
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
