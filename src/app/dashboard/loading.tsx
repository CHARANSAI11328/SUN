import { StatePanel } from "../../components/timetable/Primitives";

export default function Loading() {
  return (
    <StatePanel
      kind="loading"
      title="Loading your home…"
      message="Fetching your classes and focus tasks."
    />
  );
}
