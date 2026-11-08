import type { ElementType, ReactNode } from "react";
import { SERIOUS, WARNING } from "./theme";

/* ─── Alert card ─── */

export default function Alert({
  tone,
  icon: Icon,
  title,
  children,
}: {
  tone: "serious" | "warning";
  icon: ElementType;
  title: string;
  children: ReactNode;
}) {
  const color = tone === "serious" ? SERIOUS : WARNING;
  return (
    <div
      className="rounded-xl p-3.5"
      style={{ background: tone === "serious" ? "hsl(var(--danger) / 0.06)" : "hsl(var(--primary) / 0.06)", border: `1px solid ${color}22` }}
    >
      <p className="flex items-center gap-2 text-sm font-semibold" style={{ color }}>
        <Icon className="h-4 w-4 shrink-0" />
        {title}
      </p>
      <div className="mt-1.5 text-xs leading-relaxed space-y-2" style={{ color: "hsl(var(--foreground) / 0.75)" }}>
        {children}
      </div>
    </div>
  );
}
