/**
 * ConfettiBurst — Lightweight CSS-only confetti animation.
 * Renders coloured particles that burst outward and fade.
 */
import { useEffect, useState } from "react";

const PARTICLE_COUNT = 28;
const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(45, 93%, 58%)",   // gold
  "hsl(280, 70%, 60%)",  // purple
  "hsl(160, 70%, 50%)",  // teal
  "hsl(15, 85%, 60%)",   // coral
];

const randomBetween = (min: number, max: number) =>
  Math.random() * (max - min) + min;

interface Particle {
  id: number;
  color: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
  delay: number;
  shape: "circle" | "rect" | "triangle";
}

const generateParticles = (): Particle[] =>
  Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
    id: i,
    color: COLORS[i % COLORS.length],
    x: randomBetween(-120, 120),
    y: randomBetween(-140, -30),
    size: randomBetween(4, 8),
    rotation: randomBetween(0, 360),
    delay: randomBetween(0, 0.3),
    shape: (["circle", "rect", "triangle"] as const)[i % 3],
  }));

interface ConfettiBurstProps {
  trigger: boolean;
  className?: string;
}

const ConfettiBurst = ({ trigger, className = "" }: ConfettiBurstProps) => {
  const [particles, setParticles] = useState<Particle[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (trigger) {
      setParticles(generateParticles());
      setVisible(true);

      // Haptic feedback on supported devices
      if (navigator.vibrate) {
        navigator.vibrate([50, 30, 80]);
      }

      const timer = setTimeout(() => setVisible(false), 1400);
      return () => clearTimeout(timer);
    }
  }, [trigger]);

  if (!visible) return null;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden z-50 ${className}`}
      aria-hidden="true"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute left-1/2 top-1/2"
          style={{
            width: p.size,
            height: p.shape === "circle" ? p.size : p.size * 1.4,
            backgroundColor: p.shape !== "triangle" ? p.color : "transparent",
            borderRadius: p.shape === "circle" ? "50%" : p.shape === "rect" ? "1px" : "0",
            borderLeft: p.shape === "triangle" ? `${p.size / 2}px solid transparent` : undefined,
            borderRight: p.shape === "triangle" ? `${p.size / 2}px solid transparent` : undefined,
            borderBottom: p.shape === "triangle" ? `${p.size}px solid ${p.color}` : undefined,
            animation: `confetti-burst 1.2s cubic-bezier(0.25, 0.46, 0.45, 0.94) ${p.delay}s forwards`,
            transform: `translate(-50%, -50%) translate(0, 0) rotate(0deg)`,
            ["--confetti-x" as string]: `${p.x}px`,
            ["--confetti-y" as string]: `${p.y}px`,
            ["--confetti-r" as string]: `${p.rotation}deg`,
          }}
        />
      ))}

      <style>{`
        @keyframes confetti-burst {
          0% {
            opacity: 1;
            transform: translate(-50%, -50%) translate(0, 0) rotate(0deg) scale(1);
          }
          70% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -50%)
              translate(var(--confetti-x), var(--confetti-y))
              rotate(var(--confetti-r))
              scale(0.5);
          }
        }
      `}</style>
    </div>
  );
};

export default ConfettiBurst;
