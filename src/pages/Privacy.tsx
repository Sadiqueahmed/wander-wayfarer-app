/**
 * /privacy (P10.1): what TripWeave collects, why, who else sees it and the
 * rights people have under India's DPDP Act. Every line here must match what
 * the app actually does; update it when a feature starts collecting something new.
 */
import { Link } from "react-router-dom";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL_CONTACT_EMAIL, PRIVACY_REQUEST_DAYS } from "@/lib/legal";

const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "who",
    title: "Who we are",
    body: (
      <>
        <p>
          TripWeave is a road-travel guide to Northeast India, run from Guwahati, Assam. We decide what personal data
          the site collects and why, so under India's Digital Personal Data Protection Act, 2023 we are the "data
          fiduciary" for it.
        </p>
        <p>For anything on this page, including complaints, write to {mail}.</p>
      </>
    ),
  },
  {
    id: "collect",
    title: "What we collect and why",
    body: (
      <>
        <p>We only collect what a feature needs. Most of TripWeave works without an account.</p>

        <h3>Your account</h3>
        <ul>
          <li>
            Your email address and password, or your name, email and photo from Google or Facebook if you sign in with
            them. We never see your Google or Facebook password.
          </li>
          <li>
            Your profile: name, photo and anything you write about yourself. <strong>Profiles are public.</strong>
          </li>
        </ul>

        <h3>What you post</h3>
        <ul>
          <li>
            Places you add, reviews, guides, posts, comments, photos and road reports are public and show your name.
          </li>
          <li>
            Direct messages are stored so we can deliver them. Only the people in the conversation see them in the app.
          </li>
        </ul>

        <h3>Your trips</h3>
        <ul>
          <li>
            Saved trips (route, stops, dates, budget, number of travellers, vehicle) are private to you.
          </li>
          <li>
            If you turn on a share link, anyone with the link sees the title, stops, route and number of days, with
            your name and photo. Never your dates, budget or costs.
          </li>
          <li>Documents you upload to your permit vault are stored privately. Only your account can open them.</li>
        </ul>

        <h3>Contacting a host</h3>
        <ul>
          <li>
            When you are signed in and tap WhatsApp or Call on a listing, we log the listing, the channel and what you
            filled in (dates, guests, a note) with a reference number. That listing's host sees it, so they know who
            got in touch.
          </li>
          <li>
            The WhatsApp chat or phone call itself happens outside TripWeave. We don't see it.
          </li>
        </ul>

        <h3>If you are a host</h3>
        <ul>
          <li>
            Your listing, including its phone and WhatsApp numbers, is public. That is the point of a listing.
          </li>
          <li>
            When you claim a listing or ask for a new number, we keep the number you give and your note so we can call
            and check.
          </li>
          <li>
            For the Verified host badge we look at a government photo ID on a video call.{" "}
            <strong>We don't keep a copy.</strong> We only record which checks were done and when.
          </li>
          <li>We count views of your listing per day. We don't record who viewed it.</li>
        </ul>

        <h3>Your location</h3>
        <p>We use your location only after your browser or phone asks you and you allow it.</p>
        <ul>
          <li>
            "I'm here now" and locating yourself on a map use it in your browser. It is saved only if you save the pin.
          </li>
          <li>
            <strong>Rider alerts:</strong> if you are signed in and turn on notifications, we store your last known
            location with your notification settings and refresh it every 15 minutes while TripWeave is open. This lets
            us alert you when a rider within 50 km sends an SOS. Nobody else sees this stored location; a rider who sends
            an SOS only learns how many people were alerted. To stop it, turn off notifications or location for
            TripWeave in your browser or phone settings.
          </li>
          <li>
            <strong>When you send an SOS,</strong> its location and message are visible to signed-in TripWeave users
            while it is active, so riders nearby can reach you.
          </li>
        </ul>

        <h3>Newsletter</h3>
        <p>If you subscribe, we keep your email address to send it.</p>

        <h3>Technical data</h3>
        <p>
          Like any website, our hosting and database providers keep short-term logs (IP address, browser, the page
          requested) to run and protect the service. We don't use analytics or advertising trackers.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    title: "AI features",
    body: (
      <>
        <p>
          The trip assistant, AI itinerary and budget tools, and translation send what you type to Google's Gemini
          service to write a reply. When you are signed in, the assistant also sends a short list of up to 8 of your
          saved trips (titles, places, dates, budget, travellers, vehicle) so it can answer about your plans.
        </p>
        <p>Please don't type anything sensitive, such as ID numbers, into these tools.</p>
      </>
    ),
  },
  {
    id: "sharing",
    title: "Who else sees your data",
    body: (
      <>
        <p>
          <strong>We don't sell personal data, and we don't show ads.</strong> We use these services to run TripWeave.
          They only get what their job needs:
        </p>
        <ul>
          <li>
            <strong>Supabase:</strong> our database, sign-in and file storage.
          </li>
          <li>
            <strong>Netlify:</strong> hosts the website.
          </li>
          <li>
            <strong>Mapbox:</strong> maps and place search. It sees the searches you type and the map areas you view.
          </li>
          <li>
            <strong>Google:</strong> Gemini for AI features, sign-in if you choose Google, and the site's fonts.
          </li>
          <li>
            <strong>Facebook:</strong> sign-in, only if you choose it.
          </li>
          <li>
            <strong>Open-Meteo:</strong> weather and elevation for points on your route. It gets map coordinates, not
            who you are.
          </li>
        </ul>
        <p>
          Some of these providers store data outside India. We may also share data if Indian law requires it, or to
          protect someone in danger.
        </p>
      </>
    ),
  },
  {
    id: "retention",
    title: "How long we keep it",
    body: (
      <>
        <p>We keep your data while your account exists.</p>
        <p>
          You can ask us to delete your account at {mail}. We delete your account, profile, trips, messages, permit
          documents and notification settings within {PRIVACY_REQUEST_DAYS} days. Places you added that other
          travellers rely on may stay on TripWeave without your name.
        </p>
        <p>We keep enquiry records as long as the listing exists, so hosts keep their history.</p>
      </>
    ),
  },
  {
    id: "rights",
    title: "Your rights",
    body: (
      <>
        <p>Under the DPDP Act you can:</p>
        <ul>
          <li>ask what personal data we hold about you, and who we shared it with;</li>
          <li>ask us to correct or complete it;</li>
          <li>ask us to delete it, or withdraw your consent;</li>
          <li>name someone to act for you if you die or can't act yourself;</li>
          <li>complain to us, and then to the Data Protection Board of India if you aren't satisfied.</li>
        </ul>
        <p>
          Write to {mail} from the email on your account. We reply within {PRIVACY_REQUEST_DAYS} days. You can edit
          most of your data yourself on <Link to="/me">your profile</Link>.
        </p>
      </>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: <p>TripWeave accounts are for people aged 18 and over. We don't knowingly collect data from children.</p>,
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <>
        <p>
          <strong>We don't use advertising or tracking cookies.</strong> TripWeave stores a few things in your
          browser so the site works:
        </p>
        <ul>
          <li>keeping you signed in;</li>
          <li>light or dark theme;</li>
          <li>your recent place searches and the trip you are planning;</li>
          <li>trips you saved for offline use;</li>
          <li>which listings you opened this session, so a listing's views are counted once.</li>
        </ul>
        <p>
          This stays on your device. Clearing your browser's site data removes it (and signs you out). Map tiles and
          fonts load from Mapbox and Google, which may set their own cookies under their own policies.
        </p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Data travels over HTTPS. Database rules limit who can read each record, for example only you can read your
        saved trips and only a listing's host sees its enquiries. No system is perfectly secure; if a breach affects
        your data, we will tell you and the Data Protection Board as the law requires.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to this page",
    body: (
      <p>
        When this page changes, we update the date at the top. If a change affects how we use your data, we will tell
        signed-in users in the app before it takes effect.
      </p>
    ),
  },
];

const Privacy = () => (
  <LegalPage
    path="/privacy"
    title="Privacy"
    seoTitle="Privacy policy"
    description="What TripWeave collects, why, who else sees it, and your rights under India's DPDP Act."
    intro="What we collect, why we need it, who else sees it, and how to get it changed or deleted. In plain words."
    sections={sections}
  />
);

export default Privacy;
