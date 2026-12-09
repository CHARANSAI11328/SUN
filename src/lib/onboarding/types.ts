export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type LanguageCode = "en" | "te";
export type TravelMethod =
  | "college_bus"
  | "public_bus"
  | "train"
  | "car"
  | "walking"
  | "other"
  | "none";

export type TravelActivity =
  | "audio_lessons"
  | "short_notes"
  | "flashcards"
  | "quick_quizzes"
  | "rest_relaxation"
  | "no_learning";

export type StudyTimePreference =
  | "early_morning"
  | "morning"
  | "afternoon"
  | "evening"
  | "night"
  | "flexible";

export type LearningMethod =
  | "reading_notes"
  | "audio_learning"
  | "video_learning"
  | "practice_questions"
  | "flashcards"
  | "written_revision";

export type AcademicPriority =
  | "daily_revision"
  | "upcoming_exams"
  | "assignments"
  | "backlog_clearance"
  | "skill_building"
  | "balanced";

export type NotificationCategory =
  | "morning_greeting"
  | "daily_timetable"
  | "travel_learning"
  | "meal_reminder"
  | "hydration_reminder"
  | "assignment_deadline"
  | "exam_reminder"
  | "evening_study"
  | "rest_reminder"
  | "goodnight_message"
  | "personalized_letters";

export type NotificationSchedulingPref =
  | "standard"
  | "before_event"
  | "gentle_window"
  | "exam_countdown";

export type NotificationFrequency = "minimal" | "balanced" | "frequent";

export type TimetableSetupPref =
  | "image_upload"
  | "manual_entry"
  | "setup_later";

export interface PersonalInfoData {
  fullName: string;
  preferredName: string;
  preferredLanguage: LanguageCode;
  avatarStoragePath: string | null;
  oauthAvatarUrl: string | null;
}

export interface AcademicInfoData {
  institutionName: string;
  degree: string;
  department: string;
  academicYear: string;
  semester: string;
  section: string;
}

export interface DayRoutineOverride {
  collegeStartTime: string;
  collegeEndTime: string;
}

export interface DailyRoutineData {
  wakeUpTime: string;
  bedtime: string;
  collegeStartTime: string;
  collegeEndTime: string;
  breakfastTime: string;
  lunchTime: string;
  dinnerTime: string;
  afterCollegeRestMinutes: number;
  workingDays: Weekday[];
  dayOverrides: Partial<Record<Weekday, DayRoutineOverride>>;
}

export interface DayCommuteOverride {
  morningDeparture: string;
  morningArrival: string;
  eveningDeparture: string;
  eveningArrival: string;
}

export interface TravelRoutineData {
  travelMethod: TravelMethod;
  morningDeparture: string;
  morningArrival: string;
  eveningDeparture: string;
  eveningArrival: string;
  learningPreferences: TravelActivity[];
  dayOverrides: Partial<Record<Weekday, DayCommuteOverride>>;
}

export interface WeekendStudyPreference {
  mode: "same" | "lighter" | "focused" | "rest";
  targetMinutes: number;
}

export interface StudyPreferencesData {
  dailyStudyTargetMinutes: number;
  sessionDurationMinutes: number;
  breakDurationMinutes: number;
  preferredStudyTime: StudyTimePreference;
  learningMethods: LearningMethod[];
  academicPriorities: AcademicPriority[];
  weekendPreferences: WeekendStudyPreference;
  energyBasedPlanningEnabled: boolean;
}

export interface NotificationCategoryPreference {
  category: NotificationCategory;
  enabled: boolean;
  preferredTime: string;
  applicableDays: Weekday[];
  schedulingPreference: NotificationSchedulingPref;
}

export interface NotificationSettingsData {
  globallyEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  timezone: string;
  frequency: NotificationFrequency;
}

export interface NotificationsData {
  settings: NotificationSettingsData;
  categories: NotificationCategoryPreference[];
}

export interface TimetablePrepData {
  preference: TimetableSetupPref | "";
  hasTimetableImage: boolean;
}

export interface OnboardingProgressData {
  currentStep: number;
  completedSteps: number[];
  status: "not_started" | "in_progress" | "completed";
  completedAt: string | null;
}

export interface OnboardingState {
  userId: string;
  email: string;
  onboardingCompleted: boolean;
  progress: OnboardingProgressData;
  personal: PersonalInfoData;
  academic: AcademicInfoData;
  routine: DailyRoutineData;
  commute: TravelRoutineData;
  study: StudyPreferencesData;
  notifications: NotificationsData;
  timetable: TimetablePrepData;
}

export interface StepActionResult {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  nextStep?: number;
  completed?: boolean;
  savedAt?: string;
}
