/**
 * First launch of the Android app while signed out (P11.7): three swipe cards,
 * then Sign in or Continue as guest. Shown once; NativeAppShell sends people here.
 */
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Route, Siren, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import SEO from "@/components/SEO";
import { markWelcomeSeen } from "@/lib/welcome";
import { cn } from "@/lib/utils";

const CARDS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Route,
    title: "Plan the road",
    body: "Real routes across the Northeast, with the permits you'll need, fuel and cash stops, and festivals on the way.",
  },
  {
    icon: Users,
    title: "Ride together",
    body: "See your group on one map. Get told when someone falls behind or stops, and where to regroup.",
  },
  {
    icon: Siren,
    title: "SOS goes to your group first",
    body: "One press sends your location to the people riding with you, then to riders nearby. Always free.",
  },
];

const Welcome = () => {
  const navigate = useNavigate();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = index === CARDS.length - 1;

  const onScroll = () => {
    const el = track.current;
    if (el) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const goTo = (i: number) => {
    const el = track.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const finish = (to: string) => {
    markWelcomeSeen();
    navigate(to, { replace: true });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <SEO title="Welcome — Ridgeloom" description="Ridgeloom: plan the road, ride together, SOS to your group first." noindex />

      <div className="relative h-[38dvh] shrink-0 overflow-hidden">
        <img src="/images/biker_himalayas.webp" width={1376} height={768} alt="" className="h-full w-full object-cover" decoding="async" />
        <div className="absolute inset-0 bg-gradient-to-b from-espresso/10 via-transparent to-background" />
        <button
          type="button"
          onClick={() => finish("/")}
          className="absolute right-3 top-3 min-h-11 rounded-full bg-background/80 px-4 text-sm font-medium text-foreground backdrop-blur"
        >
          Skip
        </button>
      </div>

      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory overflow-x-auto"
        aria-roledescription="carousel"
      >
        {CARDS.map(({ icon: Icon, title, body }, i) => (
          <section
            key={title}
            className="flex w-full shrink-0 snap-center flex-col px-6 pt-2"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${CARDS.length}`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <h1 className="mt-4 font-display text-3xl leading-tight text-foreground">{title}</h1>
            <p className="mt-3 max-w-md text-base text-muted-foreground">{body}</p>
          </section>
        ))}
      </div>

      <div className="space-y-4 px-6 pb-8 pt-4">
        <div className="flex justify-center gap-2" role="tablist" aria-label="Pages">
          {CARDS.map((c, i) => (
            <button
              key={c.title}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Page ${i + 1}`}
              onClick={() => goTo(i)}
              className="flex h-10 min-w-10 items-center justify-center desk:h-6 desk:min-w-0"
            >
              <span className={cn("h-2 rounded-full transition-all", i === index ? "w-6 bg-primary" : "w-2 bg-border")} />
            </button>
          ))}
        </div>

        {last ? (
          <>
            <Button className="h-12 w-full rounded-xl text-base" onClick={() => finish("/auth?redirect=%2F")}>
              Sign in or create an account
            </Button>
            <Button variant="ghost" className="h-12 w-full rounded-xl text-base" onClick={() => finish("/")}>
              Continue as guest
            </Button>
          </>
        ) : (
          <Button className="h-12 w-full rounded-xl text-base" onClick={() => goTo(index + 1)}>
            Next
          </Button>
        )}
      </div>
    </div>
  );
};

export default Welcome;
