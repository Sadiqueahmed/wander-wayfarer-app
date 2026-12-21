/** The stay's facts in plain words (Stays S3), for StayFactsGrid. */
import { Bike, Flame, IndianRupee, ShowerHead, Signal, SignalMedium, SignalZero } from "lucide-react";
import { formatPriceRange } from "@/lib/format";
import { stopOf } from "@/lib/listings/askHost";
import type { Stay } from "@/types/stay";

export type Tone = "yes" | "no" | "ask";
export interface Fact {
  icon: React.ElementType;
  title: string;
  sub: string;
  tone: Tone;
}

/** Each fact in plain words; an unreported one is a question for the host, never a "no". */
export function stayFacts(s: Stay): Fact[] {
  const yesNo = (v: boolean | null, icon: React.ElementType, name: string, yes: string, no: string): Fact =>
    v === true
      ? { icon, title: name, sub: yes, tone: "yes" }
      : v === false
        ? { icon, title: `No ${name.toLowerCase()}`, sub: no, tone: "no" }
        : { icon, title: `${name}?`, sub: "Not reported · ask the host", tone: "ask" };

  const facts = [
    yesNo(s.has_bike_parking, Bike, "Bike parking", "Riders checked it", "Ask where to leave the bike"),
    yesNo(s.has_hot_water, ShowerHead, "Hot water", "Riders checked it", "Carry a warm layer"),
  ];
  const net = s.network_reliability;
  facts.push(
    net === "good"
      ? { icon: Signal, title: "Good signal", sub: "Riders checked it", tone: "yes" }
      : net === "patchy"
        ? { icon: SignalMedium, title: "Weak signal", sub: "Calls may drop", tone: "no" }
        : net === "none"
          ? { icon: SignalZero, title: "No signal", sub: "Tell family before you go", tone: "no" }
          : { icon: Signal, title: "Signal?", sub: "Not reported · ask the host", tone: "ask" },
  );
  const price = formatPriceRange(s.price_min, s.price_max);
  facts.push(
    price
      ? { icon: IndianRupee, title: price.replace(/^₹\s?/, ""), sub: "A night · pay the host", tone: "yes" }
      : { icon: IndianRupee, title: "Ask the host", sub: "Price not listed yet", tone: "ask" },
  );
  if (s.has_fireplace) facts.push({ icon: Flame, title: "Fireplace", sub: "Riders checked it", tone: "yes" });
  return facts;
}

/** "km 268 · 1,900 m" when the stay is on the road. */
export function roadLine(stay: Pick<Stay, "village">): string | null {
  const at = stopOf(stay);
  // No-break spaces: "km 330" and "1,500 m" never split across lines.
  return at ? `km\u00a0${at.stop.km} · ${at.stop.altM.toLocaleString("en-IN")}\u00a0m` : null;
}

