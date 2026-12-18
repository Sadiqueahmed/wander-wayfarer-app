import { Bike, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A group's picture (groups have no photo yet): the people icon on a soft
 * circle, or a bike for a convoy's chat.
 */
const GroupAvatar = ({ className, convoy = false }: { className?: string; convoy?: boolean }) => {
  const Icon = convoy ? Bike : Users;
  return (
    <span
      aria-hidden="true"
      className={cn("flex flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary", className)}
    >
      <Icon className="h-1/2 w-1/2" />
    </span>
  );
};

export default GroupAvatar;
