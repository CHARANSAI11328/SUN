"use client";
import Image from "next/image";
import { BusFront, CalendarDays, Bell, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Logo } from "./Logo";
import Link from "next/link";
import { brand, navigation } from "../config/brand";
const features = [
  {
    icon: BusFront,
    title: "Make every journey count",
    mobileText: "Make the most of\nyour travel time",
    text: "Learn and revise during your daily travel.",
  },
  {
    icon: CalendarDays,
    title: "Stay effortlessly organized",
    mobileText: "Plan, study and stay on track",
    text: "Keep your classes, study plans and priorities together.",
  },
  {
    icon: Bell,
    title: "A little reminder, right on time",
    mobileText: "Gentle, personalized\nreminders",
    text: "Receive gentle reminders that fit your routine.",
  },
];
export function Landing() {
  const reduced = useReducedMotion();
  const reveal = reduced
    ? {}
    : {
        initial: { opacity: 0.8, y: 8 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.45 },
      };
  return (
    <main id="main" className="landing">
      <Image
        className="botanical"
        src="/assets/botanical.webp"
        width={1254}
        height={1254}
        alt=""
        aria-hidden="true"
      />
      <motion.header className="brand" {...reveal}>
        <Logo />
        <p className="wordmark">{brand.name}</p>
        <p className="tagline desktop-only">{brand.tagline}</p>
        <p className="tagline mobile-only">
          Your Personal
          <br />
          Academic Companion
        </p>
        <svg
          className="mobile-only brand-flourish"
          width="88"
          height="18"
          viewBox="0 0 88 18"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 13C24 16 44 15 62 11"
            stroke="#75608f"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M72 4.5C70.6 3.1 68.3 3.4 67.5 5.1C66.7 6.8 67.8 9.1 72 12C76.2 9.1 77.3 6.8 76.5 5.1C75.7 3.4 73.4 3.1 72 4.5Z"
            stroke="#654b80"
            strokeWidth="1.4"
            fill="#f5e2e7"
          />
        </svg>
      </motion.header>
      <motion.div className="hero" {...reveal}>
        <Image
          src="/assets/sunrise-bus-journey.webp"
          width={1122}
          height={1402}
          alt="A student wearing headphones enjoys a peaceful sunrise from her bus seat."
          priority
          sizes="(min-width: 900px) 48vw, 90vw"
        />
      </motion.div>
      <section className="welcome" aria-labelledby="welcome-title">
        <h1 id="welcome-title">
          Make every day
          <br />a little easier.
        </h1>
        <p>
          Plan your studies, make the most of your journey, and find a little
          time for yourself.
        </p>
      </section>
      <section className="features" aria-label="Planned SunLetter features">
        <p className="eyebrow">A little of what’s ahead</p>
        <ul>
          {features.map(({ icon: Icon, title, mobileText, text }, index) => (
            <motion.li
              key={title}
              {...reveal}
              transition={{
                duration: reduced ? 0 : 0.4,
                delay: reduced ? 0 : index * 0.07,
              }}
            >
              <span className={`feature-icon accent-${index}`}>
                <Icon size={23} strokeWidth={1.6} />
              </span>
              <div className="desktop-only">
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
              <p className="mobile-only mobile-feature-text">{mobileText}</p>
            </motion.li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <Link className="button" href={navigation.login}>
          Get Started <ArrowRight size={21} aria-hidden="true" />
        </Link>
      </div>
    </main>
  );
}
