import { LoadingState } from "../../components/onboarding/LoadingState";

export default function OnboardingLoading() {
  return (
    <main id="main" className="ob-shell">
      <div style={{ maxWidth: 540, margin: "48px auto" }}>
        <LoadingState
          title="Loading your SunLetter onboarding…"
          subtitle="Fetching your saved routine and preferences."
        />
      </div>
    </main>
  );
}
