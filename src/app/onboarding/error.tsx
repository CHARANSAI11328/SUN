"use client";
import { ErrorState } from "../../components/onboarding/ErrorState";

export default function OnboardingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="ob-shell">
      <div style={{ maxWidth: 540, margin: "48px auto" }}>
        <ErrorState
          message="We couldn't load your onboarding progress right now. Your saved answers are safe."
          onRetry={reset}
          retryLabel="Reload Onboarding"
        />
      </div>
    </main>
  );
}
