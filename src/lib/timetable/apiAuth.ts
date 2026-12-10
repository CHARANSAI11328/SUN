import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { authConfig } from "../auth/config";
import { authClient } from "../auth/server";

export const TIMETABLE_NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
};

export interface TimetableApiAuth {
  client: SupabaseClient;
  user: User;
}

export async function requireTimetableApiUser(): Promise<TimetableApiAuth | null> {
  if (!authConfig()) return null;
  const client = await authClient(false);
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user || !user.email_confirmed_at) return null;
  return { client, user };
}

export function timetableApiError(
  status: number,
  code: string,
  message: string,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json(
    { ok: false, code, message, ...extra },
    { status, headers: TIMETABLE_NO_STORE_HEADERS },
  );
}

export function timetableApiOk<T>(data: T, status = 200) {
  return NextResponse.json(
    { ok: true, data },
    { status, headers: TIMETABLE_NO_STORE_HEADERS },
  );
}

export function serviceResultResponse<T>(
  result:
    | { ok: true; data: T }
    | { ok: false; code: string; message: string; issues?: unknown[] },
  okStatus = 200,
) {
  if (result.ok) {
    return timetableApiOk(result.data, okStatus);
  }
  const status =
    result.code === "validation"
      ? 400
      : result.code === "unauthorized"
        ? 401
        : result.code === "not-found"
          ? 404
          : 500;
  return NextResponse.json(result, {
    status,
    headers: TIMETABLE_NO_STORE_HEADERS,
  });
}

export function isValidUuid(value: string | null | undefined): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}
