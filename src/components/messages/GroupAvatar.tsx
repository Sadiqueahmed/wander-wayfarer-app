import { Users } from "lucide-react";
import { cn } from "@/lib/utils";

/** A group's picture: the people icon on a soft circle (groups have no photo yet). */
const GroupAvatar = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn("flex flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary", className)}
  >
    <Users className="h-1/2 w-1/2" />
  </span>
);

export default GroupAvatar;
