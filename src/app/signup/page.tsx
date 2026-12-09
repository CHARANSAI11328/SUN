import { AuthPage } from "../../components/auth/AuthPage";
export const metadata = {
  title: "Signup — SunLetter",
  robots: { index: false, follow: false },
};
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AuthPage mode="signup" searchParams={searchParams} />;
}
