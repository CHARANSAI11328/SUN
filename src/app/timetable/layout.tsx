import type { Metadata } from "next";
import { requireUser } from "../../lib/auth/server";
import type { AcademicContext } from "../../lib/timetable/types";
import { TimetableProvider } from "../../components/timetable/TimetableProvider";
import { Notice, TimetableShell } from "../../components/timetable/Primitives";
import "../../styles/timetable.css";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "My Timetable · SunLetter",
  robots: { index: false, follow: false },
};
export default async function TimetableLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { client, user } = await requireUser();
  const [student, routine] = await Promise.all([
    client
      .from("student_profiles")
      .select("semester,institution_name,timezone")
      .eq("user_id", user.id)
      .maybeSingle(),
    client
      .from("daily_routines")
      .select(
        "working_days,college_start_time,college_end_time,day_specific_overrides",
      )
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const academic: AcademicContext = {
    semester: student.data?.semester ?? undefined,
    institution: student.data?.institution_name ?? undefined,
    timezone: student.data?.timezone ?? undefined,
    workingDays: routine.data?.working_days ?? undefined,
    collegeStartTime: routine.data?.college_start_time ?? undefined,
    collegeEndTime: routine.data?.college_end_time ?? undefined,
    dayOverrides: routine.data?.day_specific_overrides ?? undefined,
    error:
      student.error || routine.error
        ? "Your academic details couldn't be loaded. You can still prepare a timetable; no personal details have been assumed."
        : undefined,
  };
  return (
    <TimetableProvider academic={academic}>
      <TimetableShell>
        {academic.error && <Notice error>{academic.error}</Notice>}
        {children}
      </TimetableShell>
    </TimetableProvider>
  );
}
