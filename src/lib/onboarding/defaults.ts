import type {
  AcademicInfoData,
  DailyRoutineData,
  NotificationCategory,
  NotificationCategoryPreference,
  NotificationsData,
  PersonalInfoData,
  StudyPreferencesData,
  TimetablePrepData,
  TravelRoutineData,
} from "./types";

export const NOTIFICATION_CATEGORY_META: ReadonlyArray<{
  category: NotificationCategory;
  title: string;
  description: string;
  suggestedTime: string;
  defaultScheduling: NotificationCategoryPreference["schedulingPreference"];
}> = [
  {
    category: "morning_greeting",
    title: "Morning greeting",
    description: "A calm start-of-day check-in aligned with your wake-up time.",
    suggestedTime: "06:30",
    defaultScheduling: "standard",
  },
  {
    category: "daily_timetable",
    title: "Daily college timetable reminder",
    description: "Overview of today's classes before college begins.",
    suggestedTime: "08:00",
    defaultScheduling: "before_event",
  },
  {
    category: "travel_learning",
    title: "Travel learning reminder",
    description: "Optional prompt for audio lessons or quick revision during commute.",
    suggestedTime: "08:30",
    defaultScheduling: "before_event",
  },
  {
    category: "meal_reminder",
    title: "Meal reminder",
    description: "Gentle nudges around your breakfast, lunch, and dinner windows.",
    suggestedTime: "13:00",
    defaultScheduling: "gentle_window",
  },
  {
    category: "hydration_reminder",
    title: "Hydration reminder",
    description: "Periodic reminders to drink water through busy college hours.",
    suggestedTime: "11:00",
    defaultScheduling: "gentle_window",
  },
  {
    category: "assignment_deadline",
    title: "Assignment deadline reminder",
    description: "Advance reminders for upcoming submissions.",
    suggestedTime: "18:00",
    defaultScheduling: "before_event",
  },
  {
    category: "exam_reminder",
    title: "Examination reminder",
    description: "Focused countdown alerts ahead of scheduled tests and exams.",
    suggestedTime: "09:00",
    defaultScheduling: "exam_countdown",
  },
  {
    category: "evening_study",
    title: "Evening study reminder",
    description: "Cue to start your planned study session after rest.",
    suggestedTime: "19:00",
    defaultScheduling: "standard",
  },
  {
    category: "rest_reminder",
    title: "Rest reminder",
    description: "Nudge to step away and take breaks between study blocks.",
    suggestedTime: "20:30",
    defaultScheduling: "gentle_window",
  },
  {
    category: "goodnight_message",
    title: "Goodnight message",
    description: "A gentle wind-down note ahead of your bedtime.",
    suggestedTime: "22:00",
    defaultScheduling: "before_event",
  },
  {
    category: "personalized_letters",
    title: "Personalized letters",
    description:
      "Optional heartfelt notes written by another person rather than automatically generated. Disabled unless you explicitly opt in.",
    suggestedTime: "21:00",
    defaultScheduling: "standard",
  },
];

export function emptyPersonalInfo(fullName = "", oauthAvatarUrl: string | null = null): PersonalInfoData {
  return {
    fullName,
    preferredName: "",
    preferredLanguage: "en",
    avatarStoragePath: null,
    oauthAvatarUrl,
  };
}

export function emptyAcademicInfo(): AcademicInfoData {
  return {
    institutionName: "",
    degree: "",
    department: "",
    academicYear: "",
    semester: "",
    section: "",
  };
}

export function emptyDailyRoutine(): DailyRoutineData {
  return {
    wakeUpTime: "",
    bedtime: "",
    collegeStartTime: "",
    collegeEndTime: "",
    breakfastTime: "",
    lunchTime: "",
    dinnerTime: "",
    afterCollegeRestMinutes: 30,
    workingDays: [],
    dayOverrides: {},
  };
}

export function emptyTravelRoutine(): TravelRoutineData {
  return {
    travelMethod: "college_bus",
    morningDeparture: "",
    morningArrival: "",
    eveningDeparture: "",
    eveningArrival: "",
    learningPreferences: [],
    dayOverrides: {},
  };
}

export function emptyStudyPreferences(): StudyPreferencesData {
  return {
    dailyStudyTargetMinutes: 90,
    sessionDurationMinutes: 25,
    breakDurationMinutes: 5,
    preferredStudyTime: "evening",
    learningMethods: [],
    academicPriorities: [],
    weekendPreferences: {
      mode: "lighter",
      targetMinutes: 60,
    },
    energyBasedPlanningEnabled: true,
  };
}

export function defaultNotifications(timezone = "UTC"): NotificationsData {
  return {
    settings: {
      globallyEnabled: true,
      quietHoursEnabled: true,
      quietHoursStart: "22:30",
      quietHoursEnd: "06:00",
      timezone,
      frequency: "balanced",
    },
    categories: NOTIFICATION_CATEGORY_META.map((meta) => ({
      category: meta.category,
      enabled: false,
      preferredTime: meta.suggestedTime,
      applicableDays: [1, 2, 3, 4, 5, 6, 7],
      schedulingPreference: meta.defaultScheduling,
    })),
  };
}

export function emptyTimetablePrep(): TimetablePrepData {
  return {
    preference: "",
    hasTimetableImage: false,
  };
}
