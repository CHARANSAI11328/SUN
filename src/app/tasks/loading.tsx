import { StatePanel } from "../../components/timetable/Primitives";

export default function Loading() {
  return (
    <StatePanel
      kind="loading"
      title="Loading your tasks…"
      message="Preparing your to-do list."
    />
  );
}
