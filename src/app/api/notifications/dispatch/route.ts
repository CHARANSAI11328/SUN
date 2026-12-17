import * as webpush from "web-push";
import { createClient } from "@supabase/supabase-js";
import { getMorningTimetableSummary } from "../../../../lib/timetable/dashboardQueries";
import {
  timetableApiError,
  timetableApiOk,
} from "../../../../lib/timetable/apiAuth";

function getLocalGreeting(timezone: string): string {
  const tz = timezone || "UTC";
  try {
    const hour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        hour12: false,
      }).format(new Date()),
    );
    return hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : "Good evening";
  } catch {
    return "Hello";
  }
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return timetableApiError(401, "unauthorized", "Invalid cron secret.");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!supabaseUrl || !serviceKey || !publicKey || !privateKey) {
    return timetableApiError(
      500,
      "unavailable",
      "Supabase service role or VAPID keys are not configured.",
    );
  }

  webpush.setVapidDetails(
    "mailto:support@sunletter.app",
    publicKey,
    privateKey,
  );

  const admin = createClient(supabaseUrl, serviceKey);

  const { data: subs, error: subsErr } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth");

  if (subsErr || !subs || subs.length === 0) {
    return timetableApiOk({ usersNotified: 0, sent: 0 });
  }

  // Group subscriptions by user_id
  const byUser = new Map<string, typeof subs>();
  for (const sub of subs) {
    const list = byUser.get(sub.user_id) ?? [];
    list.push(sub);
    byUser.set(sub.user_id, list);
  }

  let usersNotified = 0;
  let sent = 0;

  for (const [userId, userSubs] of byUser.entries()) {
    const [{ data: settings }, { data: student }, { data: tasks }] =
      await Promise.all([
        admin
          .from("notification_settings")
          .select("globally_enabled")
          .eq("user_id", userId)
          .maybeSingle(),
        admin
          .from("student_profiles")
          .select("preferred_name, timezone")
          .eq("user_id", userId)
          .maybeSingle(),
        admin
          .from("focus_tasks")
          .select("title")
          .eq("user_id", userId)
          .eq("completed", false)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

    if (settings && settings.globally_enabled === false) {
      continue;
    }

    const name = student?.preferred_name?.trim() || "there";
    const tz = student?.timezone || "UTC";
    const greeting = getLocalGreeting(tz);
    const morning = await getMorningTimetableSummary(admin, userId, tz);

    const classCount = morning.classes.length;
    const firstClass = morning.nextClass ?? morning.classes[0] ?? null;
    const openTaskCount = tasks?.length ?? 0;

    const parts: string[] = [];
    if (classCount > 0 && firstClass) {
      parts.push(
        `You have ${classCount} ${classCount === 1 ? "class" : "classes"} today, starting with ${firstClass.subject.name} at ${firstClass.startTime.slice(0, 5)}.`,
      );
    } else {
      parts.push("No classes scheduled today.");
    }

    if (openTaskCount > 0) {
      parts.push(
        `${openTaskCount} focus ${openTaskCount === 1 ? "task" : "tasks"} waiting for you.`,
      );
    }

    const payload = JSON.stringify({
      title: `${greeting}, ${name}! ☀️`,
      body: parts.join(" "),
      url: "/dashboard",
    });

    let userSent = false;
    for (const sub of userSubs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
        sent += 1;
        userSent = true;
      } catch {
        await admin.from("push_subscriptions").delete().eq("id", sub.id);
      }
    }

    if (userSent) {
      usersNotified += 1;
    }
  }

  return timetableApiOk({ usersNotified, sent });
}
