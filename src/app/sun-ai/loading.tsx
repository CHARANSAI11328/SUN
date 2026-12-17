import { StatePanel } from "../../components/timetable/Primitives";

export default function Loading() {
  return (
    <StatePanel
      kind="loading"
      title="Waking up Sun AI…"
      message="Loading your study companion."
    />
  );
}
