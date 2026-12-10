import { FixtureApp } from "../../../timetable-fixtures";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const params = await searchParams;
  return <FixtureApp populated={"populated" in params} />;
}
