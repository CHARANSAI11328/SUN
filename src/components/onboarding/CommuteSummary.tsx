import { BusFront } from "lucide-react";
import {
  calculateCommuteMetrics,
  formatDuration,
} from "../../lib/onboarding/time";
import type { TravelRoutineData, Weekday } from "../../lib/onboarding/types";

export function CommuteSummary({
  workingDays,
  commute,
}: {
  workingDays: Weekday[];
  commute: TravelRoutineData;
}) {
  const metrics = calculateCommuteMetrics(workingDays, commute);

  if (!metrics.active) {
    return (
      <div className="ob-card ob-card--tint-sun">
        <p className="ob-card-title">
          <BusFront size={17} aria-hidden="true" />
          Commute summary
        </p>
        <p className="ob-hint">
          No regular commute selected — SunLetter will keep your travel schedule clear.
        </p>
      </div>
    );
  }

  return (
    <div className="ob-card ob-card--tint-sun">
      <p className="ob-card-title">
        <BusFront size={17} aria-hidden="true" />
        Commute breakdown
      </p>
      <div className="ob-summary-metrics">
        <div className="ob-metric-box">
          <span>Morning journey</span>
          <strong>{formatDuration(metrics.morningMinutes)}</strong>
        </div>
        <div className="ob-metric-box">
          <span>Evening journey</span>
          <strong>{formatDuration(metrics.eveningMinutes)}</strong>
        </div>
        <div className="ob-metric-box">
          <span>Total daily commute</span>
          <strong>{formatDuration(metrics.dailyMinutes)}</strong>
        </div>
        <div className="ob-metric-box">
          <span>
            Estimated weekly ({metrics.workingDaysCount} day
            {metrics.workingDaysCount === 1 ? "" : "s"})
          </span>
          <strong>{formatDuration(metrics.weeklyMinutes)}</strong>
        </div>
      </div>
      {metrics.overrideDaysCount > 0 && (
        <p className="ob-hint">
          Includes day-specific commute overrides for {metrics.overrideDaysCount}{" "}
          working day{metrics.overrideDaysCount === 1 ? "" : "s"}.
        </p>
      )}
    </div>
  );
}
