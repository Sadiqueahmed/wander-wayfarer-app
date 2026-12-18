import { cn } from "@/lib/utils";

/**
 * Marks a photo of the area (the road or valley), shown while a cafe has no
 * photo of its own yet, so riders never take it for the cafe itself.
 */
const AreaPhotoChip = ({ className }: { className?: string }) => (
  <span
    className={cn(
      "pointer-events-none inline-flex items-center rounded-full bg-black/55 px-2 py-0.5 text-[0.75rem] font-semibold text-white backdrop-blur-sm",
      className,
    )}
    title="A photo of the area, not of the cafe"
  >
    Area photo
  </span>
);

export default AreaPhotoChip;
