import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LEGAL_CONTACT_EMAIL, PRIVACY_REQUEST_DAYS } from "@/lib/legal";

/**
 * Account deletion from inside the app (Google Play requires an in-app path as
 * well as the web page, /privacy#delete). Until P8.4 adds self-serve deletion,
 * this opens an email to us, with the account id filled in so we can match it.
 */
const DeleteAccountCard = ({ userId, email }: { userId: string; email?: string | null }) => {
  const body = [
    "Please delete my TripWeave account and its data.",
    "",
    `Account email: ${email ?? ""}`,
    `Account id: ${userId}`,
  ].join("\n");
  const href = `mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent("Delete my account")}&body=${encodeURIComponent(body)}`;

  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="text-lg">Delete your account</CardTitle>
        <CardDescription>
          We delete your account, profile, trips, messages, permit documents and ride data within{" "}
          {PRIVACY_REQUEST_DAYS} days. Send the request from the email on this account.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" className="text-destructive hover:text-destructive">
          <a href={href}>
            <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
            Request deletion
          </a>
        </Button>
        <Link to="/privacy#delete" className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground">
          What gets deleted
        </Link>
      </CardContent>
    </Card>
  );
};

export default DeleteAccountCard;
