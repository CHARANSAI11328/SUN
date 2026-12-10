import "../../../src/app/globals.css";
import "../../../src/styles/timetable.css";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
