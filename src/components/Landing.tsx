import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { ArrowRight, Sunrise } from "lucide-react";
import { Logo } from "./Logo";
import { brand, navigation } from "../config/brand";

const features = [
  [
    "study-planner-latte",
    "Your week, in one place",
    "Keep classes and deadlines side by side.",
  ],
  [
    "books-potted-plant",
    "Study on the go",
    "Listen to notes or ask Sun AI on the bus.",
  ],
  [
    "verification-reminder",
    "A gentle nudge",
    "Choose the reminders that suit your day.",
  ],
];

export function Landing() {
  return (
    <main id="main" className="sun-welcome">
      <header>
        <div className="sun-logo">
          <Logo />
          {brand.name}
        </div>
        <Link
          className="sun-login"
          href={navigation.login}
          transitionTypes={["sun-login"]}
        >
          Sign in <ArrowRight size={17} />
        </Link>
      </header>
      <section className="sun-intro" aria-labelledby="welcome-title">
        <div className="sun-copy">
          <p className="sun-kicker">
            <Sunrise size={23} />
            Your college companion
          </p>
          <h1 id="welcome-title">
            A little sunshine
            <br />
            <em>in your everyday.</em>
          </h1>
          <p>
            Plan your classes, study on the way home, and leave a little time
            for yourself.
          </p>
          <Link className="button" href="/signup">
            Get Started <ArrowRight size={21} />
          </Link>
        </div>
        <ViewTransition
          name="sunrise"
          default="none"
          share={{ "sun-login": "auto", default: "none" }}
        >
          <Image
            className="sun-journey"
            src="/assets/sunrise-bus-journey.webp"
            width={1122}
            height={1402}
            priority
            sizes="(min-width: 850px) 46vw, 88vw"
            alt="A student in headphones watches the sunrise from her bus seat."
          />
        </ViewTransition>
      </section>
      <ul className="sun-features">
        {features.map(([art, title, detail]) => (
          <li key={art}>
            <Image
              src={`/assets/${art}.webp`}
              alt=""
              width={110}
              height={110}
            />
            <div>
              <h2>{title}</h2>
              <p>{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
