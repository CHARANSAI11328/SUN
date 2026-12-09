"use client";

export const ONBOARDING_STEP_TITLES = [
  "Personal",
  "Academic",
  "Daily Routine",
  "Travel",
  "Study Pace",
  "Notifications",
  "Timetable",
] as const;

export function OnboardingProgress({
  currentStep,
  completedSteps,
  maxReachableStep,
  onSelectStep,
}: {
  currentStep: number;
  completedSteps: number[];
  maxReachableStep: number;
  onSelectStep: (step: number) => void;
}) {
  const displayStep = Math.min(currentStep, 7);
  const pct = Math.round((displayStep / 7) * 100);
  const doneSet = new Set(completedSteps);

  return (
    <div className="ob-progress-wrap" aria-label="Onboarding progress">
      <div className="ob-progress-meta">
        <span>
          {currentStep <= 7
            ? `${displayStep} of 7 · ${ONBOARDING_STEP_TITLES[displayStep - 1]}`
            : "Setup summary"}
        </span>
        <div className="ob-dots" role="tablist" aria-label="Onboarding steps">
          {ONBOARDING_STEP_TITLES.map((title, idx) => {
            const stepNum = idx + 1;
            const reachable = stepNum <= maxReachableStep;
            const isActive = currentStep === stepNum;
            const isDone = doneSet.has(stepNum);
            return (
              <button
                key={title}
                type="button"
                className="ob-dot"
                data-active={isActive ? "true" : "false"}
                data-done={isDone && !isActive ? "true" : "false"}
                disabled={!reachable}
                onClick={() => reachable && onSelectStep(stepNum)}
                aria-label={`Step ${stepNum}: ${title}`}
                aria-current={isActive ? "step" : undefined}
              />
            );
          })}
        </div>
      </div>
      <div className="ob-progress-track" aria-hidden="true">
        <div
          className="ob-progress-fill"
          style={{ width: `${currentStep > 7 ? 100 : pct}%` }}
        />
      </div>
    </div>
  );
}
