import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Mail, MessageSquare } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { feedbackHref } from "@/lib/feedback";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";

/** What the app does, in the three parts of the promise. Each link is a real page. */
const PARTS = [
  {
    title: "Where to go",
    body: "Places riders actually stop at, festivals worth riding to, homestays you can call, and the permits each state asks for.",
    links: [
      { to: "/explore", label: "Places" },
      { to: "/festivals", label: "Festivals" },
      { to: "/stays", label: "Stays" },
      { to: "/permits", label: "Permits" },
    ],
  },
  {
    title: "Who to ride with",
    body: "Find riders and clubs, join a convoy to a festival, and share your live location with the group while you ride together.",
    links: [{ to: "/community", label: "Community" }],
  },
  {
    title: "Getting home safe",
    body: "Road reports from riders who passed recently, SOS that reaches riders nearby, and a trip pack that works when the signal doesn't.",
    links: [{ to: "/road", label: "Road & SOS" }],
  },
];

const SOURCES = [
  {
    title: "Stays and festivals",
    body: "Checked by hand: a call to the host, or the state's official list. Festival dates come from the organisers or the state calendar.",
  },
  {
    title: "Places riders add",
    body: "They show up straight away, marked \"Community-added, unverified\", so you know who said it. We check them as they come in.",
  },
  {
    title: "Photos",
    body: "Ours, from riders who shared them, or free-licence photos with the photographer credited.",
  },
];

const About = () => {
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO
        title="About Ridgeloom"
        description="The riding companion for Northeast India: where to go, who to ride with, and getting home safe. Built in Guwahati by a rider."
      />
      <Header />

      {/* Hero: the founder's own photo and the promise. */}
      {/* Starts below the header: the header is see-through at the top and its dark links can't sit on a photo. */}
      <section aria-labelledby="about-title" className="relative isolate mt-16 overflow-hidden bg-espresso lg:mt-[4.5rem]">
        <img
          src="/images/about/hero.webp"
          alt="A rider on a Royal Enfield beside prayer flags and green hills"
          width={1280}
          height={720}
          {...{ fetchpriority: "high" }}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-espresso via-espresso/60 to-espresso/20" aria-hidden="true" />
        <div className="mx-auto flex min-h-[360px] w-full max-w-5xl flex-col justify-end px-4 pb-10 pt-16 sm:min-h-[460px] sm:px-6 sm:pb-14">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/80">About Ridgeloom</p>
          <h1 id="about-title" className="max-w-3xl font-display text-4xl leading-[1.02] text-white sm:text-6xl">
            The riding companion for Northeast India
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Where to go, who to ride with, and getting home safe.
          </p>
        </div>
      </section>

      {/* Founder story */}
      <section aria-labelledby="founder-title" className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:items-center md:gap-12">
          <img
            src="/images/about/founder.webp"
            alt="Sadique Ahmed on his Royal Enfield, looking out over clouds and hills"
            width={960}
            height={720}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full min-w-0 rounded-2xl object-cover"
          />
          <div className="min-w-0">
            <h2 id="founder-title" className="font-display text-3xl leading-tight sm:text-4xl">
              The story behind Ridgeloom
            </h2>
            <div className="mt-5 space-y-4 text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              <p>
                I’m Sadique, based in Guwahati. Since 2020, I’ve explored the Northeast on two wheels and four—starting
                on a scooter, moving to a motorcycle, and later driving across the region. Every journey reinforced the
                same reality: Northeast India offers some of the finest roads in the country, yet remains the most
                difficult region to plan a trip for.
              </p>
              <p>
                Permit requirements vary by state. Mobile connectivity drops for hours at a stretch. Online listings for
                homestays are frequently outdated or unreachable. And when you run into trouble on a remote mountain
                road, knowing which riders are nearby matters.
              </p>
              <p>
                I built Ridgeloom to be the companion I wished I had before every trip—a single platform bringing
                together reliable routes, state-wise permits, verified stays, local festivals, and a community of riders
                on the road.
              </p>
              <p>
                We are still in our early stages. If you spot inaccurate information or a missing detail, please reach
                out—I personally review every message.
              </p>
            </div>
            <p className="mt-6 text-sm">
              <span className="font-semibold text-foreground">Sadique Ahmed</span>
              <span className="text-muted-foreground"> · Guwahati</span>
            </p>
          </div>
        </div>
      </section>

      {/* What it does */}
      <section aria-labelledby="does-title" className="border-y border-border bg-card">
        <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <h2 id="does-title" className="font-display text-3xl leading-tight sm:text-4xl">
            What Ridgeloom does
          </h2>
          <div className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            {PARTS.map((part) => (
              <div key={part.title} className="min-w-0 border-t-2 border-primary pt-4">
                <h3 className="text-lg font-semibold">{part.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{part.body}</p>
                <ul className="mt-2 flex flex-wrap gap-x-4">
                  {part.links.map((l) => (
                    <li key={l.to}>
                      <Link
                        to={l.to}
                        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {l.label}
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Where the information comes from */}
      <section aria-labelledby="sources-title" className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
        <h2 id="sources-title" className="font-display text-3xl leading-tight sm:text-4xl">
          Where our information comes from
        </h2>
        <dl className="mt-8 grid gap-6 md:grid-cols-3 md:gap-10">
          {SOURCES.map((s) => (
            <div key={s.title} className="min-w-0">
              <dt className="font-semibold">{s.title}</dt>
              <dd className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{s.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Closed beta + next step */}
      <section aria-labelledby="beta-title" className="mx-auto w-full max-w-5xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="rounded-2xl border border-border bg-card p-6 sm:p-10">
          <h2 id="beta-title" className="font-display text-2xl leading-tight sm:text-3xl">
            We're in closed beta
          </h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            A small group of riders is using Ridgeloom first. If a road, stay, permit or date is wrong, or something
            breaks, tell us. It comes straight to me.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button asChild className="h-11 gap-2">
              <Link to={feedbackHref(pathname)}>
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                Tell us what's wrong
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11 min-w-0 gap-2">
              <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{LEGAL_CONTACT_EMAIL}</span>
              </a>
            </Button>
          </div>
          <div className="mt-8 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground sm:mr-auto">Ready to ride?</p>
            <Button asChild variant="secondary" className="h-11 gap-2">
              <Link to="/plan">
                Plan a ride
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="h-11">
              <Link to="/community">Meet riders</Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default About;
