import { useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send } from "lucide-react";
import { usePostComments, usePostInteractions } from "@/hooks/useCommunityPosts";
import { Skeleton } from "@/components/ui/skeleton";
import { getDefaultAvatar } from "@/utils/defaultAvatar";

interface CommentSectionProps {
  postId: string;
}

const CommentSection = ({ postId }: CommentSectionProps) => {
  const [text, setText] = useState("");
  const { data: comments, isLoading } = usePostComments(postId);
  const { addComment } = usePostInteractions();

  const handleSubmit = () => {
    if (!text.trim()) return;
    addComment.mutate({ postId, content: text }, { onSuccess: () => setText("") });
  };

  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
        </div>
      ) : (
        comments?.map((c: any) => (
          <div key={c.id} className="flex gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={c.profiles?.avatar_url || getDefaultAvatar({ name: c.profiles?.full_name })} />
              <AvatarFallback>{(c.profiles?.full_name || "A").substring(0, 2)}</AvatarFallback>
            </Avatar>
            <div className="bg-muted rounded-lg px-3 py-2 flex-1">
              <p className="text-xs font-medium">{c.profiles?.full_name || "Anonymous"}</p>
              <p className="text-sm">{c.content}</p>
            </div>
          </div>
        ))
      )}

      <div className="flex gap-2">
        <Input
          placeholder="Write a comment..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          className="flex-1"
        />
        <Button size="sm" onClick={handleSubmit} disabled={!text.trim() || addComment.isPending}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default CommentSection;
