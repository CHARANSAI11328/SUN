export const dynamic = "force-dynamic";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "../../lib/auth/server";
import { loadOnboardingState } from "../../lib/onboarding/repository";
import { ErrorState } from "../../components/onboarding/ErrorState";
import { OnboardingFlow } from "../../components/onboarding/OnboardingFlow";

export const metadata: Metadata = {
  title: "Onboarding — SunLetter",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { client, user } = await requireUser();
  const { state, error } = await loadOnboardingState(client, user);

  if (error || !state) {
    return (
      <main id="main" className="ob-shell">
        <div style={{ maxWidth: 540, margin: "40px auto" }}>
          <ErrorState
            message={
              error ??
              "Could not load your onboarding profile. Please refresh and try again."
            }
          />
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <Link href="/auth/complete" className="ob-icon-btn">
              Check account status
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const params = await searchParams;
  const requestedStep = Number(params.step);
  const maxCompleted =
    state.progress.completedSteps.length > 0
      ? Math.max(...state.progress.completedSteps)
      : 0;
  const maxAllowed = state.onboardingCompleted
    ? 8
    : Math.min(8, Math.max(state.progress.currentStep, maxCompleted + 1));

  let initialStep = state.onboardingCompleted
    ? 8
    : Math.min(maxAllowed, Math.max(1, state.progress.currentStep));

  if (
    Number.isInteger(requestedStep) &&
    requestedStep >= 1 &&
    requestedStep <= maxAllowed
  ) {
    initialStep = requestedStep;
  }

  return <OnboardingFlow initialState={state} initialStep={initialStep} />;
}
