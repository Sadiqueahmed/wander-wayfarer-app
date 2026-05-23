import { cn } from "@/lib/utils";

interface Props {
  lastSeenAt?: string | null;
  className?: string;
}

const PresenceDot = ({ lastSeenAt, className }: Props) => {
  if (!lastSeenAt) return null;
  const isOnline = Date.now() - new Date(lastSeenAt).getTime() < 5 * 60_000;
  if (!isOnline) return null;
  return (
    <span
      title="Online now"
      className={cn(
        "inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-background",
        className
      )}
    />
  );
};

export default PresenceDot;