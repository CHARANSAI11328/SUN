"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import {
  completeOnboardingAction,
  saveOnboardingStepAction,
} from "../../lib/onboarding/actions";
import type { OnboardingState } from "../../lib/onboarding/types";
import { OnboardingLayout } from "./OnboardingLayout";
import { OnboardingProgress } from "./OnboardingProgress";
import { Frame01Personal } from "./frames/Frame01Personal";
import { Frame02Academic } from "./frames/Frame02Academic";
import { Frame03Routine } from "./frames/Frame03Routine";
import { Frame04Travel } from "./frames/Frame04Travel";
import { Frame05Study } from "./frames/Frame05Study";
import { Frame06Notifications } from "./frames/Frame06Notifications";
import { Frame07Timetable } from "./frames/Frame07Timetable";
import { OnboardingCompletion } from "./frames/OnboardingCompletion";

const FRAME_META: Record<
  number,
  {
    heading: string;
    subtitle: string;
    art: {
      src: string;
      alt: string;
      width: number;
      height: number;
      banner?: boolean;
    };
  }
> = {
  1: {
    heading: "Let's make SunLetter yours.",
    subtitle: "A little about you helps us make every day more personal.",
    art: {
      src: "/assets/study-planner-latte.webp",
      alt: "A pastel study planner with a warm latte and pen.",
      width: 1254,
      height: 1254,
    },
  },
  2: {
    heading: "Tell us about your college life.",
    subtitle:
      "Share your college and course details so SunLetter can organize around your actual program.",
    art: {
      src: "/assets/books-potted-plant.webp",
      alt: "A pastel stack of books beside a potted plant.",
      width: 1254,
      height: 1254,
    },
  },
  3: {
    heading: "Every day has its own rhythm.",
    subtitle:
      "Set your sleep window, college hours, working days, and flexible daily timings.",
    art: {
      src: "/assets/study-planner-latte.webp",
      alt: "A pastel planner showing a gentle daily schedule.",
      width: 1254,
      height: 1254,
    },
  },
  4: {
    heading: "Let's make your journey a little easier.",
    subtitle:
      "Share how you commute so SunLetter calculates your travel time without tracking location.",
    art: {
      src: "/assets/sunset-bus-banner.webp",
      alt: "A student looking out a bus window at sunset with books and headphones.",
      width: 1672,
      height: 941,
      banner: true,
    },
  },
  5: {
    heading: "Study at your own pace.",
    subtitle:
      "Pick session lengths, breaks, learning methods, and weekend habits that fit you.",
    art: {
      src: "/assets/study-progress-ring.webp",
      alt: "Pastel books framed inside a progress ring.",
      width: 1254,
      height: 1254,
    },
  },
  6: {
    heading: "A little sunshine, right when you need it.",
    subtitle:
      "Configure quiet hours, your timezone, and each reminder category independently.",
    art: {
      src: "/assets/verification-reminder.webp",
      alt: "A cheerful pastel phone surrounded by gentle reminder cards.",
      width: 1254,
      height: 1254,
    },
  },
  7: {
    heading: "Your college timetable, simplified.",
    subtitle:
      "Upload your college timetable in the next step, and SunLetter will help organize your classes into a digital weekly schedule.",
    art: {
      src: "/assets/timetable-upload.webp",
      alt: "A pastel timetable upload workspace illustration.",
      width: 1254,
      height: 1254,
    },
  },
};

export function OnboardingFlow({
  initialState,
  initialStep,
}: {
  initialState: OnboardingState;
  initialStep: number;
}) {
  const [state, setState] = useState<OnboardingState>(initialState);
  const [step, setStep] = useState<number>(initialStep);
  const [serverError, setServerError] = useState<string>("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedStepHint, setSavedStepHint] = useState<Record<number, string>>({});
  const [isPending, startTransition] = useTransition();

  const maxCompleted =
    state.progress.completedSteps.length > 0
      ? Math.max(...state.progress.completedSteps)
      : 0;
  const maxReachableStep = state.onboardingCompleted
    ? 8
    : Math.min(8, Math.max(state.progress.currentStep, maxCompleted + 1));

  const goToStep = (target: number) => {
    setServerError("");
    setFieldErrors({});
    if (target === 6 && typeof window !== "undefined") {
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz && tz !== "UTC" && state.notifications.settings.timezone === "UTC") {
          setState((prev) => ({
            ...prev,
            notifications: {
              ...prev.notifications,
              settings: { ...prev.notifications.settings, timezone: tz },
            },
          }));
        }
      } catch {
        // Ignore if Intl timezone is unavailable
      }
    }
    setStep(target);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleSaveStep = async (stepNum: number, payload: unknown) => {
    if (isPending) return;
    setServerError("");
    setFieldErrors({});

    startTransition(async () => {
      const res = await saveOnboardingStepAction(stepNum, payload);
      if (!res.ok) {
        setServerError(res.error ?? "Could not save this step.");
        setFieldErrors(res.fieldErrors ?? {});
        return;
      }

      const nextStep = res.nextStep ?? Math.min(8, stepNum + 1);
      setState((prev) => {
        const mergedCompleted = Array.from(
          new Set([...prev.progress.completedSteps, stepNum]),
        ).sort((a, b) => a - b);
        return {
          ...prev,
          progress: {
            ...prev.progress,
            completedSteps: mergedCompleted,
            currentStep: prev.onboardingCompleted
              ? 8
              : Math.max(prev.progress.currentStep, nextStep),
            status: prev.onboardingCompleted ? "completed" : "in_progress",
          },
        };
      });

      setSavedStepHint((prev) => ({
        ...prev,
        [stepNum]: "Saved to your SunLetter account.",
      }));

      if (stepNum < 7 && state.onboardingCompleted) {
        goToStep(stepNum + 1);
      } else {
        goToStep(nextStep);
      }
    });
  };

  const handleFinishSetup = async () => {
    if (isPending) return;
    setServerError("");
    startTransition(async () => {
      const res = await completeOnboardingAction();
      if (!res.ok) {
        setServerError(
          res.error ??
            "Could not finalize setup. Please confirm all steps are valid.",
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        onboardingCompleted: true,
        progress: {
          ...prev.progress,
          currentStep: 8,
          completedSteps: [1, 2, 3, 4, 5, 6, 7],
          status: "completed",
          completedAt: res.savedAt ?? new Date().toISOString(),
        },
      }));
    });
  };

  if (step === 8) {
    return (
      <OnboardingLayout
        currentStep={8}
        completedSteps={state.progress.completedSteps}
        maxReachableStep={maxReachableStep}
        onSelectStep={goToStep}
        singleColumn
      >
        <OnboardingProgress
          currentStep={8}
          completedSteps={state.progress.completedSteps}
          maxReachableStep={maxReachableStep}
          onSelectStep={goToStep}
        />
        <OnboardingCompletion
          state={state}
          onEditStep={goToStep}
          onFinishSetup={handleFinishSetup}
          pending={isPending}
          error={serverError}
        />
      </OnboardingLayout>
    );
  }

  const meta = FRAME_META[step] ?? FRAME_META[1];

  return (
    <OnboardingLayout
      currentStep={step}
      completedSteps={state.progress.completedSteps}
      maxReachableStep={maxReachableStep}
      onSelectStep={goToStep}
      illustration={meta.art}
      asideExtra={
        state.onboardingCompleted ? (
          <button
            type="button"
            className="ob-icon-btn"
            onClick={() => goToStep(8)}
          >
            Back to completion summary
          </button>
        ) : undefined
      }
    >
      <OnboardingProgress
        currentStep={step}
        completedSteps={state.progress.completedSteps}
        maxReachableStep={maxReachableStep}
        onSelectStep={goToStep}
      />

      <div className="ob-header">
        <Image
          className={`ob-mobile-art ${meta.art.banner ? "ob-mobile-art--banner" : ""}`}
          src={meta.art.src}
          width={meta.art.width}
          height={meta.art.height}
          alt={meta.art.alt}
          priority
        />
        <h1>{meta.heading}</h1>
        <p>{meta.subtitle}</p>
        {state.onboardingCompleted && (
          <div>
            <button
              type="button"
              className="ob-icon-btn"
              onClick={() => goToStep(8)}
            >
              Return to setup summary
            </button>
          </div>
        )}
      </div>

      {step === 1 && (
        <Frame01Personal
          value={state.personal}
          onChange={(personal) => setState((s) => ({ ...s, personal }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, personal: data }));
            await handleSaveStep(1, data);
          }}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[1]}
        />
      )}

      {step === 2 && (
        <Frame02Academic
          value={state.academic}
          onChange={(academic) => setState((s) => ({ ...s, academic }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, academic: data }));
            await handleSaveStep(2, data);
          }}
          onBack={() => goToStep(1)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[2]}
        />
      )}

      {step === 3 && (
        <Frame03Routine
          value={state.routine}
          onChange={(routine) => setState((s) => ({ ...s, routine }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, routine: data }));
            await handleSaveStep(3, data);
          }}
          onBack={() => goToStep(2)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[3]}
        />
      )}

      {step === 4 && (
        <Frame04Travel
          value={state.commute}
          workingDays={state.routine.workingDays}
          onChange={(commute) => setState((s) => ({ ...s, commute }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, commute: data }));
            await handleSaveStep(4, data);
          }}
          onBack={() => goToStep(3)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[4]}
        />
      )}

      {step === 5 && (
        <Frame05Study
          value={state.study}
          onChange={(study) => setState((s) => ({ ...s, study }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, study: data }));
            await handleSaveStep(5, data);
          }}
          onBack={() => goToStep(4)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[5]}
        />
      )}

      {step === 6 && (
        <Frame06Notifications
          value={state.notifications}
          onChange={(notifications) =>
            setState((s) => ({ ...s, notifications }))
          }
          onSave={async (data) => {
            setState((s) => ({ ...s, notifications: data }));
            await handleSaveStep(6, data);
          }}
          onBack={() => goToStep(5)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[6]}
        />
      )}

      {step === 7 && (
        <Frame07Timetable
          value={state.timetable}
          onChange={(timetable) => setState((s) => ({ ...s, timetable }))}
          onSave={async (data) => {
            setState((s) => ({ ...s, timetable: data }));
            await handleSaveStep(7, data);
          }}
          onBack={() => goToStep(6)}
          pending={isPending}
          serverError={serverError}
          fieldErrors={fieldErrors}
          savedHint={savedStepHint[7]}
        />
      )}
    </OnboardingLayout>
  );
}
