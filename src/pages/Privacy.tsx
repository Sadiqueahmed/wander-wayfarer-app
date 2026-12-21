/**
 * /privacy (P10.1): what Ridgeloom collects, why, who else sees it and the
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
          Ridgeloom is a road-travel guide to Northeast India, run from Guwahati, Assam. We decide what personal data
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
        <p>We only collect what a feature needs. Most of Ridgeloom works without an account.</p>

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
            The WhatsApp chat or phone call itself happens outside Ridgeloom. We don't see it.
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
            <strong>Ride Mode</strong> follows your location while it is open, to show the fuel, cash and signal ahead.
            On its own, this stays on your phone and is not sent to us.
          </li>
          <li>
            <strong>Ride together:</strong> while you are on a group ride, we keep your <em>latest</em> position (one
            point, replaced each time, never a trail) so the other riders in that group can see where you are. With
            it goes your phone's battery level and whether it's charging, when your phone can tell us, so a flat
            battery isn't mistaken for trouble. Only members of that ride see it. When the ride ends we delete every position and check-in; a ride with no
            updates for 24 hours is ended and deleted the same way.
          </li>
          <li>
            <strong>Tell home:</strong> you can make a private watch link for family (up to 5, and you can turn any of
            them off at any time). Anyone with the link sees, only while you are on a live ride: your first name, the
            ride's route, your latest position and how old it is, your phone's battery at that moment, and your
            check-ins. Never your group or anything
            else. Share a watch link only with people you trust.
          </li>
          <li>
            <strong>With the screen off (Android app):</strong> during a group ride or Tell home, the app keeps sharing
            your position while the screen is off or another app, such as Google Maps, is in front. Android shows an
            ongoing "sharing your location" notification the whole time, with a button to stop. It stops when you end
            the ride, tap Stop, or close Ride Mode. The app does not ask for "allow all the time" location.
          </li>
          <li>
            <strong>Rider alerts:</strong> if you are signed in and turn on notifications, we store a rough last known
            location (on the website, refreshed every 15 minutes while Ridgeloom is open; in the Android app, rounded
            to about 1 km and refreshed when the app opens) with your notification settings. This lets us alert you
            when a rider within 50 km sends an SOS. Nobody else sees this stored location; a rider who sends an SOS
            only learns how many people were alerted. To stop it, turn off notifications or location for Ridgeloom in
            your browser or phone settings.
          </li>
          <li>
            <strong>When you send an SOS,</strong> its location and message go first to the riders in your group ride,
            if you are on one, then to riders within 50 km. They are visible to signed-in Ridgeloom users while the SOS
            is active, so riders nearby can reach you.
          </li>
          <li>
            <strong>Fuel, cash and signal reports</strong> are public but don't show who made them. Signal reports are
            rounded to about 100 m.
          </li>
        </ul>
        <h3>Community features</h3>
        <ul>
          <li>
            Clubs and events show their members and who is going. Posts in a private club are only seen by its
            members.
          </li>
          <li>
            <strong>Explorer Match</strong> is opt-in. If you post a travel window (states, dates, how you travel and a
            note), only people with an overlapping window of their own can see it, with your name, photo, home town
            and shared interests. Without a window you are invisible, and you see nobody.
          </li>
          <li>We keep your notifications (likes, replies, requests, ride alerts) so you can read them in the app.</li>
          <li>
            <strong>Reporting and blocking:</strong> when you report something we keep your report and a short copy of
            what you reported, so it can be reviewed even if it is later edited or deleted. The person you reported is
            not told who reported them. When you block someone, only you can see that you blocked them.
          </li>
        </ul>
        <h3>The Android app</h3>
        <ul>
          <li>
            To send you ride and SOS alerts, the app registers your phone with Google's Firebase Cloud Messaging and
            we store the token it gives (up to 5 phones per account). Signing out removes it.
          </li>
          <li>
            The camera is used only when you choose to take a photo. Photos are uploaded only when you post them.
          </li>
          <li>Trips and maps you save for offline stay on your phone until you delete them.</li>
        </ul>
        <h3>Newsletter</h3>
        <p>The newsletter sign-up is closed for now. If you signed up earlier, we keep your email address only to send it, and you can ask us to remove it at any time.</p>

        <h3>Technical data</h3>
        <p>
          Like any website, our hosting and database providers keep short-term logs (IP address, browser, the page
          requested) to run and protect the service. We don't use advertising trackers.
        </p>
        <p>
          <strong>Crash reports.</strong> When something breaks, the website, the app and our servers send an error
          report to Sentry: what went wrong, the page (with share links, ids and anything after a "?" removed), your
          browser or phone model, and the app version. It doesn't include your name, email, IP address, location or
          what you typed.
        </p>
        <p>
          <strong>Visit counts.</strong> We count page visits and a few actions (such as saving a trip, saving it offline,
          sharing one, contacting a host, posting, starting a group ride, inviting a rider, arriving safe or signing
          up) with Umami, to learn which parts of
          Ridgeloom people use. It sets no cookies, doesn't store your IP address, and can't tell who you are or follow
          you to other sites. Page addresses are cleaned the same way as crash reports. If your browser sends "Do Not
          Track", nothing is counted.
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
          <strong>We don't sell personal data, and we don't show ads.</strong> We use these services to run Ridgeloom.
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
            <strong>Google Firebase:</strong> delivers alerts to the Android app. It gets your phone's push token and
            the alert's text.
          </li>
          <li>
            <strong>Cloudflare:</strong> hosts the map file behind the group-ride map and offline maps. It sees your IP
            address and which map areas are downloaded, not who you are.
          </li>
          <li>
            <strong>OpenStreetMap (Overpass):</strong> fuel stations, ATMs, hospitals and repair shops near your route.
            It gets map coordinates, not who you are.
          </li>
          <li>
            <strong>UI Avatars:</strong> draws a letter avatar from your name when you have no profile photo.
          </li>
          <li>
            <strong>Google Maps:</strong> when you tap Navigate, the route opens in Google Maps under Google's own
            policy.
          </li>
          <li>
            <strong>Sentry:</strong> receives crash reports (see "Technical data" above).
          </li>
          <li>
            <strong>Umami:</strong> counts visits without cookies (see "Technical data" above).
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
        <p>We keep your data while your account exists, except:</p>
        <ul>
          <li>live ride positions and check-ins, deleted when the ride ends (or after 24 hours without updates);</li>
          <li>Tell home watch links, until you turn them off;</li>
          <li>the Android app's push token, until you sign out on that phone;</li>
          <li>reports, kept as a moderation record after they are resolved.</li>
        </ul>
        <p>
          You can delete your account yourself in Settings, or ask us at {mail}. We delete your account, profile,
          trips, messages, permit documents and notification settings (straight away from Settings, within{" "}
          {PRIVACY_REQUEST_DAYS} days by email). Places you added that other travellers rely on may stay on Ridgeloom
          without your name.
        </p>
        <p>We keep enquiry records as long as the listing exists, so hosts keep their history.</p>
      </>
    ),
  },
  {
    id: "delete",
    title: "Delete your account",
    body: (
      <>
        <p>
          In the app or on the website, go to <Link to="/me?tab=profile">Settings → Profile</Link>, tap{" "}
          <strong>Delete my account</strong> and type DELETE. It happens straight away: your account and profile, trips
          and travel windows, posts, comments, stories, messages, permit documents, ride data, watch links, phones
          registered for alerts and notification settings are deleted, along with your photos and files.
        </p>
        <p>
          Public contributions that other travellers rely on (places, help points, road reports) stay without your
          name. Stays you host stay listed and can be claimed again, and hosts keep the enquiries you sent them. Our
          encrypted nightly database backups are kept for 14 days, so a deleted account is gone from them within 14
          days too.
        </p>
        <p>
          The same steps, without signing in first, are on <Link to="/delete-account">Delete your account</Link>.
        </p>
        <p>
          You can also email {mail} from the address on your account with the subject "Delete my account". We confirm
          it's you, then delete it within {PRIVACY_REQUEST_DAYS} days.
        </p>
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
          <li>
            ask what personal data we hold about you, and who we shared it with (you can download a copy yourself from{" "}
            <Link to="/me?tab=profile">Settings → Profile</Link>);
          </li>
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
    body: <p>Ridgeloom accounts are for people aged 18 and over. We don't knowingly collect data from children.</p>,
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <>
        <p>
          <strong>We don't use advertising or tracking cookies.</strong> Ridgeloom stores a few things in your
          browser so the site works:
        </p>
        <ul>
          <li>keeping you signed in;</li>
          <li>light or dark theme;</li>
          <li>your recent place searches and the trip you are planning;</li>
          <li>trips and maps you saved for offline use;</li>
          <li>road reports you made with no signal, until they can be sent;</li>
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
    description="What Ridgeloom collects, why, who else sees it, and your rights under India's DPDP Act."
    intro="What we collect, why we need it, who else sees it, and how to get it changed or deleted. In plain words."
    sections={sections}
  />
);

export default Privacy;
