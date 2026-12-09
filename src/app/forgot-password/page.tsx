import { AuthPage } from "../../components/auth/AuthPage";
export const metadata = {
  title: "Forgot Password — SunLetter",
  robots: { index: false, follow: false },
};
export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <AuthPage mode="forgot-password" searchParams={searchParams} />;
}
