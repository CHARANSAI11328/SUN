export function authConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const site = process.env.SITE_URL;
  if (!url || !key || !site) return null;
  const origin = new URL(site).origin;
  if (process.env.NODE_ENV === "production" && !origin.startsWith("https://"))
    return null;
  return { url, key, origin };
}
export const futureDestination = (completed: boolean) =>
  completed ? "/dashboard" : "/onboarding";
