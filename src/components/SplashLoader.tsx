import { useEffect, useState } from "react";
import { Globe } from "lucide-react";

interface SplashLoaderProps {
  onComplete: () => void;
}

const SplashLoader = ({ onComplete }: SplashLoaderProps) => {
  const [phase, setPhase] = useState<"loading" | "exit">("loading");

  useEffect(() => {
    const exitTimer = setTimeout(() => setPhase("exit"), 1800);
    const doneTimer = setTimeout(() => onComplete(), 2300);
    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center backdrop-blur-xl bg-background/80 transition-opacity duration-500 ${
        phase === "exit" ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center gap-4">
        <Globe size={48} className="text-primary animate-spin" style={{ animationDuration: '2s' }} strokeWidth={1.5} />
        <h1 className="text-2xl font-bold tracking-wide text-foreground">
          Trip<span className="text-primary">Weave</span>
        </h1>
      </div>
    </div>
  );
};

export default SplashLoader;
