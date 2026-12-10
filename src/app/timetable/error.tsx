"use client";
import { StatePanel } from "../../components/timetable/Primitives";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <StatePanel
      kind="error"
      title="We couldn't open your timetable"
      message="The connection may be unavailable. Try again in a moment."
    >
      <button className="tt-button" onClick={reset}>
        Try again
      </button>
    </StatePanel>
  );
}
