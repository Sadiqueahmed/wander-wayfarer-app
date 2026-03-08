import { useEffect, useState } from "react";
import { Globe, MapPin, Compass } from "lucide-react";

interface SplashLoaderProps {
  onComplete: () => void;
}

const SplashLoader = ({ onComplete }: SplashLoaderProps) => {
  const [phase, setPhase] = useState<"loading" | "exit">("loading");

  useEffect(() => {
    const exitTimer = setTimeout(() => setPhase("exit"), 2200);
    const doneTimer = setTimeout(() => onComplete(), 2800);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden transition-all duration-600 ${
        phase === "exit" ? "splash-exit" : ""
      }`}
      style={{
        background:
          "linear-gradient(145deg, hsl(150 45% 22%) 0%, hsl(205 72% 38%) 50%, hsl(220 13% 12%) 100%)",
      }}
    >
      {/* Animated route SVG background */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1200 800"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Main route path */}
        <path
          d="M-50 650 Q200 600 300 450 Q400 300 500 350 Q650 420 750 300 Q850 180 950 250 Q1050 320 1150 200 Q1250 80 1300 150"
          stroke="hsl(0 0% 100% / 0.12)"
          strokeWidth="3"
          strokeDasharray="12 8"
          className="splash-route-draw"
          fill="none"
        />
        {/* Secondary route */}
        <path
          d="M-30 750 Q150 700 280 580 Q420 450 550 500 Q700 560 800 420 Q900 280 1050 350 Q1200 420 1280 300"
          stroke="hsl(0 0% 100% / 0.06)"
          strokeWidth="2"
          strokeDasharray="8 6"
          className="splash-route-draw-slow"
          fill="none"
        />

        {/* Map pin markers along the route */}
        <circle cx="300" cy="450" r="4" fill="hsl(22 94% 50% / 0.6)" className="splash-dot splash-dot-1" />
        <circle cx="500" cy="350" r="5" fill="hsl(22 94% 50% / 0.8)" className="splash-dot splash-dot-2" />
        <circle cx="750" cy="300" r="4" fill="hsl(22 94% 50% / 0.6)" className="splash-dot splash-dot-3" />
        <circle cx="950" cy="250" r="5" fill="hsl(142 76% 36% / 0.8)" className="splash-dot splash-dot-4" />
      </svg>

      {/* Floating travel elements */}
      <div className="absolute top-[15%] left-[10%] splash-float-1 opacity-20">
        <MapPin size={28} className="text-white" />
      </div>
      <div className="absolute top-[25%] right-[12%] splash-float-2 opacity-15">
        <Compass size={32} className="text-white" />
      </div>
      <div className="absolute bottom-[20%] left-[15%] splash-float-3 opacity-15">
        <Globe size={24} className="text-white" />
      </div>
      <div className="absolute bottom-[30%] right-[10%] splash-float-1 opacity-20">
        <MapPin size={20} className="text-white" />
      </div>

      {/* Center content */}
      <div className="relative flex flex-col items-center gap-6 z-10">
        {/* Compass ring + Globe icon */}
        <div className="relative">
          {/* Outer compass ring */}
          <div className="absolute -inset-6 rounded-full border-2 border-dashed border-white/20 splash-compass-spin" />
          {/* Inner compass ring */}
          <div className="absolute -inset-3 rounded-full border border-white/10 splash-compass-spin-reverse" />

          {/* Glowing backdrop */}
          <div className="absolute -inset-4 rounded-full bg-white/10 blur-xl splash-pulse" />

          {/* Globe icon */}
          <div className="relative w-20 h-20 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
            <Globe size={40} className="text-white drop-shadow-lg" strokeWidth={1.5} />
          </div>

          {/* Cardinal points */}
          <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white/40 splash-compass-spin-reverse">N</div>
          <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-[10px] font-bold text-white/30">S</div>
          <div className="absolute top-1/2 -right-8 -translate-y-1/2 text-[10px] font-bold text-white/30">E</div>
          <div className="absolute top-1/2 -left-8 -translate-y-1/2 text-[10px] font-bold text-white/30">W</div>
        </div>

        {/* Brand text */}
        <div className="flex flex-col items-center gap-2">
          <h1 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
            Trip<span className="text-primary">Weave</span>
          </h1>
          <div className="h-px w-16 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
        </div>

        {/* Tagline with typing effect */}
        <p className="text-white/60 text-sm tracking-widest uppercase splash-tagline">
          Planning your journey...
        </p>

        {/* Loading bar */}
        <div className="w-48 h-0.5 bg-white/10 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-primary via-accent to-primary rounded-full splash-loading-bar" />
        </div>
      </div>
    </div>
  );
};

export default SplashLoader;
