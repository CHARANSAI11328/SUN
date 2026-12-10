import {
  isValidUuid,
  requireTimetableApiUser,
  serviceResultResponse,
  timetableApiError,
} from "../../../../../lib/timetable/apiAuth";
import { getClassDetails } from "../../../../../lib/timetable/serverRepository";

export async function GET(
  _request: Request,
  context: { params: Promise<{ entryId: string }> },
) {
  const auth = await requireTimetableApiUser();
  if (!auth) {
    return timetableApiError(401, "unauthorized", "Authentication required.");
  }

  const { entryId } = await context.params;
  if (!isValidUuid(entryId)) {
    return timetableApiError(400, "validation", "Invalid class entry ID.");
  }

  const result = await getClassDetails(auth.client, auth.user.id, entryId);
  return serviceResultResponse(result);
}
