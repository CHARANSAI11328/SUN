"use client";
import Image from "next/image";
import { BusFront, CalendarDays, Bell, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Logo } from "./Logo";
import { Button } from "./Button";
import { brand, navigation } from "../config/brand";
const features = [
  {
    icon: BusFront,
    title: "Make every journey count",
    text: "Learn and revise during your daily travel.",
  },
  {
    icon: CalendarDays,
    title: "Stay effortlessly organized",
    text: "Keep your classes, study plans and priorities together.",
  },
  {
    icon: Bell,
    title: "A little reminder, right on time",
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
        <p className="tagline">{brand.tagline}</p>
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
          {features.map(({ icon: Icon, title, text }, index) => (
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
              <div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </motion.li>
          ))}
        </ul>
      </section>
      <div className="actions">
        <Button
          aria-disabled={!navigation.authenticationAvailable}
          aria-describedby="availability"
        >
          Get Started <ArrowRight size={21} aria-hidden="true" />
        </Button>
        <p id="availability">
          Coming soon. Get Started will be available when sign-in launches.
        </p>
      </div>
    </main>
  );
}
