import { StatePanel } from "../../components/timetable/Primitives";

export default function Loading() {
  return (
    <StatePanel
      kind="loading"
      title="Loading your profile…"
      message="Fetching your account and preferences."
    />
  );
}
