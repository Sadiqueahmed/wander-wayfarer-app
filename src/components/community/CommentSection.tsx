import { useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, CornerDownRight, MoreHorizontal, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/useAuth";
import { usePostComments, usePostInteractions } from "@/hooks/useCommunityPosts";
import { Skeleton } from "@/components/ui/skeleton";
import { getDefaultAvatar } from "@/utils/defaultAvatar";
import ModerationMenu from "@/components/moderation/ModerationMenu";
import { toast } from "sonner";

/** RLS refuses a comment where you can't see the post or a block is in the way. */
const commentError = (err: unknown) =>
  (err as { code?: string })?.code === "42501"
    ? "You can't comment here."
    : err instanceof Error && /authenticated/i.test(err.message)
      ? "Sign in to comment."
      : "Couldn't post your comment. Please try again.";

interface CommentSectionProps {
  postId: string;
}

interface ThreadedComment {
  id: string;
  user_id: string;
  content: string;
  parent_id: string | null;
  profiles: { full_name?: string | null; avatar_url?: string | null } | null;
  replies: ThreadedComment[];
}

function buildTree(flat: any[]): ThreadedComment[] {
  const map = new Map<string, ThreadedComment>();
  const roots: ThreadedComment[] = [];
  for (const c of flat) map.set(c.id, { ...c, replies: [] });
  for (const c of map.values()) {
    if (c.parent_id && map.has(c.parent_id)) map.get(c.parent_id)!.replies.push(c);
    else roots.push(c);
  }
  return roots;
}

/** "···" on your own comment: Delete, after a confirm. */
const OwnCommentMenu = ({ commentId, hasReplies }: { commentId: string; hasReplies: boolean }) => {
  const [confirm, setConfirm] = useState(false);
  const { deleteComment } = usePostInteractions();
  const remove = () =>
    deleteComment.mutate(commentId, {
      onSuccess: () => toast.success("Comment deleted."),
      onError: () => toast.error("Couldn't delete the comment. Please try again."),
    });
  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-10 w-10 shrink-0 p-0 text-muted-foreground hover:text-foreground desk:h-7 desk:w-7"
            aria-label="More options for your comment"
            disabled={deleteComment.isPending}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[10rem]">
          <DropdownMenuItem onSelect={() => setConfirm(true)} className="text-destructive focus:text-destructive">
            <Trash2 className="mr-2 h-4 w-4" /> Delete comment
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your comment?</AlertDialogTitle>
            <AlertDialogDescription>
              {hasReplies ? "The replies to it are deleted too. " : ""}This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const CommentNode = ({
  node, postId, depth, onReply, replyingTo, setReplyingTo,
}: {
  node: ThreadedComment;
  postId: string;
  depth: number;
  onReply: (parentId: string, content: string) => void;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
}) => {
  const [reply, setReply] = useState("");
  const { user } = useAuth();
  const maxDepth = 3;
  return (
    <div className={depth > 0 ? "ml-6 mt-2 border-l pl-3" : ""}>
      <div className="flex gap-2">
        <Avatar className="h-8 w-8">
          <AvatarImage src={node.profiles?.avatar_url || getDefaultAvatar({ name: node.profiles?.full_name })} />
          <AvatarFallback>{(node.profiles?.full_name || "A").substring(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1 bg-muted rounded-lg px-3 py-2">
              <p className="text-xs font-medium">{node.profiles?.full_name || "Anonymous"}</p>
              <p className="text-sm break-words">{node.content}</p>
            </div>
            {user?.id === node.user_id ? (
              <OwnCommentMenu commentId={node.id} hasReplies={node.replies.length > 0} />
            ) : (
              <ModerationMenu
                targetType="comment"
                targetId={node.id}
                ownerId={node.user_id}
                ownerName={node.profiles?.full_name}
                className="desk:h-7 desk:w-7"
              />
            )}
          </div>
          {depth < maxDepth && (
            <button
              className="-my-1.5 inline-flex min-h-10 items-center gap-1 pr-3 text-xs text-muted-foreground hover:text-foreground desk:my-0 desk:mt-1 desk:min-h-0 sm:text-[11px]"
              onClick={() => setReplyingTo(replyingTo === node.id ? null : node.id)}
            >
              <CornerDownRight className="h-3 w-3" /> Reply
            </button>
          )}
          {replyingTo === node.id && (
            <div className="flex gap-2 mt-2">
              <Input
                placeholder={`Reply to ${node.profiles?.full_name || "comment"}...`}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && reply.trim()) {
                    onReply(node.id, reply);
                    setReply("");
                  }
                }}
                className="h-10 flex-1 text-base desk:h-8 desk:text-sm"
              />
              <Button
                size="sm"
                disabled={!reply.trim()}
                onClick={() => { onReply(node.id, reply); setReply(""); }}
              >
                <Send className="h-3 w-3" />
              </Button>
            </div>
          )}
        </div>
      </div>
      {node.replies.map((r) => (
        <CommentNode
          key={r.id} node={r} postId={postId} depth={depth + 1}
          onReply={onReply} replyingTo={replyingTo} setReplyingTo={setReplyingTo}
        />
      ))}
    </div>
  );
};

const CommentSection = ({ postId }: CommentSectionProps) => {
  const [text, setText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const { data: comments, isLoading, hasEarlier, loadingEarlier, loadEarlier } = usePostComments(postId);
  const { addComment } = usePostInteractions();

  const tree = useMemo(() => buildTree(comments || []), [comments]);

  const handleSubmit = () => {
    if (!text.trim()) return;
    addComment.mutate(
      { postId, content: text },
      { onSuccess: () => setText(""), onError: (err) => toast.error(commentError(err)) },
    );
  };

  const handleReply = (parentId: string, content: string) => {
    if (!content.trim()) return;
    addComment.mutate(
      { postId, content, parentId },
      { onSuccess: () => setReplyingTo(null), onError: (err) => toast.error(commentError(err)) },
    );
  };

  return (
    <div className="mt-4 space-y-3 border-t pt-4">
      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
        </div>
      ) : (
        <>
        {hasEarlier && (
          <Button variant="ghost" size="sm" className="min-h-11 text-muted-foreground" disabled={loadingEarlier} onClick={loadEarlier}>
            {loadingEarlier ? "Loading…" : "Show earlier comments"}
          </Button>
        )}
        {tree.map((node) => (
          <CommentNode
            key={node.id} node={node} postId={postId} depth={0}
            onReply={handleReply} replyingTo={replyingTo} setReplyingTo={setReplyingTo}
          />
        ))}
        </>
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
