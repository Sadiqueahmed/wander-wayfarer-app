/**
 * Tribes & Cultures (P3.6): one page per community, written for visitors who
 * want to be good guests. Five pilot pages; more are added the same way.
 *
 * Rules for editing:
 * - Every fact needs a source in `sources`. Prefer official pages (state
 *   tourism, Incredible India, UNESCO), then community-run or academic work,
 *   then reputable news. Name the source in the text when a figure is only
 *   one source's estimate.
 * - We describe; we don't speak for anyone. No ranking of communities, no
 *   "exotic" framing, no maps of where one community's land ends.
 * - Phrases only when a source gives them. Leave `phrases` out otherwise.
 * - When you re-check a page, update its `checkedOn`.
 */
import type { GuideSource, MustSee } from "@/data/stateGuides";

export const COMMUNITIES_CHECKED_ON = "2026-11-08";

export interface CommunityFestival {
  name: string;
  when: string;
  note: string;
}

export interface Phrase {
  english: string;
  local: string;
}

export interface Community {
  slug: string;
  name: string;
  /** What the community calls itself, when it differs from `name`. */
  selfName?: string;
  /** State names exactly as in STATE_GUIDES / destinations.state. */
  states: string[];
  homeland: string;
  tagline: string;
  intro: string;
  /** Short headed sections: land and life, belief, history. */
  about: { heading: string; paragraphs: string[] }[];
  festivals: CommunityFestival[];
  /** northeast_events.community values whose upcoming editions belong on this page. */
  eventCommunities: string[];
  /** Notes for visitors that are specific to this community. */
  guestNotes: string[];
  /** `lang` is the BCP 47 code for the phrases (e.g. "kha" for Khasi). */
  phrases?: { lang: string; items: Phrase[]; source: GuideSource };
  places: MustSee[];
  sources: GuideSource[];
  checkedOn: string;
}

const INCREDIBLE_INDIA = (path: string, label: string): GuideSource => ({
  label: `${label} (Incredible India, Ministry of Tourism)`,
  url: `https://www.incredibleindia.gov.in/en/${path}`,
});

export const COMMUNITIES: Community[] = [
  {
    slug: "apatani",
    name: "Apatani",
    states: ["Arunachal Pradesh"],
    homeland: "Ziro Valley, Lower Subansiri district",
    tagline: "Rice and fish in the same fields, on a plateau they have farmed for centuries.",
    intro:
      "The Apatani live on the Ziro plateau in central Arunachal Pradesh, at about 1,500 metres. Their valley of terraced paddies, fed by natural water channels, is on UNESCO's Tentative List as the Apatani Cultural Landscape.",
    about: [
      {
        heading: "Land and life",
        paragraphs: [
          "Apatani farmers grow rice and fish together: fish are raised in the same terraced paddies as the rice, watered by natural channels. Incredible India calls the Apatani one of the most environmentally conscious tribes of the Northeast.",
          "India put the Apatani Cultural Landscape on UNESCO's Tentative List in April 2014. As of December 2024 it had not been inscribed as a World Heritage Site.",
          "About 26,000 Apatani live in the valley, according to the local NGO Ngunu Ziro, quoted by the People's Archive of Rural India. Many homes in villages such as Hong are traditional structures raised on wooden stilts.",
        ],
      },
      {
        heading: "Tattoos and nose plugs",
        paragraphs: [
          "Some older Apatani women have facial tattoos and wear nose plugs called yaping hurlo. An Apatani elder told PARI the custom began as protection during raids by rival tribes. It has not been practised since about 1970.",
          "These women are not a sight to collect. If you would like a photograph, ask first and accept a no.",
        ],
      },
    ],
    festivals: [
      { name: "Myoko", when: "March", note: "The big spring festival, when guests are welcomed with traditional food." },
      { name: "Dree", when: "5 July", note: "An agricultural festival with prayers for a good harvest, celebrated across the valley and the state." },
    ],
    eventCommunities: ["Apatani"],
    guestNotes: [
      "Arunachal Pradesh needs an Inner Line Permit for every Indian visitor. Get it before you set out; the state guide links the official portal.",
      "Guests are often welcomed with rice beer and tapyo, a salt made from the ash of local plants. A small taste is a polite way to accept.",
      "The paddies are working farmland and fish ponds. Walk on the paths and bunds your host shows you, not through the fields.",
      "A homestay with an Apatani family, in villages like Hong, puts your money directly into the valley.",
    ],
    places: [{ name: "Ziro Valley", slug: "ziro-valley", note: "The Apatani plateau of terraced paddies and pine hills." }],
    sources: [
      { label: "Apatani Cultural Landscape, Tentative List (UNESCO World Heritage Centre)", url: "https://whc.unesco.org/en/tentativelists/5893/" },
      INCREDIBLE_INDIA("arunachal-pradesh/ziro", "Ziro"),
      { label: "The Apatani at ground Ziro, Tanmoy Bhaduri (PARI, 13 Feb 2017)", url: "https://ruralindiaonline.org/article/the-apatani-at-ground-ziro" },
      {
        label: "Sans global recognition, Apatani fear loss of traditional culture (EastMojo, 14 Dec 2024)",
        url: "https://eastmojo.com/news/aipp-eastmojo-fellowship-2024/2024/12/14/sans-global-recognition-apatani-fear-loss-of-traditional-culture-livelihood/",
      },
      { label: "Apatani: Study of the Intangible Cultural Heritage (INTACH ICH archive)", url: "https://icharchive.intach.org/Detail/objects/6454" },
      { label: "Arunachal Governor takes part in Dree festival (EastMojo, 6 Jul 2023)", url: "https://eastmojo.com/arunachal-pradesh/2023/07/06/arunchal-governor-parnaik-takes-part-in-dree-festival/" },
    ],
    checkedOn: COMMUNITIES_CHECKED_ON,
  },
  {
    slug: "khasi",
    name: "Khasi",
    states: ["Meghalaya"],
    homeland: "The Khasi Hills, around Shillong and Sohra",
    tagline: "A matrilineal people whose clans still keep the hills' sacred forests.",
    intro:
      "About 1.5 million Khasi people live mainly in the Khasi Hills of Meghalaya. Most visitors to Shillong, Sohra and the root-bridge villages are travelling through Khasi land, and often staying in Khasi homes.",
    about: [
      {
        heading: "A matrilineal society",
        paragraphs: [
          "Khasi society is matrilineal. Land has traditionally passed from mother to youngest daughter.",
        ],
      },
      {
        heading: "Sacred forests",
        paragraphs: [
          "Ka Niam Khasi, the traditional faith, protects certain forests as sacred. The Khasi Hills have more than 50 of them, alongside clan and village forests.",
          "Mawphlang is the oldest and largest. Local belief holds it is protected by a deity, Labasa, and that misfortune follows anyone who takes something out of the forest, even a leaf or a dead flower. Standing stones inside mark places of ritual.",
        ],
      },
    ],
    festivals: [
      {
        name: "Shad Suk Mynsiem",
        when: "April",
        note: "\"The dance of joyful souls\", a thanksgiving dance at Weiking Ground in Shillong, held by Seng Khasi since 1911.",
      },
    ],
    eventCommunities: ["Khasi"],
    guestNotes: [
      "In a sacred forest, take nothing out: not a leaf, a flower or a stone. Go with a local guide and stay on the path.",
      "Address an older man as Bah and an older woman as Kong. It is the everyday courtesy.",
      "Villages take pride in being clean. Carry your rubbish out with you.",
      "Meghalaya asks stays to register guests and doesn't allow self-drive rental cars; see the state guide before you go.",
    ],
    phrases: {
      lang: "kha",
      items: [
        { english: "Hello", local: "Kumno" },
        { english: "Thank you very much", local: "Khublei shibun" },
        { english: "To an older man, respectfully", local: "Bah" },
        { english: "To an older woman, respectfully", local: "Kong" },
      ],
      source: { label: "Indigenous communities & traditions (Meghalaya Tourism)", url: "https://meghalayatourism.in/explore/about-meghalaya/indigenous-communities-&-traditions/" },
    },
    places: [
      { name: "Mawphlang Sacred Forest", slug: "mawphlang-sacred-forest", note: "The oldest and largest of the Khasi sacred forests." },
      { name: "Kongthong", slug: "kongthong-singing-village", note: "The village where everyone has a sung name." },
      { name: "Mawlynnong", slug: "mawlynnong-village", note: "A Khasi village with its own root bridge." },
      { name: "Double Decker Living Root Bridge", slug: "double-decker-living-root-bridge", note: "Root bridges grown and kept by Khasi villagers." },
    ],
    sources: [
      { label: "Khasi: background (University of Victoria, Dept. of Pacific and Asian Studies)", url: "https://khasi.uvic.ca/background.html" },
      { label: "Indigenous communities & traditions (Meghalaya Tourism)", url: "https://meghalayatourism.in/explore/about-meghalaya/indigenous-communities-&-traditions/" },
      INCREDIBLE_INDIA("meghalaya/shillong/inside-the-sacred-forests-of-mawphlang", "Inside the sacred forests of Mawphlang"),
      { label: "Reverence abounds in this law kyntang, Sabita Kaushal (India Water Portal)", url: "https://www.indiawaterportal.org/environment/ecology/reverence-abounds-lawkyntang" },
      { label: "112th edition of Shad Suk Mynsiem festival ends (EastMojo, 10 Apr 2023)", url: "https://eastmojo.com/meghalaya/2023/04/10/meghalaya-112th-edition-of-shad-suk-mynsiem-festival-ends/" },
    ],
    checkedOn: COMMUNITIES_CHECKED_ON,
  },
  {
    slug: "angami",
    name: "Angami",
    states: ["Nagaland"],
    homeland: "The hills around Kohima",
    tagline: "Terrace farmers of the Kohima hills, and the village that turned hunters into conservationists.",
    intro:
      "The Angami are one of the Naga tribes of Nagaland, living in the hills around Kohima. Khonoma, the best-known Angami village, is an easy ride from the capital.",
    about: [
      {
        heading: "Khonoma",
        paragraphs: [
          "Khonoma, an Angami village near Kohima, farms ancient rice terraces and grows alder trees in its shifting-cultivation fields.",
          "The village resisted British rule for decades until a peace treaty in 1880; a stone inscription at Semomo Fort remembers the fighting.",
          "In 1998 the village council set aside about 20 sq km as the Khonoma Nature Conservation and Tragopan Sanctuary and banned hunting inside it. Khonoma is now known as India's first green village.",
        ],
      },
    ],
    festivals: [
      {
        name: "Sekrenyi (Phousanyi)",
        when: "Around 25 February",
        note:
          "The main Angami festival: purification at the start of the year, feasting, and Thekra Hie, when young people sing traditional songs together through the day. Southern Angami villages traditionally hold it in December. Villagers don't work their fields during the festival.",
      },
    ],
    eventCommunities: ["Angami", "All Naga tribes"],
    guestNotes: [
      "Nagaland needs an Inner Line Permit for Indian visitors from outside the state. Get it online before you arrive.",
      "Sekrenyi's purification rituals belong to the village. Watch from where you're placed, and ask before photographing people or joining in.",
      "Hunting is banned across Khonoma. Don't buy or ask for wild meat.",
    ],
    places: [{ name: "Khonoma", slug: "khonoma", note: "Angami village of terraces and a community-run tragopan sanctuary." }],
    sources: [
      { label: "Sekrenyi Festival (Nagaland Tourism)", url: "https://tourism.nagaland.gov.in/events/sekrenyi-festival/" },
      { label: "Tribes and festivals (Nagaland Tourism)", url: "https://tourism.nagaland.gov.in/tribes/" },
      INCREDIBLE_INDIA("nagaland/kohima/khonoma-village", "Khonoma Village"),
      { label: "Khonoma Village (Kalpavriksh)", url: "https://kalpavriksh.org/khonoma-village/" },
    ],
    checkedOn: COMMUNITIES_CHECKED_ON,
  },
  {
    slug: "mizo",
    name: "Mizo",
    states: ["Mizoram"],
    homeland: "Mizoram, from Aizawl to the southern hills",
    tagline: "A people known for tlawmngaihna: going out of your way for others.",
    intro:
      "The Mizo are the people of Mizoram, world-renowned for their hospitality. It comes from tlawmngaihna, the code of being hospitable, kind, unselfish and helpful to others.",
    about: [
      {
        heading: "Tlawmngaihna",
        paragraphs: [
          "Incredible India calls tlawmngaihna untranslatable: the duty of everyone to be hospitable, kind, unselfish and helpful to others. Mizoram's Chief Minister has called it the force that has historically united the community, and it is the theme of Chapchar Kut, the biggest festival.",
        ],
      },
      {
        heading: "Faith and daily life",
        paragraphs: [
          "Christianity runs through Mizo society. Solomon's Temple in Aizawl is open to visitors.",
          "Handwoven shawls and textiles, bamboo and cane work are the crafts to look for, at Bara Bazaar in Aizawl among other places.",
        ],
      },
    ],
    festivals: [
      {
        name: "Chapchar Kut",
        when: "March",
        note:
          "The biggest Mizo festival, held after the hard work of clearing the jhum fields. Expect the Cheraw bamboo dance.",
      },
      { name: "Thalfavang Kut", when: "After the harvest", note: "Marks the end of the harvest season, with local dishes like bamboo-shoot stew." },
    ],
    eventCommunities: ["Mizo"],
    guestNotes: [
      "Mizoram needs an Inner Line Pass for Indian visitors. It's issued online or at Lengpui Airport, not at road check gates.",
      "Many restaurants seat you on the floor and serve Mizo dishes; it's the best way to try the food.",
      "Hospitality here is generous. Return it: be patient, accept help graciously and keep your plans flexible.",
    ],
    places: [{ name: "Aizawl Peak Skywalk", slug: "aizawl-peak-skywalk", note: "Views over Aizawl's ridges." }],
    sources: [
      INCREDIBLE_INDIA("mizoram/aizawl", "Aizawl"),
      { label: "Chapchar Kut festival celebrated across Mizoram (PTI via The Week, 1 Mar 2024)", url: "https://www.theweek.in/wire-updates/national/2024/03/01/ces23-mz-festival-lalduhoma.html" },
    ],
    checkedOn: COMMUNITIES_CHECKED_ON,
  },
  {
    slug: "lepcha",
    name: "Lepcha",
    selfName: "Róngkup",
    states: ["Sikkim"],
    homeland: "Dzongu reserve in North Sikkim, and across Sikkim and the Darjeeling hills",
    tagline: "Sikkim's first people, keepers of Kanchenjunga.",
    intro:
      "The Lepcha call themselves Róngkup and are the original inhabitants of Sikkim. Kanchenjunga is their guardian deity. Most visitors meet them in Dzongu, a reserve set aside for the Lepcha in North Sikkim.",
    about: [
      {
        heading: "Kanchenjunga and belief",
        paragraphs: [
          "Lepchas believe they were created to protect and worship Kanchenjunga, and Bongthing priests lead its worship. Their older shamanistic faith is called Mun; today most Lepchas are Buddhist and many are Christian.",
          "The Róng script was developed between the 17th and 18th centuries. About 80,000 Lepcha were counted in India and Nepal in the 2011 censuses.",
        ],
      },
      {
        heading: "Dzongu",
        paragraphs: [
          "Dzongu is a reserve for the Lepcha people in North Sikkim, bordering Khangchendzonga National Park. Outsiders, including other Sikkimese, need a permit to enter. There are no hotels; families run homestays.",
          "Lepchas, through the Affected Citizens of Teesta, led the protests against large hydropower dams planned inside Dzongu.",
        ],
      },
    ],
    festivals: [
      {
        name: "Namsoong",
        when: "Late December",
        note:
          "The Lepcha new year, celebrated at Namprikdang in Dzongu since 1976 with music, food and traditional sports. Passes into Dzongu are issued at the checkpoint during the festival.",
      },
    ],
    eventCommunities: ["Lepcha"],
    guestNotes: [
      "Dzongu needs its own permit, from the tourism office in Gangtok or arranged by a tour operator. Lower Dzongu is about 10 km from Mangan.",
      "Kanchenjunga is sacred to the Lepcha. Ask your host where you may walk and what not to touch.",
      "Roads in North Sikkim change often after monsoon damage; check before you ride.",
    ],
    places: [
      { name: "Dzongu", note: "The Lepcha reserve: homestays, villages and the Namprikdang festival ground." },
      { name: "Namprikdang", note: "Festival ground at the Teesta–Rongyoung confluence, with a traditional Lepcha house museum." },
    ],
    sources: [
      { label: "Dam the Lepchas, Shailendra Yashwant (Sanctuary Asia, April 2012)", url: "https://sanctuarynaturefoundation.org/article/dam-the-lepchas" },
      { label: "Namprikdang Namsoong festival back after 2 years (The Sikkim Chronicle, Dec 2022)", url: "https://www.thesikkimchronicle.com/preserving-and-promoting-the-lepcha-culture-namprikdang-namsoong-festival-back-after-2-years" },
      { label: "Dzongu (Wikivoyage)", url: "https://en.wikivoyage.org/wiki/Dzongu" },
      { label: "Lepcha people (Wikipedia)", url: "https://en.wikipedia.org/wiki/Lepcha_people" },
    ],
    checkedOn: COMMUNITIES_CHECKED_ON,
  },
];

/**
 * Travel-as-a-guest notes that hold across the region. Our own advice rather
 * than a sourced fact, so it lives on the hub, not on a community's page.
 */
export const GUEST_BASICS: { title: string; body: string }[] = [
  { title: "Ask before you photograph", body: "People, homes, shrines and ceremonies. In heritage villages, ask your host or an elder; take no for an answer." },
  { title: "Take your shoes off indoors", body: "Do it at the door of a home or a place of worship, even if no one asks." },
  { title: "Leave sacred places as you found them", body: "Sacred forests, lakes, stones and monasteries: take nothing out, stay on the path, walk clockwise around Buddhist stupas and prayer wheels." },
  { title: "Carry your rubbish out", body: "Many villages keep themselves spotless. Bring a bag for your own waste." },
  { title: "Spend locally", body: "Stay in homestays, hire local guides and buy crafts from the people who make them." },
  { title: "Keep out of politics", body: "Some states have complex, painful histories. Listen more than you talk." },
];

const BY_SLUG = new Map(COMMUNITIES.map((c) => [c.slug, c]));

export const communityBySlug = (slug: string | undefined): Community | undefined => (slug ? BY_SLUG.get(slug) : undefined);

export const communityPath = (c: { slug: string }) => `/cultures/${c.slug}`;

export const communitiesInState = (state: string | null | undefined): Community[] =>
  state ? COMMUNITIES.filter((c) => c.states.includes(state)) : [];

/** Communities whose homeland includes this place (by destinations.slug). */
export const communitiesForPlace = (slug: string | null | undefined): Community[] =>
  slug ? COMMUNITIES.filter((c) => c.places.some((p) => p.slug === slug)) : [];

/** The community page for a festival's `community` value, if we have one. */
export const communityForEvent = (eventCommunity: string | null | undefined): Community | undefined =>
  eventCommunity ? COMMUNITIES.find((c) => c.name === eventCommunity) : undefined;
