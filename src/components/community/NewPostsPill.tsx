import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  count: number;
  onClick: () => void;
}

const NewPostsPill = ({ count, onClick }: Props) => {
  if (count <= 0) return null;
  return (
    <div className="sticky top-16 z-20 flex justify-center pointer-events-none">
      <Button
        size="sm"
        onClick={onClick}
        className="pointer-events-auto rounded-full shadow-lg gradient-hero text-primary-foreground gap-1.5 animate-in fade-in slide-in-from-top-2"
      >
        <ArrowUp className="h-3.5 w-3.5" />
        {count === 1 ? "1 new post" : `${count} new posts`}
      </Button>
    </div>
  );
};

export default NewPostsPill;