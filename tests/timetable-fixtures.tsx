"use client";
/** Isolated visual fixtures. Imported ONLY by tests/timetable-app, never src/app. */
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  TimetableProvider,
  useTimetable,
} from "../src/components/timetable/TimetableProvider";
import {
  TimetableShell,
  StatePanel,
} from "../src/components/timetable/Primitives";
import {
  TimetableSetup,
  ConfirmationScreen,
  ManagementScreen,
} from "../src/components/timetable/TimetablePages";
import {
  TimetableImageUploader,
  ImagePreparation,
  ProcessingScreen,
  OCRProgress,
} from "../src/components/timetable/ImageWorkflow";
import { TimetableEditor } from "../src/components/timetable/TimetableEditor";
import { TimetableScreen } from "../src/components/timetable/ScheduleViews";
import {
  timetableService,
  type TimetableService,
} from "../src/lib/timetable/service";
import type {
  TimetableEntry,
  TimetableVersion,
  Weekday,
} from "../src/lib/timetable/types";

const subjects = [
  {
    id: "math",
    name: "Applied Mathematics",
    code: "MAT-201",
    color: "lavender" as const,
  },
  {
    id: "lab",
    name: "Computer Science Lab",
    code: "CS-204",
    color: "sage" as const,
  },
  {
    id: "design",
    name: "Design & Communication",
    code: "DES-103",
    color: "blush" as const,
  },
];
const entries: TimetableEntry[] = [1, 2, 3, 4, 5, 6].flatMap((day) => [
  {
    id: `math-${day}`,
    weekday: day as Weekday,
    period: 1,
    subject: subjects[0],
    startTime: "09:00",
    endTime: "10:00",
    faculty: "Fixture Faculty",
    room: "Room 204",
    sessionType: "lecture" as const,
  },
  {
    id: `design-${day}`,
    weekday: day as Weekday,
    period: 2,
    subject: subjects[2],
    startTime: "10:15",
    endTime: "11:15",
    faculty: "Fixture Faculty",
    room: "Room 106",
    sessionType: "tutorial" as const,
    confidence: 0.6,
  },
  {
    id: `break-${day}`,
    weekday: day as Weekday,
    period: null,
    subject: { id: "break", name: "Lunch break", color: "sunshine" as const },
    startTime: "11:15",
    endTime: "12:00",
    faculty: "",
    room: "",
    sessionType: "break" as const,
  },
  {
    id: `lab-${day}`,
    weekday: day as Weekday,
    period: 3,
    subject: subjects[1],
    startTime: "12:00",
    endTime: "14:00",
    faculty: "Fixture Faculty",
    room: "Lab 03",
    sessionType: "laboratory" as const,
    notes:
      "This is isolated visual test content, not a real student timetable.",
  },
]);
const version: TimetableVersion = {
  id: "fixture-version",
  name: "Visual fixture · Semester 3",
  effectiveFrom: "2026-12-01",
  entries,
  exceptions: [
    {
      id: "holiday",
      date: "2026-12-13",
      kind: "holiday",
      note: "Fixture college holiday",
    },
    {
      id: "cancel",
      date: "2026-12-10",
      kind: "cancellation",
      entryId: "math-4",
      note: "Fixture cancellation",
    },
    {
      id: "replace",
      date: "2026-12-10",
      kind: "replacement",
      entryId: "design-4",
      note: "Fixture replacement",
      replacement: {
        ...entries[1],
        id: "replacement",
        weekday: 4,
        subject: { ...subjects[2], name: "Replacement seminar" },
        sessionType: "seminar",
      },
    },
  ],
  source: "image",
  status: "active",
  updatedAt: "2026-12-10T00:00:00Z",
};
const confirmed = {
  version,
  summary: {
    totalSubjects: 3,
    weeklyClasses: 18,
    workingDays: 6,
    academicHours: 24,
    nextClass: entries[0],
  },
};
const service: TimetableService = {
  ...timetableService,
  fetchDailySchedule: async () => ({
    ok: true,
    data: { version, entries, exceptions: version.exceptions },
  }),
  fetchWeeklySchedule: async () => ({
    ok: true,
    data: { version, entries, exceptions: version.exceptions },
  }),
  fetchClassDetails: async (id) => ({
    ok: true,
    data: entries.find((e) => e.id === id)!,
  }),
  listVersions: async () => ({
    ok: true,
    data: [
      version,
      {
        ...version,
        id: "draft-fixture",
        status: "draft",
        name: "Saved draft fixture",
      },
      {
        ...version,
        id: "archive-fixture",
        status: "archived",
        name: "Previous semester fixture",
      },
    ],
  }),
};
function ReviewImage() {
  const { setFile } = useTimetable();
  useEffect(() => {
    let active = true;
    fetch("/assets/timetable-upload.webp")
      .then((r) => r.blob())
      .then((b) => {
        if (active)
          setFile(new File([b], "fixture-image.webp", { type: "image/webp" }));
      });
    return () => {
      active = false;
    };
  }, [setFile]);
  return null;
}
function Screens() {
  const pathname = usePathname();
  const screen = pathname.split("/").pop();
  if (screen === "setup") return <TimetableSetup />;
  if (screen === "upload") return <TimetableImageUploader />;
  if (screen === "prepare") return <ImagePreparation />;
  if (screen === "processing") return <ProcessingScreen />;
  if (screen === "review")
    return (
      <>
        <ReviewImage />
        <TimetableEditor mode="review" />
      </>
    );
  if (screen === "manual") return <TimetableEditor mode="manual" />;
  if (screen === "edit") return <TimetableEditor mode="edit" />;
  if (screen === "confirmation") return <ConfirmationScreen />;
  if (screen === "manage") return <ManagementScreen />;
  if (screen === "ocr-running")
    return (
      <OCRProgress
        state={{ status: "running", stage: "identifying", progress: 52 }}
        onCancel={() => {}}
        onRetry={() => {}}
      />
    );
  if (screen === "ocr-timeout")
    return (
      <OCRProgress
        state={{
          status: "timed-out",
          message: "The test service reported a timeout.",
        }}
        onCancel={() => {}}
        onRetry={() => {}}
      />
    );
  if (screen === "error")
    return (
      <StatePanel
        kind="error"
        title="The timetable connection is unavailable"
        message="Isolated connection failure state."
      />
    );
  if (screen === "loading")
    return (
      <StatePanel
        kind="loading"
        title="Gathering your week…"
        message="Isolated loading state."
      />
    );
  return <TimetableScreen />;
}
export function FixtureApp({ populated = false }: { populated?: boolean }) {
  return (
    <TimetableProvider
      academic={{
        semester: "3",
        institution: "Isolated test fixture",
        timezone: "Asia/Kolkata",
      }}
      service={populated ? service : timetableService}
      initial={
        populated
          ? {
              draft: version,
              extraction: { jobId: "fixture", draft: version, issues: [] },
              confirmed,
            }
          : undefined
      }
    >
      <TimetableShell>
        <Screens />
      </TimetableShell>
    </TimetableProvider>
  );
}
