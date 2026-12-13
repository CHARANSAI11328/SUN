import type { Metadata, Viewport } from "next";
import "@fontsource-variable/nunito-sans";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "./globals.css";
import "../styles/sunletter.css";
import { WorkspaceNav } from "../components/WorkspaceNav";
import { PwaRegistrar } from "../components/pwa/PwaRegistrar";

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("sunletter-theme");if(t==="lavender"||t==="blush"||t==="sky"||t==="cream"){document.documentElement.dataset.theme=t;}}catch(e){}})();`;

export const metadata: Metadata = {
  title: "SunLetter — A little sunshine in your everyday life",
  description:
    "A thoughtful academic and lifestyle companion for students. Plan your studies, make the most of your journey, and find time for yourself.",
  icons: {
    icon: [
      { url: "/icons/sunletter.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SunLetter",
  },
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <WorkspaceNav />
        {children}
        <PwaRegistrar />
      </body>
    </html>
  );
}
