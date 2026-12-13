import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "./globals.css";
import "../styles/sunletter.css";
import { WorkspaceNav } from "../components/WorkspaceNav";
export const metadata: Metadata = {
  title: "SunLetter — A little sunshine in your everyday life",
  description:
    "A thoughtful academic and lifestyle companion for students. Plan your studies, make the most of your journey, and find time for yourself.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icons/sunletter.svg" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFF9EF",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <WorkspaceNav />
        {children}
      </body>
    </html>
  );
}
