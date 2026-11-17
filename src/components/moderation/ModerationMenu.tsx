/**
 * The "…" menu on anything people post (P6.5): Report, and Block / Unblock
 * the person behind it. Hidden on your own things. Signed out → sign in.
 */
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Ban, Flag, MoreHorizontal, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { useBlockUser, useIsBlocked } from "@/hooks/useModeration";
import { TARGET_LABELS, blockErrorMessage, type ReportTarget } from "@/lib/moderation";
import { cn } from "@/lib/utils";
import ReportDialog from "./ReportDialog";

export interface ModerationMenuProps {
  targetType: ReportTarget;
  targetId: string;
  /** Who posted it. Without one there's nothing to block (e.g. a curated place). */
  ownerId?: string | null;
  ownerName?: string | null;
  /** Offer Block in the menu (default: yes when there's an owner). */
  allowBlock?: boolean;
  /** After blocking from here, e.g. to leave a page that no longer applies. */
  onBlocked?: () => void;
  className?: string;
  /** Accessible name for the trigger. */
  label?: string;
  /** True while the menu or one of its dialogs is open, e.g. to pause a moment's timer. */
  onActiveChange?: (active: boolean) => void;
}

export function BlockConfirm({
  open,
  onOpenChange,
  name,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Block {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            You won't see each other's posts, comments or stories. They can't message you, follow you or send a friend
            request, and you'll stop being friends. They aren't told. You can unblock from Settings → Blocked.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            Block
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const ModerationMenu = ({
  targetType,
  targetId,
  ownerId,
  ownerName,
  allowBlock = true,
  onBlocked,
  className,
  label,
  onActiveChange,
}: ModerationMenuProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [reporting, setReporting] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const active = menuOpen || reporting || confirmBlock;
  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);
  const blocked = useIsBlocked(ownerId);
  const block = useBlockUser();

  const isMine = !!user && !!ownerId && ownerId === user.id;
  if (isMine) return null;

  const name = ownerName?.trim() || "this person";
  const canBlock = allowBlock && !!ownerId;
  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(location.pathname + location.search)}`);

  const setBlock = (on: boolean) =>
    block.mutate(
      { userId: ownerId!, block: on },
      {
        onSuccess: () => {
          toast.success(on ? `${name} is blocked.` : `${name} is unblocked.`);
          if (on) onBlocked?.();
        },
        onError: (err) => toast.error(blockErrorMessage(err)),
      },
    );

  return (
    <>
      <DropdownMenu modal={false} open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-10 w-10 shrink-0 p-0 desk:h-8 desk:w-8 text-muted-foreground hover:text-foreground", className)}
            aria-label={label ?? `More options for this ${TARGET_LABELS[targetType]}`}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[12rem]">
          <DropdownMenuItem onSelect={() => (user ? setReporting(true) : signIn())}>
            <Flag className="mr-2 h-4 w-4" /> Report {TARGET_LABELS[targetType]}
          </DropdownMenuItem>
          {canBlock && (
            blocked ? (
              <DropdownMenuItem onSelect={() => setBlock(false)} disabled={block.isPending}>
                <ShieldCheck className="mr-2 h-4 w-4" /> Unblock {name}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onSelect={() => (user ? setConfirmBlock(true) : signIn())}
                disabled={block.isPending}
                className="text-destructive focus:text-destructive"
              >
                <Ban className="mr-2 h-4 w-4" /> Block {name}
              </DropdownMenuItem>
            )
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {user && (
        <ReportDialog
          open={reporting}
          onOpenChange={setReporting}
          targetType={targetType}
          targetId={targetId}
          ownerId={canBlock && !blocked ? ownerId : null}
          ownerName={ownerName}
          onDone={({ blocked: didBlock }) => didBlock && onBlocked?.()}
        />
      )}
      {canBlock && (
        <BlockConfirm open={confirmBlock} onOpenChange={setConfirmBlock} name={name} onConfirm={() => setBlock(true)} />
      )}
    </>
  );
};

export default ModerationMenu;
