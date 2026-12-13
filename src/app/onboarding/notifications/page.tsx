export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import { requireUser } from "../../../lib/auth/server";
import { defaultNotifications } from "../../../lib/onboarding/defaults";
import { Step2NotificationVibes } from "../../../components/onboarding/Step2NotificationVibes";
import type {
  NotificationCategory,
  NotificationsData,
} from "../../../lib/onboarding/types";

export const metadata: Metadata = {
  title: "Notification Vibes — SunLetter",
  robots: { index: false, follow: false },
};

export default async function OnboardingNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ client, user }, params] = await Promise.all([
    requireUser(),
    searchParams,
  ]);

  const [settingsRes, prefsRes] = await Promise.all([
    client
      .from("notification_settings")
      .select(
        "globally_enabled, quiet_hours_enabled, quiet_hours_start, quiet_hours_end, timezone, frequency_preferences",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("notification_preferences")
      .select("category, enabled, preferred_time, applicable_days, scheduling_preference")
      .eq("user_id", user.id),
  ]);

  const base = defaultNotifications("UTC");
  const savedRows = new Map(
    (prefsRes.data ?? []).map((row) => [
      row.category as NotificationCategory,
      row,
    ]),
  );

  // If user hasn't saved Step 2 yet, match the screenshot defaults
  const hasSaved = (prefsRes.data ?? []).length > 0;
  const categories = base.categories.map((cat) => {
    const saved = savedRows.get(cat.category);
    if (saved) {
      return {
        ...cat,
        enabled: Boolean(saved.enabled),
        preferredTime: saved.preferred_time
          ? String(saved.preferred_time).slice(0, 5)
          : cat.preferredTime,
        applicableDays: Array.isArray(saved.applicable_days)
          ? saved.applicable_days
          : cat.applicableDays,
        schedulingPreference:
          saved.scheduling_preference ?? cat.schedulingPreference,
      };
    }
    if (!hasSaved && cat.category === "personalized_letters") {
      return { ...cat, enabled: true };
    }
    return cat;
  });

  const initialData: NotificationsData = {
    settings: settingsRes.data
      ? {
          globallyEnabled: Boolean(settingsRes.data.globally_enabled),
          quietHoursEnabled: Boolean(settingsRes.data.quiet_hours_enabled),
          quietHoursStart: String(settingsRes.data.quiet_hours_start ?? "22:30").slice(0, 5),
          quietHoursEnd: String(settingsRes.data.quiet_hours_end ?? "06:00").slice(0, 5),
          timezone: String(settingsRes.data.timezone ?? "UTC"),
          frequency:
            settingsRes.data.frequency_preferences === "minimal" ||
            settingsRes.data.frequency_preferences === "balanced" ||
            settingsRes.data.frequency_preferences === "frequent"
              ? settingsRes.data.frequency_preferences
              : "balanced",
        }
      : base.settings,
    categories,
  };

  const from = typeof params.from === "string" ? params.from : undefined;
  const backHref =
    from === "profile"
      ? "/profile"
      : from === "dashboard"
        ? "/dashboard"
        : "/onboarding";
  const backLabel =
    from === "profile"
      ? "Back to Profile"
      : from === "dashboard"
        ? "Back to Dashboard"
        : "Back to Step 1";

  return (
    <Step2NotificationVibes
      initialData={initialData}
      backHref={backHref}
      backLabel={backLabel}
    />
  );
}
