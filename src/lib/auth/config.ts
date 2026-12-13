export function authConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const site = process.env.SITE_URL;
  if (!url || !key || !site) return null;
  let parsed: URL;
  try {
    parsed = new URL(site);
  } catch {
    return null;
  }
  const { origin, protocol, hostname } = parsed;
  const isLoopback =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]";
  if (
    process.env.NODE_ENV === "production" &&
    protocol !== "https:" &&
    !(protocol === "http:" && isLoopback)
  ) {
    return null;
  }
  return { url, key, origin };
}
export const futureDestination = () => "/dashboard";
