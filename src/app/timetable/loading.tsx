import { StatePanel } from "../../components/timetable/Primitives";
export default function Loading() {
  return (
    <StatePanel
      kind="loading"
      title="A moment for your week…"
      message="Loading your timetable workspace."
    />
  );
}
