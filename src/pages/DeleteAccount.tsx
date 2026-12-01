/**
 * /delete-account (R1.26 b4): the public web link Google Play asks for. It
 * works signed out: it names the app, lists the steps, says what is deleted
 * and what is kept, and gives the email route. Signed in, the same Delete card
 * as Settings → Profile sits right on the page.
 */
import { Link } from "react-router-dom";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import DeleteAccountCard from "@/components/profile/DeleteAccountCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { LEGAL_CONTACT_EMAIL, PRIVACY_REQUEST_DAYS } from "@/lib/legal";

const PATH = "/delete-account";
const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}?subject=${encodeURIComponent("Delete my account")}`}>{LEGAL_CONTACT_EMAIL}</a>;

const YourselfBody = () => {
  const { user, loading } = useAuth();
  return (
    <>
      <ol className="mt-3 list-decimal space-y-2 pl-5">
        <li>Sign in to Ridgeloom, in the Android app or on this website.</li>
        <li>
          Go to <strong>Me → Settings → Profile</strong> and tap <strong>Delete my account</strong>.
        </li>
        <li>
          Type <strong>DELETE</strong> and tap <strong>Delete forever</strong>. It happens straight away.
        </li>
      </ol>
      <div className="mt-6">
        {loading ? null : user ? (
          <DeleteAccountCard userId={user.id} email={user.email} />
        ) : (
          <Button asChild className="!text-primary-foreground !no-underline">
            <Link to={`/auth?redirect=${encodeURIComponent(PATH)}`}>Sign in to delete your account</Link>
          </Button>
        )}
      </div>
    </>
  );
};

const sections: LegalSection[] = [
  { id: "yourself", title: "Delete it yourself", body: <YourselfBody /> },
  {
    id: "deleted",
    title: "What gets deleted",
    body: (
      <ul>
        <li>your account, profile, photos and garage;</li>
        <li>trips, travel windows and diary;</li>
        <li>posts, comments, stories and direct messages;</li>
        <li>permit documents, ride data, SOS history, watch links, phones registered for alerts and notification settings.</li>
      </ul>
    ),
  },
  {
    id: "kept",
    title: "What we keep",
    body: (
      <>
        <ul>
          <li>places, help points and road reports you added stay, without your name, because other riders rely on them;</li>
          <li>stays you host stay listed and can be claimed again;</li>
          <li>hosts keep the enquiries you sent them.</li>
        </ul>
        <p>Nothing else is kept. Our encrypted nightly database backups are kept for 14 days, so a deleted account is gone from them within 14 days too.</p>
      </>
    ),
  },
  {
    id: "email",
    title: "Can't sign in? Ask us by email",
    body: (
      <p>
        Write to {mail} from the email address on your account, with the subject "Delete my account". We confirm it's
        you, then delete it within {PRIVACY_REQUEST_DAYS} days. Full details are in the{" "}
        <Link to="/privacy#delete">Privacy policy</Link>.
      </p>
    ),
  },
];

const DeleteAccount = () => (
  <LegalPage
    path={PATH}
    title="Delete your Ridgeloom account"
    seoTitle="Delete your account | Ridgeloom"
    description="How to delete your Ridgeloom account and data, what is deleted and what is kept."
    intro="You can delete your Ridgeloom account and personal data yourself at any time, in the app or on this website."
    sections={sections}
  />
);

export default DeleteAccount;
