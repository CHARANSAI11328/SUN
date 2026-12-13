import {
  requireTimetableApiUser,
  serviceResultResponse,
  timetableApiError,
} from "../../../../lib/timetable/apiAuth";
import {
  getDailySchedule,
  getWeeklySchedule,
} from "../../../../lib/timetable/serverRepository";
import { dateInZone } from "../../../../lib/timetable/logic";
import { isIsoDate } from "../../../../lib/timetable/validation";

export async function GET(request: Request) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "daily";
  const { data: studentProfile } = await auth.client
    .from("student_profiles")
    .select("timezone")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const timezone =
    typeof studentProfile?.timezone === "string" &&
    studentProfile.timezone.trim()
      ? studentProfile.timezone.trim()
      : "UTC";
  const today = dateInZone(new Date(), timezone);

  if (mode === "weekly") {
    const weekStart = searchParams.get("weekStart") ?? today;
    if (!isIsoDate(weekStart)) {
      return timetableApiError(
        400,
        "validation",
        "weekStart must be YYYY-MM-DD.",
      );
    }
    const result = await getWeeklySchedule(auth.client, auth.user.id, weekStart);
    return serviceResultResponse(result);
  }

  const date = searchParams.get("date") ?? today;
  if (!isIsoDate(date)) {
    return timetableApiError(400, "validation", "date must be YYYY-MM-DD.");
  }
  const result = await getDailySchedule(auth.client, auth.user.id, date);
  return serviceResultResponse(result);
}
