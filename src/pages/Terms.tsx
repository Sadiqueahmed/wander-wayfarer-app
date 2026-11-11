/** /terms (P10.1): the rules for using TripWeave, in plain words. */
import { Link } from "react-router-dom";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";

const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "what",
    title: "What TripWeave is",
    body: (
      <>
        <p>
          TripWeave helps people plan road trips in Northeast India: places, routes, permits, road reports, and stays
          and rentals run by local hosts. By using the site you agree to these terms and our{" "}
          <Link to="/privacy">privacy page</Link>.
        </p>
        <p>
          <strong>We are not a travel agent and we don't take bookings.</strong> When you contact a host, any
          booking, price, payment or cancellation is agreed between you and the host directly. We take no commission
          and are not part of that agreement.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    body: (
      <ul>
        <li>You must be 18 or over to create an account.</li>
        <li>Use your real name or a name people know you by, and give us an email address you can receive mail at.</li>
        <li>Keep your sign-in safe. You are responsible for what is done from your account.</li>
        <li>One person per account. Don't create accounts for other people or to get around a ban.</li>
      </ul>
    ),
  },
  {
    id: "information",
    title: "Information on TripWeave",
    body: (
      <>
        <p>
          Roads in the Northeast change quickly. Routes, travel times, road reports, permit rules, weather and anything
          written by AI tools can be wrong or out of date.
        </p>
        <ul>
          <li>Check permits on the official state portals before you travel.</li>
          <li>Check road and weather conditions locally, and ride or drive within your limits.</li>
          <li>Much of the content comes from other travellers. We check what we can, but we can't check everything.</li>
        </ul>
        <p>
          <strong>"Verified"</strong> on a listing means our team reviewed it. <strong>"Verified host"</strong> means
          we checked who runs it. Neither is a promise about the quality or safety of a stay.
        </p>
      </>
    ),
  },
  {
    id: "sos",
    title: "SOS is not an emergency service",
    body: (
      <>
        <p>
          <strong>In an emergency, call 112 first.</strong> TripWeave's SOS alerts the riders in your group ride, then
          other riders nearby who have turned on notifications. It depends on mobile signal and on someone being close
          enough to help, and nobody is obliged to respond.
        </p>
        <p>Only send an SOS in a real emergency. False alarms put other riders at risk and lead to a ban.</p>
      </>
    ),
  },
  {
    id: "live",
    title: "Live ride and Tell home",
    body: (
      <>
        <p>
          Ride together, Tell home, ride alerts (gaps, stops, lost signal) and offline maps help a group and their
          family keep track of each other. <strong>They are aids, not guarantees.</strong> They need signal, battery,
          location permission and the app staying open or allowed to run, and positions can be late or missing in
          valleys and tunnels. No alert, or a quiet watch page, does not mean someone is safe or in trouble.
        </p>
        <ul>
          <li>Ride Mode's next fuel, cash and signal come from riders' reports and OpenStreetMap, and can be out of date.</li>
          <li>Navigation opens in Google Maps. Follow road signs, police and local advice over any app.</li>
          <li>
            Only add people to a ride, and only share a watch link, with their agreement. You can end sharing at any
            time.
          </li>
          <li>Don't use your phone while riding or driving. Stop somewhere safe first.</li>
        </ul>
      </>
    ),
  },
  {
    id: "content",
    title: "What you post",
    body: (
      <>
        <ul>
          <li>You keep ownership of what you post: places, photos, reviews, guides, posts and road reports.</li>
          <li>
            You allow TripWeave to show, store, resize and share it on TripWeave and in link previews, for as long as
            it is on the site. Places you added may stay without your name after you leave (see{" "}
            <Link to="/privacy#retention">Privacy</Link>).
          </li>
          <li>Only post photos you took or have the right to use, and give credit where a licence asks for it.</li>
          <li>
            Follow the <Link to="/guidelines">community guidelines</Link>. We may edit, hide or remove content that
            breaks them or the law.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "hosts",
    title: "If you list a place",
    body: (
      <ul>
        <li>You must run the place, or be allowed by the person who does.</li>
        <li>Keep your listing honest and up to date: what you offer, what it costs, and the numbers to reach you.</li>
        <li>Follow local laws, including any homestay or tourism registration your state needs.</li>
        <li>Don't post or ask for fake reviews, and don't review your own place.</li>
        <li>
          Listing on TripWeave is free. If we add paid extras later, they will be optional and explained before you pay.
        </li>
      </ul>
    ),
  },
  {
    id: "ending",
    title: "Suspending accounts",
    body: (
      <>
        <p>
          We may suspend or close accounts that break these terms or the community guidelines, put others at risk, or
          misuse the site (spam, scraping, attacks). Where it is safe to, we will tell you why.
        </p>
        <p>You can stop using TripWeave at any time and ask us to delete your account at {mail}.</p>
      </>
    ),
  },
  {
    id: "liability",
    title: "Our responsibility",
    body: (
      <>
        <p>
          We work to keep TripWeave accurate and running, but we provide it "as is". As far as the law allows, we are
          not responsible for:
        </p>
        <ul>
          <li>decisions you make on the road based on information from the site;</li>
          <li>anything between you and a host, another traveller or another rider;</li>
          <li>the site being unavailable, or losses that follow indirectly from using it.</li>
        </ul>
        <p>Nothing here takes away rights you have under Indian consumer law.</p>
      </>
    ),
  },
  {
    id: "law",
    title: "Changes, law and complaints",
    body: (
      <>
        <p>
          When these terms change, we update the date at the top and tell signed-in users about important changes
          before they apply.
        </p>
        <p>These terms are governed by the laws of India. Courts in Guwahati, Assam, have jurisdiction.</p>
        <p>
          <strong>Complaints and grievances:</strong> write to {mail}. We acknowledge complaints within 24 hours and aim
          to resolve them within 15 days.
        </p>
      </>
    ),
  },
];

const Terms = () => (
  <LegalPage
    path="/terms"
    title="Terms"
    seoTitle="Terms of use"
    description="The rules for using TripWeave: accounts, information on the site, SOS, what you post, listing a place, and complaints."
    intro="The rules for using TripWeave. Short version: be honest, check conditions before you ride, and deal with hosts directly."
    sections={sections}
  />
);

export default Terms;
