import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Flag, LogOut, Pencil, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
import { Sheet } from "@/components/design";
import GroupAvatar from "@/components/messages/GroupAvatar";
import PickFriendsSheet from "@/components/messages/PickFriendsSheet";
import type { Conversation } from "@/hooks/useDirectMessages";
import {
  useAddGroupMembers,
  useChatMembers,
  useLeaveGroup,
  useRemoveGroupMember,
  useRenameGroup,
  type ChatMember,
} from "@/hooks/useGroupChats";
import { GROUP_TITLE_MAX, groupErrorMessage, membersLine, ridersGoingLine, validGroupTitle } from "@/lib/messages";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversation: Conversation;
  me: string;
  /** After you leave: close the chat. */
  onLeft: () => void;
}

type Confirm = { kind: "leave" } | { kind: "remove"; member: ChatMember } | null;

/**
 * A group's details: name, members, and what admins and members can do.
 * A convoy's chat (R3.2) only lists the riders going: its name and members
 * follow the convoy, so you join or leave it with your RSVP there.
 */
const GroupInfoSheet = ({ open, onOpenChange, conversation, me, onLeft }: Props) => {
  const id = conversation.id;
  const members = useChatMembers(id, open);
  const rename = useRenameGroup();
  const add = useAddGroupMembers();
  const remove = useRemoveGroupMember();
  const leave = useLeaveGroup();

  const convoy = conversation.kind === "convoy";
  const isAdmin = conversation.my_role === "admin" && !convoy;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(conversation.title ?? "");
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  useEffect(() => {
    if (!open) setEditing(false);
    setTitle(conversation.title ?? "");
  }, [open, conversation.title]);

  const list = members.data ?? [];
  const count = members.data ? list.length : conversation.member_count;
  const admins = list.filter((m) => m.role === "admin").length;

  const saveTitle = () =>
    rename.mutate(
      { conversationId: id, title },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => toast.error(groupErrorMessage(e)),
      },
    );

  const addPeople = (picked: string[]) =>
    add.mutate(
      { conversationId: id, members: picked },
      {
        onSuccess: (n) => {
          setAdding(false);
          toast.success(n === 1 ? "Added to the group." : `${n} people added.`);
        },
        onError: (e) => toast.error(groupErrorMessage(e)),
      },
    );

  const runConfirm = () => {
    if (!confirm) return;
    if (confirm.kind === "leave") {
      leave.mutate(
        { conversationId: id },
        {
          onSuccess: () => {
            setConfirm(null);
            onOpenChange(false);
            toast.success(`You left ${conversation.title ?? "the group"}.`);
            onLeft();
          },
          onError: (e) => toast.error(groupErrorMessage(e)),
        },
      );
    } else {
      const name = confirm.member.full_name || "Rider";
      remove.mutate(
        { conversationId: id, userId: confirm.member.user_id },
        {
          onSuccess: () => {
            setConfirm(null);
            toast.success(`${name} was removed.`);
          },
          onError: (e) => toast.error(groupErrorMessage(e)),
        },
      );
    }
  };

  const lastAdminLeaving = isAdmin && admins === 1 && list.length > 1;

  return (
    <>
      <Sheet
        open={open && !adding}
        onOpenChange={onOpenChange}
        title={convoy ? "Convoy info" : "Group info"}
        footer={
          convoy ? (
            <div className="space-y-2">
              {conversation.event_id && (
                <Button asChild variant="outline" className="h-11 w-full">
                  <Link to={`/convoys/${conversation.event_id}`} onClick={() => onOpenChange(false)}>
                    <Flag className="mr-2 h-4 w-4" aria-hidden="true" /> Open the convoy
                  </Link>
                </Button>
              )}
              <p className="text-center text-xs text-muted-foreground">
                Everyone going is in this chat. To leave it, change your RSVP on the convoy page.
              </p>
            </div>
          ) : (
            <Button variant="outline" className="h-11 w-full text-destructive hover:text-destructive" onClick={() => setConfirm({ kind: "leave" })}>
              <LogOut className="mr-2 h-4 w-4" /> Leave group
            </Button>
          )
        }
      >
        <div className="flex flex-col items-center text-center">
          <GroupAvatar className="h-16 w-16" convoy={convoy} />
          {editing ? (
            <form
              className="mt-3 flex w-full items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (validGroupTitle(title)) saveTitle();
              }}
            >
              <label className="min-w-0 flex-1">
                <span className="sr-only">Group name</span>
                <input
                  autoFocus
                  value={title}
                  maxLength={GROUP_TITLE_MAX}
                  onChange={(e) => setTitle(e.target.value.slice(0, GROUP_TITLE_MAX))}
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring desk:text-sm"
                />
              </label>
              <Button type="submit" className="h-11" disabled={!validGroupTitle(title) || rename.isPending}>
                {rename.isPending ? "Saving…" : "Save"}
              </Button>
            </form>
          ) : (
            <div className="mt-3 flex max-w-full items-center gap-1">
              <h3 className="min-w-0 break-words font-display text-xl text-foreground">{conversation.title}</h3>
              {isAdmin && (
                <Button variant="ghost" size="icon" className="h-11 w-11 flex-shrink-0 rounded-full" aria-label="Rename group" onClick={() => setEditing(true)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
          <p className="text-sm text-muted-foreground">{(convoy ? ridersGoingLine : membersLine)(count)}</p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <h4 className="text-sm font-medium text-foreground">{convoy ? "Riders going" : "Members"}</h4>
          {isAdmin && (
            <Button variant="ghost" size="sm" className="min-h-11 rounded-full" onClick={() => setAdding(true)}>
              <UserPlus className="mr-1.5 h-4 w-4" /> Add people
            </Button>
          )}
        </div>

        {members.isLoading ? (
          <div className="space-y-1" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="h-10 w-10 rounded-full" />
                <Skeleton className="h-3.5 w-1/2" />
              </div>
            ))}
          </div>
        ) : members.isError ? (
          <p className="py-4 text-sm text-muted-foreground">Couldn't load the members. Check your signal and try again.</p>
        ) : (
          <ul aria-label={convoy ? "Riders going" : "Members"} className="-mx-2">
            {list.map((m) => {
              const name = m.full_name || "Rider";
              const you = m.user_id === me;
              return (
                <li key={m.user_id} className="flex min-h-14 items-center gap-1 rounded-xl px-2">
                  <Link
                    to={you ? "/me" : `/user/${m.user_id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 transition-colors hover:bg-muted/60"
                  >
                    <Avatar className="h-10 w-10 flex-shrink-0">
                      <AvatarImage src={m.avatar_url || undefined} alt="" />
                      <AvatarFallback className="bg-muted text-sm font-semibold text-foreground">{name[0]?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="flex min-w-0 flex-1 items-center gap-1 font-medium text-foreground">
                      <span className="truncate">{you ? "You" : name}</span>
                      {m.is_verified && !you && <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-safe" aria-label="Verified" />}
                    </span>
                    {m.role === "admin" && (
                      <span className="flex-shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        {convoy ? "Organiser" : "Admin"}
                      </span>
                    )}
                  </Link>
                  {isAdmin && !you && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 flex-shrink-0 rounded-full text-muted-foreground"
                      aria-label={`Remove ${name}`}
                      onClick={() => setConfirm({ kind: "remove", member: m })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Sheet>

      <PickFriendsSheet
        open={open && adding}
        onOpenChange={(o) => setAdding(o)}
        me={me}
        mode="add"
        excludeIds={list.map((m) => m.user_id)}
        currentCount={count}
        pending={add.isPending}
        onConfirm={(picked) => addPeople(picked)}
      />

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "remove" ? `Remove ${confirm.member.full_name || "this rider"}?` : `Leave ${conversation.title ?? "this group"}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "remove"
                ? "They won't see new messages or the chat history any more."
                : lastAdminLeaving
                  ? "You won't see this chat any more. The member who has been in it longest becomes admin."
                  : "You won't see this chat any more. A group admin can add you back."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={leave.isPending || remove.isPending}
              onClick={(e) => {
                e.preventDefault();
                runConfirm();
              }}
            >
              {confirm?.kind === "remove" ? "Remove" : "Leave"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default GroupInfoSheet;
