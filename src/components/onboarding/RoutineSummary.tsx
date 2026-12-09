import { Clock } from "lucide-react";
import { buildRoutineSummary, formatDuration } from "../../lib/onboarding/time";
import type { DailyRoutineData } from "../../lib/onboarding/types";

export function RoutineSummary({ routine }: { routine: DailyRoutineData }) {
  const summary = buildRoutineSummary(routine);

  if (summary.blocks.length === 0) {
    return (
      <div className="ob-card ob-card--tint-lavender">
        <p className="ob-card-title">
          <Clock size={17} aria-hidden="true" />
          Daily rhythm preview
        </p>
        <p className="ob-hint">
          Enter your wake-up, college, and rest timings to see your daily timeline here.
        </p>
      </div>
    );
  }

  return (
    <div className="ob-card ob-card--tint-lavender">
      <p className="ob-card-title">
        <Clock size={17} aria-hidden="true" />
        Your daily rhythm
      </p>
      <div className="ob-summary-metrics">
        <div className="ob-metric-box">
          <span>Rest / Sleep Window</span>
          <strong>
            {summary.sleepMinutes > 0
              ? formatDuration(summary.sleepMinutes)
              : "Set wake & bed"}
          </strong>
        </div>
        <div className="ob-metric-box">
          <span>College Day Length</span>
          <strong>
            {summary.collegeMinutes > 0
              ? formatDuration(summary.collegeMinutes)
              : "Set college hours"}
          </strong>
        </div>
      </div>
      <ul className="ob-timeline">
        {summary.blocks.map((block) => (
          <li key={block.label}>
            <div>
              <strong style={{ display: "block" }}>{block.label}</strong>
              <span className="ob-hint">{block.detail}</span>
            </div>
            <strong style={{ color: "var(--focus)", whiteSpace: "nowrap" }}>
              {block.time}
            </strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
