import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "../Logo";
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="auth-layout">
      <aside className="auth-story">
        <div className="brand">
          <Logo />
          <span className="wordmark">SunLetter</span>
        </div>
        <p>A little sunshine in your everyday life.</p>
        <ViewTransition
          name="sunrise"
          default="none"
          share={{ "sun-login": "auto", default: "none" }}
        >
          <Image
            src="/assets/sunrise-bus-journey.webp"
            alt="A peaceful sunrise on the journey to college."
            width={1122}
            height={1402}
            sizes="45vw"
            loading="eager"
          />
        </ViewTransition>
      </aside>
      <section className="auth-panel">
        <Image
          className="botanical"
          src="/assets/botanical.webp"
          width={1254}
          height={1254}
          alt=""
        />
        <Link href="/" className="back-link">
          <ArrowLeft size={20} />
          Back to SunLetter
        </Link>
        <div className="auth-mobile-brand">
          <Logo />
          <span>SunLetter</span>
        </div>
        {children}
      </section>
    </main>
  );
}
