/**
 * Delete your account (P8.4), from inside the app as Google Play requires and
 * on the website. Type DELETE, and the delete-account function removes your
 * files and your account; the database then deletes your personal data and
 * keeps shared contributions without your name (see /privacy#delete).
 * Email stays as a fallback.
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { forgetPush } from "@/lib/native/push";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";
import { CONFIRM_WORD, canConfirmDelete } from "@/lib/account/deleteAccount";

const DeleteAccountCard = ({ userId, email }: { userId: string; email?: string | null }) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);

  const mailBody = ["Please delete my Ridgeloom account and its data.", "", `Account email: ${email ?? ""}`, `Account id: ${userId}`].join("\n");
  const mailto = `mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent("Delete my account")}&body=${encodeURIComponent(mailBody)}`;

  const onOpenChange = (next: boolean) => {
    if (busy) return;
    setOpen(next);
    setTyped("");
  };

  const remove = async () => {
    if (!canConfirmDelete(typed)) return;
    setBusy(true);
    const { error } = await supabase.functions.invoke("delete-account", { body: { confirm: CONFIRM_WORD } });
    if (error) {
      setBusy(false);
      toast.error("Couldn't delete your account", { description: "Nothing was deleted. Try again, or email us." });
      return;
    }
    await forgetPush().catch(() => undefined);
    await supabase.auth.signOut().catch(() => undefined);
    setBusy(false);
    setOpen(false);
    toast.success("Your account is deleted", { description: "Thanks for riding with Ridgeloom." });
    navigate("/", { replace: true });
  };

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-lg">Delete your account</CardTitle>
        <CardDescription>Deletes your account and personal data straight away. This can't be undone.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setOpen(true)}>
          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
          Delete my account
        </Button>
        <Link to="/privacy#delete" className="-my-2.5 inline-flex min-h-10 items-center text-sm text-muted-foreground underline desk:my-0 desk:min-h-0 underline-offset-2 hover:text-foreground">
          What gets deleted
        </Link>
      </CardContent>

      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-left text-sm text-muted-foreground">
                <p className="font-medium text-foreground">Deleted now:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>your profile, photos and garage;</li>
                  <li>trips, travel windows and diary;</li>
                  <li>posts, comments, stories and messages;</li>
                  <li>permit documents, rides, SOS history, watch links and alerts on your phones.</li>
                </ul>
                <p className="font-medium text-foreground">Kept, without your name:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>places, help points and road reports you added, because other riders rely on them;</li>
                  <li>stays you host, which stay listed and can be claimed again;</li>
                  <li>enquiries you sent, so hosts keep their records.</li>
                </ul>
                <p>
                  Want a copy first? Use <strong>Download my data</strong> above.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="block text-sm font-medium text-foreground">
            Type {CONFIRM_WORD} to confirm
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoCapitalize="characters"
              autoComplete="off"
              className="mt-2"
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Trouble? <a href={mailto} className="underline">Email us</a> from the address on your account instead.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Keep my account</AlertDialogCancel>
            <Button variant="destructive" disabled={!canConfirmDelete(typed) || busy} onClick={remove}>
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
              Delete forever
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};

export default DeleteAccountCard;
