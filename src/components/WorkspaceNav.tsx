"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  CheckSquare,
  Home,
  Sparkles,
  User,
} from "lucide-react";
import { Logo } from "./Logo";

const destinations = [
  ["/dashboard", "Home", Home],
  ["/timetable", "Timetable", CalendarDays],
  ["/sun-ai", "Sun AI", Sparkles],
  ["/tasks", "Tasks", CheckSquare],
  ["/profile", "Profile", User],
] as const;

export function WorkspaceNav() {
  const path = usePathname();
  if (
    !destinations.some(([href]) => path === href || path.startsWith(href + "/"))
  )
    return null;
  return (
    <header className="workspace-header">
      <div>
        <Link href="/dashboard" className="sun-logo">
          <Logo />
          SunLetter
        </Link>
        <nav aria-label="Study workspace">
          {destinations.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                path === href || path.startsWith(href + "/")
                  ? "page"
                  : undefined
              }
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <Link
          className="sun-bell"
          href="/onboarding/notifications"
          aria-label="Notification preferences"
        >
          <Bell size={19} />
        </Link>
      </div>
    </header>
  );
}
