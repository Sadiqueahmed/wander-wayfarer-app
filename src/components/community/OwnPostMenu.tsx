/**
 * The "…" menu on your own post (R1.18): Edit its words and place, or Delete
 * it. Other people's posts get the Report / Block menu instead.
 */
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useOwnPost } from "@/hooks/useCommunityPosts";
import { cn } from "@/lib/utils";

export interface OwnPost {
  id: string;
  content: string;
  location: string | null;
  images?: { image_url: string }[];
}

interface OwnPostMenuProps {
  post: OwnPost;
  /** After a save, with the new words and place (e.g. to patch a local list). */
  onEdited?: (next: { content: string; location: string | null; updated_at: string }) => void;
  /** After the post is gone (e.g. leave the single-post page). */
  onDeleted?: () => void;
  /** Road updates keep their place in road_place; only the note is editable. */
  showPlace?: boolean;
  className?: string;
}

const OwnPostMenu = ({ post, onEdited, onDeleted, showPlace = true, className }: OwnPostMenuProps) => {
  const { editPost, deletePost } = useOwnPost();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [content, setContent] = useState(post.content);
  const [place, setPlace] = useState(post.location ?? "");

  // Start each edit from what's posted now.
  useEffect(() => {
    if (editing) {
      setContent(post.content);
      setPlace(post.location ?? "");
    }
  }, [editing, post.content, post.location]);

  const hasMedia = (post.images?.length ?? 0) > 0;
  const changed = content.trim() !== post.content.trim() || place.trim() !== (post.location ?? "").trim();
  const canSave = changed && (!!content.trim() || hasMedia) && !editPost.isPending;

  const save = () =>
    editPost.mutate(
      { postId: post.id, content: content.trim(), location: place.trim() || null },
      {
        onSuccess: (row) => {
          setEditing(false);
          toast.success("Post updated.");
          onEdited?.({ content: row.content, location: row.location, updated_at: row.updated_at });
        },
        onError: () => toast.error("Couldn't save your changes. Check your connection and try again."),
      },
    );

  const remove = () =>
    deletePost.mutate(
      { postId: post.id, imageUrls: (post.images ?? []).map((i) => i.image_url) },
      {
        onSuccess: () => {
          toast.success("Post deleted.");
          onDeleted?.();
        },
        onError: () => toast.error("Couldn't delete the post. Check your connection and try again."),
      },
    );

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-10 w-10 shrink-0 p-0 text-muted-foreground hover:text-foreground desk:h-8 desk:w-8", className)}
            aria-label="Edit or delete your post"
            disabled={deletePost.isPending}
          >
            {deletePost.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreHorizontal className="h-4 w-4" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[10rem]">
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <Pencil className="mr-2 h-4 w-4" /> Edit post
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setConfirmDelete(true)} className="text-destructive focus:text-destructive">
            <Trash2 className="mr-2 h-4 w-4" /> Delete post
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={editing} onOpenChange={(o) => !editPost.isPending && setEditing(o)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit your post</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`edit-post-${post.id}`}>What you wrote</Label>
              <Textarea
                id={`edit-post-${post.id}`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={6}
                className="resize-y"
              />
            </div>
            {showPlace && (
              <div className="space-y-1.5">
                <Label htmlFor={`edit-place-${post.id}`}>Place</Label>
                <Input id={`edit-place-${post.id}`} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Optional" />
              </div>
            )}
            {hasMedia && <p className="text-sm text-muted-foreground">Photos stay as they are.</p>}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditing(false)} disabled={editPost.isPending}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!canSave}>
              {editPost.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>
              Its photos, reactions and comments go with it. This can't be undone.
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

export default OwnPostMenu;
