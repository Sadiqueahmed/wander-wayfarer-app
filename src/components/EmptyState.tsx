/**
 * EmptyState — a warm, honest placeholder for sections with no real data yet.
 * Used instead of fake or seeded content (P1.1). P2.2 will move it onto design tokens.
 */
import type { ElementType, ReactNode } from "react";
import { Link } from "react-router-dom";

interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
}

interface EmptyStateProps {
  icon: ElementType;
  title: string;
  description?: ReactNode;
  action?: EmptyStateAction;
  className?: string;
}

const actionClass =
  "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-85";
const actionStyle = { background: "#14120F", color: "#FAF7F2" };

const EmptyState = ({ icon: Icon, title, description, action, className = "" }: EmptyStateProps) => (
  <div
    className={`rounded-xl px-6 py-10 text-center ${className}`}
    style={{ background: "#FFFFFF", border: "1px dashed rgba(20, 18, 15, 0.12)" }}
  >
    <div
      className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full"
      style={{ background: "rgba(217, 119, 6, 0.1)" }}
    >
      <Icon className="h-5 w-5" style={{ color: "#D97706" }} aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold mb-1.5" style={{ color: "#14120F" }}>
      {title}
    </h3>
    {description && (
      <p className="text-sm leading-relaxed max-w-sm mx-auto" style={{ color: "rgba(20, 18, 15, 0.55)" }}>
        {description}
      </p>
    )}
    {action && (
      <div className="mt-5">
        {action.to ? (
          <Link to={action.to} className={actionClass} style={actionStyle}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={actionClass} style={actionStyle}>
            {action.label}
          </button>
        )}
      </div>
    )}
  </div>
);

export default EmptyState;
