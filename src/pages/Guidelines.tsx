/** /guidelines (P10.1): community guidelines for places, reviews, posts and road reports. */
import { Link } from "react-router-dom";
import LegalPage, { type LegalSection } from "@/components/legal/LegalPage";
import { LEGAL_CONTACT_EMAIL } from "@/lib/legal";

const mail = <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>;

const sections: LegalSection[] = [
  {
    id: "real",
    title: "Keep it real",
    body: (
      <ul>
        <li>Only add places and stays you know exist. If you're unsure about a detail, leave it out.</li>
        <li>Say when you were there. A road report from last monsoon is history, not news.</li>
        <li>Don't copy text or photos from other websites or guidebooks.</li>
      </ul>
    ),
  },
  {
    id: "reviews",
    title: "Honest reviews",
    body: (
      <ul>
        <li>Review places you actually stayed at or visited, and describe what happened.</li>
        <li>No paid reviews, swapped reviews, or reviews of your own or a competitor's place.</li>
        <li>
          Criticism is welcome. Insults and personal details about a host or their family are not.
        </li>
        <li>Hosts: reply calmly and publicly; don't pressure guests to change a review.</li>
      </ul>
    ),
  },
  {
    id: "people",
    title: "Respect people and places",
    body: (
      <>
        <p>The Northeast is home to many communities, languages and faiths. Write about them the way you'd want to be written about.</p>
        <ul>
          <li>No hate or mockery aimed at any tribe, community, state, religion, caste, gender or language.</li>
          <li>Ask before photographing people, especially in villages and at rituals, and respect a no.</li>
          <li>Follow local rules on photography at sacred sites and festivals.</li>
          <li>No harassment, threats or stalking, in posts, comments or messages.</li>
        </ul>
      </>
    ),
  },
  {
    id: "safety",
    title: "Safety and privacy",
    body: (
      <ul>
        <li>Don't post someone else's phone number, address or live location without their permission.</li>
        <li>Don't share a ride's join code or someone's watch link outside the people it was meant for.</li>
        <li>Use SOS only in a real emergency. False alarms lead to a ban.</li>
        <li>
          Don't post routes or tips for entering restricted or protected areas without the permits they need, or for
          getting around checkposts.
        </li>
      </ul>
    ),
  },
  {
    id: "legal",
    title: "Nothing illegal",
    body: (
      <ul>
        <li>No wildlife or forest products, drugs, or anything else that is illegal to trade.</li>
        <li>Respect local laws, including dry-state rules on alcohol.</li>
        <li>Leave no trace: don't encourage camping, fires or off-roading where they're banned or cause damage.</li>
      </ul>
    ),
  },
  {
    id: "spam",
    title: "No spam",
    body: (
      <ul>
        <li>No ads, promotions or repeated posts in the community.</li>
        <li>
          Hosts and agencies: put your place on TripWeave through <Link to="/host">For hosts</Link>, which is free,
          not in posts or comments.
        </li>
      </ul>
    ),
  },
  {
    id: "enforcement",
    title: "What happens if someone breaks these",
    body: (
      <>
        <p>
          Depending on how serious it is, we remove the content, warn the person, or suspend or close the account. We
          act faster on anything that puts someone's safety at risk.
        </p>
        <p>
          <strong>To report something,</strong> use Report in its menu (posts, comments, people, clubs, events, reviews,
          places and messages all have one), or email {mail} with a link to it and what's wrong. You can also block
          anyone: they can no longer message you, comment on your posts or see yours.
        </p>
        <p>
          These guidelines sit alongside our <Link to="/terms">terms</Link>.
        </p>
      </>
    ),
  },
];

const Guidelines = () => (
  <LegalPage
    path="/guidelines"
    title="Community guidelines"
    seoTitle="Community guidelines"
    description="How to add places, write reviews and post on TripWeave: keep it real, respect people and places, stay safe."
    intro="TripWeave is built by the people who travel these roads. These are the few rules that keep it useful and kind."
    sections={sections}
  />
);

export default Guidelines;
