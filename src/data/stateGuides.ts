/**
 * State guides (P3.5): permits, best season, road notes and must-sees for the
 * eight states. Hand-written from official sources, checked on CHECKED_ON.
 *
 * Rules for editing:
 * - Every permit fact needs a source in `permits.sources`. Prefer the state's
 *   own permit portal or district site; use news only for things no official
 *   page states (and say so in the text).
 * - Where official pages disagree or don't publish a figure, say that rather
 *   than pick a number.
 * - When you re-check a state, update CHECKED_ON (or the guide's own `checkedOn`).
 */

export const CHECKED_ON = "2026-11-08";

export interface GuideSource {
  label: string;
  url: string;
}

/** One rating per month, January first: best, possible, or hard going. */
export type MonthRating = "best" | "ok" | "rough";

export interface MustSee {
  name: string;
  /** destinations.slug when the place is on Ridgeloom. */
  slug?: string;
  note: string;
}

export interface StateGuide {
  slug: string;
  /** Matches destinations.state and northeast_events.state. */
  state: string;
  tagline: string;
  intro: string;
  checkedOn: string;
  /** Shown above everything when travel is currently disrupted. */
  advisory?: { text: string; source: GuideSource };
  permits: {
    /** ilp: every Indian visitor needs one. areas: only some areas need a permit. none: no permit. */
    indians: "ilp" | "areas" | "none";
    summary: string;
    details: string[];
    foreigners: string;
    apply?: { label: string; url: string };
    sources: GuideSource[];
  };
  season: {
    months: MonthRating[];
    summary: string;
    notes: string[];
  };
  road: {
    gateway: string;
    notes: string[];
    sources?: GuideSource[];
  };
  mustSees: MustSee[];
}

/** Twelve ratings from a 12-letter code: B = best, O = possible, R = hard going. */
const months = (code: string): MonthRating[] => {
  if (!/^[BOR]{12}$/.test(code)) throw new Error(`Bad month code: ${code}`);
  return [...code].map((c) => (c === "B" ? "best" : c === "O" ? "ok" : "rough"));
};

const PAP_REIMPOSED: GuideSource = {
  label: "Protected Area Regime reimposed in Manipur, Nagaland and Mizoram (Scroll, 18 Dec 2024)",
  url: "https://scroll.in/latest/1077017/protected-area-regime-reimposed-in-manipur-nagaland-and-mizoram",
};
export const E_FRRO: GuideSource = { label: "e-FRRO: Protected/Restricted Area Permit (Bureau of Immigration)", url: "https://indianfrro.gov.in/frro/" };

export const STATE_GUIDES: StateGuide[] = [
  {
    slug: "assam",
    state: "Assam",
    tagline: "The gateway: river islands, rhino country and tea.",
    intro:
      "Almost every road trip into the Northeast starts in Guwahati. Assam needs no permit, has the region's best roads and fuel coverage, and is where you stock up before the hills.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "none",
      summary: "No permit needed to enter Assam.",
      details: [
        "National parks sell their own entry and safari tickets. Kaziranga closes to visitors through the monsoon; the park announces the exact closing and reopening dates each year, usually around May and October.",
        "If your route goes on into Arunachal, Nagaland, Mizoram or Manipur, get that state's permit before you leave Guwahati.",
      ],
      foreigners: "No special permit for Assam. Carry your passport and visa; hotels register foreign guests.",
      sources: [
        { label: "Kaziranga closing dates (Outlook Traveller)", url: "https://www.outlooktraveller.com/News/kaziranga-and-orang-national-park-and-tiger-reserve-announce-closing-dates" },
      ],
    },
    season: {
      months: months("BBBBORRRROBB"),
      summary: "November to April. Bihu in mid-April is the best time to see the state celebrate.",
      notes: [
        "June to September is flood season along the Brahmaputra. Parks close, ferries stop and low roads go under water.",
        "Winter mornings bring thick fog on the plains; ride after it lifts.",
      ],
    },
    road: {
      gateway: "Guwahati (air, rail and the main highways in).",
      notes: [
        "NH-715 runs along the edge of Kaziranga. Animals cross, especially in flood season, so keep the speed down and don't stop to feed or photograph them from the road.",
        "Majuli is reached by ferry from Nimati Ghat near Jorhat. Ferries don't run after dark or when the river is high.",
        "Fuel and ATMs are easy to find on the plains. Fill up and draw cash before turning north into Arunachal.",
      ],
    },
    mustSees: [
      { name: "Kaziranga National Park", slug: "kaziranga-national-park", note: "Rhino on the grasslands, open roughly October to May." },
      { name: "Majuli Island", slug: "majuli-island", note: "River island of satras and mask-makers." },
      { name: "Mathanguri", slug: "mathanguri", note: "Manas National Park on the Bhutan border." },
      { name: "Bhairabkunda", slug: "bhairabkunda", note: "Where Bhutan, Arunachal and Assam meet on the river." },
      { name: "Mt Sielkal (Tumjang)", slug: "mt-sielkal-peak", note: "A Borail range trek in Dima Hasao, near Haflong." },
    ],
  },
  {
    slug: "meghalaya",
    state: "Meghalaya",
    tagline: "Living root bridges, clear rivers and the wettest hills on earth.",
    intro:
      "Meghalaya is close to Guwahati and needs no permit, which makes it the easiest first ride into the hills. Two rules changed in 2025: where you stay must register you, and you can't rent a private vehicle to drive yourself.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "none",
      summary: "No permit needed, but where you stay must register you.",
      details: [
        "Since June 2025 every hotel, homestay and landlord must register guests on the state tourism app. Carry photo ID and expect to be asked for it.",
        "Renting a private (white-plate) car or scooter to drive yourself was banned in June 2025. Ride your own vehicle, or rent from an operator registered under the state's vehicle rental policy (approved August 2025).",
      ],
      foreigners: "No special permit for Meghalaya. Carry your passport and visa; your stay registers you.",
      sources: [
        { label: "Mandatory guest registration and self-drive rental ban (All India Radio, 18 Jun 2025)", url: "https://www.newsonair.gov.in/meghalaya-govt-directs-mandatory-visitor-registration-after-murder-incident" },
        { label: "Vehicle rental policy approved (India Today NE, 7 Aug 2025)", url: "https://www.indiatodayne.in/meghalaya/story/meghalaya-cabinet-clears-new-vehicle-rental-policy-amid-safety-concerns-1257579-2025-08-07" },
      ],
    },
    season: {
      months: months("BBBBOOOOOBBB"),
      summary: "October to April for clear skies and dry trails. The monsoon is wet but beautiful.",
      notes: [
        "June to September brings the falls to full power, and also leeches, slippery steps on the root-bridge treks and landslides on hill roads.",
        "Sohra (Cherrapunji) and Mawsynram are among the wettest places on earth. Pack rain gear in any month.",
      ],
    },
    road: {
      gateway: "Guwahati, about 100 km to Shillong on NH-6.",
      notes: [
        "Shillong traffic is slow, especially at weekends. Start early for Sohra or Dawki.",
        "The Dawki road drops steeply to the Bangladesh border; brakes and low gears matter on the way down.",
        "The Nongriat (Double Decker) trek is about 3,000 steps each way. Leave the bike in Tyrna and allow a full day.",
      ],
    },
    mustSees: [
      { name: "Double Decker Living Root Bridge", slug: "double-decker-living-root-bridge", note: "The famous two-level root bridge at Nongriat." },
      { name: "Mawlynnong", slug: "mawlynnong-village", note: "Village with its own root bridge and sky walk." },
      { name: "Nohkalikai Falls", slug: "nohkalikai-falls", note: "One of India's tallest plunge falls, near Sohra." },
      { name: "Wei Sawdong Falls", slug: "wei-sawdong-falls", note: "Three-tier falls with turquoise pools." },
      { name: "Mawphlang Sacred Forest", slug: "mawphlang-sacred-forest", note: "A Khasi sacred grove; walk it with a local guide." },
      { name: "Kongthong", slug: "kongthong-singing-village", note: "The village where everyone has a sung name." },
    ],
  },
  {
    slug: "arunachal-pradesh",
    state: "Arunachal Pradesh",
    tagline: "High passes, monasteries and the longest rides in the Northeast.",
    intro:
      "Arunachal is the big one: Tawang over Sela, Ziro's rice fields, Mechuka and the far east at Anini. Every Indian visitor needs an Inner Line Permit, and distances between fuel stops are long.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "ilp",
      summary: "Every Indian visitor needs an Inner Line Permit (eILP), applied for online.",
      details: [
        "The Tourist eILP costs ₹300 for up to 3 days and ₹500 for 4 to 14 days.",
        "Staying longer than 14 days? Apply for a provisional eILP instead (up to 30 days).",
        "Children under 14 don't need their own eILP but must travel with an adult.",
        "Upload a recent colour photo and an ID scan (Aadhaar, passport, voter ID, driving licence, ration card). The fee isn't refunded once paid.",
        "Carry the permit (printed or on your phone) with photo ID. It's checked at the entry gates and inside some districts.",
      ],
      foreigners:
        "Foreign nationals need a Protected Area Permit (PAP), applied for through e-FRRO. It has usually been issued to groups of two or more travelling with a registered Indian tour operator; check e-FRRO for the current rules.",
      apply: { label: "Apply on the eILP portal", url: "https://eilp.arunachal.gov.in/" },
      sources: [
        { label: "eILP portal, Government of Arunachal Pradesh", url: "https://eilp.arunachal.gov.in/ilpInfo" },
        { label: "Arunachal Tourist e-ILP fees and validity (MyGov)", url: "https://blog.mygov.in/arunachal-tourist-e-ilp-manifesting-athiti-devo-bhava/" },
        E_FRRO,
      ],
    },
    season: {
      months: months("OOBBORRRRBBO"),
      summary: "October–November and March–April. Clear skies, open roads, cold nights.",
      notes: [
        "December to February brings snow to Sela and Tawang. The tunnel helps, but the approaches can still ice over and some high roads close.",
        "June to September is heavy monsoon; landslides cut roads for hours or days, especially in the Siang and Dibang valleys.",
      ],
    },
    road: {
      gateway: "Guwahati or Tezpur, entering at Bhalukpong for Tawang, or from Dibrugarh/Tinsukia for the east.",
      notes: [
        "Sela Tunnel (opened March 2024) keeps the Bomdila–Tawang road open through winter, but it's still a full mountain day. Don't plan Guwahati to Tawang in one go; stop at Dirang or Bomdila.",
        "In the east (Mechuka, Anini, Vijaynagar) fuel pumps are far apart. Fill up at every district headquarters and carry spare fuel if your range is short.",
        "Mobile networks drop out between towns. Download offline maps and tell someone your route.",
        "Avoid riding after dark: no street lights, landslide debris and animals on the road.",
      ],
      sources: [{ label: "Sela Tunnel inaugurated (The Week, 9 Mar 2024)", url: "https://www.theweek.in/wire-updates/national/2024/03/09/cal35-as-ar-sela-tunnel.html" }],
    },
    mustSees: [
      { name: "Tawang Monastery", slug: "tawang-monastery", note: "The largest monastery in India, over Sela Pass." },
      { name: "Ziro Valley", slug: "ziro-valley", note: "Apatani rice fields and pine hills." },
      { name: "Mechuka", slug: "mechuka", note: "A wide valley near the border, a long ride from Aalo." },
      { name: "Dirang", slug: "dirang", note: "The usual night halt on the way to Tawang." },
      { name: "Mayudia Pass", slug: "mayudia-pass", note: "Snow in winter on the road to Anini." },
      { name: "Jung (Nuranang) Falls", slug: "jung-nuranang-falls", note: "A big waterfall just off the Tawang road." },
    ],
  },
  {
    slug: "nagaland",
    state: "Nagaland",
    tagline: "Hill villages, warrior heritage and the Hornbill Festival.",
    intro:
      "Nagaland is compact enough to ride in a week, from Kohima's villages to Longwa on the Myanmar border. Every visitor from outside the state needs an Inner Line Permit, and the permit zone now includes Dimapur, Chumoukedima and Niuland.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "ilp",
      summary: "Every visitor from outside Nagaland needs an Inner Line Permit, applied for online.",
      details: [
        "The domestic tourist ILP costs ₹200 and is valid for 30 days.",
        "Apply on the state ILP portal with your phone number; tourist permits applied for in working hours are often approved the same day.",
        "Since August 2025 the ILP also applies in Chumoukedima and Niuland districts, so you need it from the moment you leave Dimapur's railway station or airport.",
        "Hornbill Festival week (1–10 December) brings a rush of applications. Apply well ahead.",
      ],
      foreigners:
        "Foreign tourists also need a Nagaland ILP (₹500, 30 days). Since December 2024 the Centre has also required a Protected Area Permit (PAP) for foreigners in Nagaland; apply through e-FRRO.",
      apply: { label: "Apply on the Nagaland ILP portal", url: "https://ilp.nagaland.gov.in/" },
      sources: [
        { label: "ILP fees, Government of Nagaland", url: "https://ilp.nagaland.gov.in/fees" },
        { label: "About the ILP and notifications, Government of Nagaland", url: "https://ilp.nagaland.gov.in/about" },
        PAP_REIMPOSED,
        E_FRRO,
      ],
    },
    season: {
      months: months("BBBBORRRRBBB"),
      summary: "October to April. December is festival season but rooms and permits go fast.",
      notes: ["June to September brings landslides on the hill roads, especially on the way to Mon and Phek."],
    },
    road: {
      gateway: "Dimapur (rail and air), then about 75 km up to Kohima.",
      notes: [
        "The Dimapur–Kohima highway is the main way in. Allow two to three hours, more after rain.",
        "Longwa is a long day from Kohima. Most riders come in from Sonari in Assam via Mon.",
        "Sunday is a day of rest across much of Nagaland. Shops, fuel pumps and eateries may be closed, so plan around it.",
      ],
    },
    mustSees: [
      { name: "Khonoma", slug: "khonoma", note: "India's first green village, near Kohima." },
      { name: "Dzüleke", slug: "dzuleke", note: "A quiet valley village with a homestay culture." },
      { name: "Longwa", slug: "longwa-village", note: "The village the Myanmar border runs through." },
      { name: "Shilloi Lake", slug: "shilloi-lake", note: "A remote footprint-shaped lake in Phek." },
      { name: "Benreu", slug: "benreu-tourist-village", note: "A Zeliang hill village with views over the ranges." },
    ],
  },
  {
    slug: "manipur",
    state: "Manipur",
    tagline: "Loktak's floating islands and the Ukhrul hills.",
    intro:
      "Manipur has some of the region's most striking places, but it has been through ethnic violence since May 2023, and the situation still changes week to week. Read the advisory below before you plan.",
    checkedOn: CHECKED_ON,
    advisory: {
      text: "The UK government advises against all but essential travel to Manipur, including Imphal, and says curfews and restrictions continue in parts of the state. Check local news and ask your stay before every leg, and don't ride between the valley and the hills after dark.",
      source: { label: "UK Foreign Office travel advice for India (updated 7 Oct 2026)", url: "https://www.gov.uk/foreign-travel-advice/india/warnings-and-insurance" },
    },
    permits: {
      indians: "ilp",
      summary: "Every Indian visitor from outside Manipur needs an Inner Line Permit, applied for online.",
      details: [
        "Tourists get a Temporary Permit, valid for up to 30 days. It can't be renewed.",
        "Applying with Aadhaar (OTP to your phone) is the fastest route; you can also apply as a new visitor with any government photo ID.",
        "The fee is shown when you apply; the portal's public pages don't list it consistently.",
      ],
      foreigners: "Since December 2024 foreigners need a Protected Area Permit (PAP) for Manipur; apply through e-FRRO.",
      apply: { label: "Apply on the Manipur ILP portal", url: "https://manipurilponline.mn.gov.in/" },
      sources: [
        { label: "About the ILP, Government of Manipur", url: "https://manipurilponline.mn.gov.in/aboutIlp.aspx" },
        { label: "Temporary permit, Government of Manipur", url: "https://manipurilponline.mn.gov.in/forms/temporary-permit-info.aspx" },
        PAP_REIMPOSED,
        E_FRRO,
      ],
    },
    season: {
      months: months("BBBOORRRRBBB"),
      summary: "October to March. The Shirui lily blooms around May in Ukhrul.",
      notes: ["June to September brings landslides on both highways into the state."],
    },
    road: {
      gateway: "Imphal (air), or by road from Dimapur via Kohima (NH-2) or from Silchar via Jiribam (NH-37).",
      notes: [
        "Both highways into Manipur have been hit by blockades and shutdowns. Check that the road is open on the day, not the week before.",
        "Flying into Imphal and hiring a local driver is the safer choice for now.",
      ],
    },
    mustSees: [
      { name: "Loktak Lake", slug: "loktak-lake", note: "Floating phumdis and Keibul Lamjao, home of the sangai deer." },
      { name: "Ukhrul", slug: "ukhrul", note: "Tangkhul hill country; check the road before you go." },
      { name: "Kangla Fort", note: "The old seat of Manipur's kings, in the middle of Imphal." },
    ],
  },
  {
    slug: "mizoram",
    state: "Mizoram",
    tagline: "Ridge-top towns, quiet roads and the new railway to Aizawl.",
    intro:
      "Mizoram is long, narrow and calm, with towns built along ridges. Every Indian visitor needs an Inner Line Pass, and since September 2025 you can take a train almost all the way to Aizawl.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "ilp",
      summary: "Every Indian visitor needs an Inner Line Pass (ILP), applied for online or on arrival by air.",
      details: [
        "Tourists get a Temporary ILP for up to 15 days.",
        "Apply online, or get one on arrival at Lengpui Airport from the airport Security Officer. Mizoram's Liaison Officers in Guwahati, Silchar, Shillong, Kolkata and New Delhi also issue it.",
        "Coming by road? Passes aren't issued at the check gates. At Vairengte or Bairabi, apply through the sub-divisional office, or sort it out online before you set off.",
        "Renewals are done at the Deputy Commissioner's office. Official fee figures differ between pages, so check the amount when you apply.",
      ],
      foreigners:
        "Foreign nationals must register with the Superintendent of Police (CID/SB) within 24 hours of arriving. The Centre reimposed the Protected Area Permit for Mizoram in December 2024, though enforcement was reported as uneven; check with e-FRRO before you go.",
      apply: { label: "Apply on the Mizoram ILP portal", url: "https://ilp.mizoram.gov.in/" },
      sources: [
        { label: "Entry formalities, Champhai district (Government of Mizoram)", url: "https://champhai.nic.in/entry-formality/" },
        { label: "Inner Line Permit branch, Aizawl district", url: "https://aizawl.nic.in/inner-line-permit-branch/" },
        PAP_REIMPOSED,
        E_FRRO,
      ],
    },
    season: {
      months: months("BBBOORRRRBBB"),
      summary: "October to March. Chapchar Kut, the spring festival, falls in March.",
      notes: ["June to September brings landslides on NH-306 and the hill roads."],
    },
    road: {
      gateway: "Silchar, then NH-306 through Vairengte to Aizawl. Or the train to Sairang, about 20 km from Aizawl.",
      notes: [
        "The Bairabi–Sairang railway opened in September 2025, with trains from Guwahati, Kolkata, Delhi and Silchar.",
        "Aizawl's streets are steep and traffic moves in strict, orderly queues. Don't overtake in town.",
        "Distances look short on the map but take long on hill roads. Plan around 30–35 km an hour.",
      ],
      sources: [{ label: "Bairabi–Sairang line opened (The Week, 13 Sep 2025)", url: "https://www.theweek.in/wire-updates/national/2025/09/13/cal44-mz-pm-ld-projects.html" }],
    },
    mustSees: [
      { name: "Aizawl Peak Skywalk", slug: "aizawl-peak-skywalk", note: "Views over the capital's ridges." },
      { name: "Reiek", note: "A hill with a heritage village, an easy ride from Aizawl." },
      { name: "Champhai", note: "Wide valley on the Myanmar border, the state's rice bowl." },
      { name: "Phawngpui (Blue Mountain)", note: "Mizoram's highest peak, in the far south." },
    ],
  },
  {
    slug: "tripura",
    state: "Tripura",
    tagline: "Palaces, lake palaces and rock carvings in the forest.",
    intro:
      "Tripura sits almost surrounded by Bangladesh and sees few riders, which is half its charm. No permit is needed, and Agartala is well connected by air and rail.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "none",
      summary: "No permit needed to enter Tripura.",
      details: ["The border with Bangladesh is close to many roads. Don't go near the fence or try to cross except at an official crossing."],
      foreigners: "No special permit for Tripura. Carry your passport and visa.",
      sources: [],
    },
    season: {
      months: months("BBBOORRRRBBB"),
      summary: "October to March: dry, mild and good for riding.",
      notes: ["April and May are hot and humid. June to September brings heavy rain and slips on the road in from Assam."],
    },
    road: {
      gateway: "Agartala (air and rail), or by road from Assam on NH-8 through Churaibari.",
      notes: [
        "NH-8 from Assam is long and winding through the Atharamura hills. Allow a full day from Silchar.",
        "Fuel and ATMs are easy in Agartala and the district towns, thinner in the hills of Dhalai and the north.",
      ],
    },
    mustSees: [
      { name: "Ujjayanta Palace", slug: "ujjayanta-palace", note: "The royal palace in Agartala, now the state museum." },
      { name: "Neermahal", slug: "neermahal", note: "A water palace in Rudrasagar lake." },
      { name: "Unakoti", note: "Huge rock-cut carvings in the forest near Kailashahar." },
      { name: "Jampui Hills", note: "Mizo villages and orange orchards on Tripura's highest ridge." },
    ],
  },
  {
    slug: "sikkim",
    state: "Sikkim",
    tagline: "Kanchenjunga views, high lakes and the Nathu La road.",
    intro:
      "Sikkim needs no permit to enter, but its best high-altitude places do: Tsomgo, Nathu La, Zuluk and all of North Sikkim. Those permits go through Sikkim-registered tour operators, and the rules were changing in late 2026.",
    checkedOn: CHECKED_ON,
    permits: {
      indians: "areas",
      summary: "No permit to enter Sikkim, but its restricted areas need one.",
      details: [
        "Gangtok, Pelling, Ravangla and most of South and West Sikkim need no permit.",
        "Tsomgo Lake, Nathu La, Zuluk (the Old Silk Route) and all of North Sikkim (Lachen, Lachung, Yumthang, Gurudongmar) need a protected-area permit.",
        "Permits are filed through a Sikkim-registered tour operator, usually with a local driver and vehicle. Apply at least a day ahead, with photo ID and passport photos.",
        "Sikkim is moving these permits to an online system with QR passes. In late 2026 the fees and rules were changing, so confirm the current process with your operator.",
        "North Sikkim roads close often. The Lachen road reopened in late August 2026 after months of repairs; check before you book.",
      ],
      foreigners:
        "Foreign nationals need a Restricted Area Permit (RAP) for Sikkim, applied for through e-FRRO. Nathu La and parts of North Sikkim have stayed closed to foreigners; check before you plan.",
      sources: [
        { label: "QR permits for high-altitude areas (Outlook Traveller)", url: "https://www.outlooktraveller.com/News/sikkim-set-to-launch-qr-based-permits-for-high-altitude-areas-like-nathula-and-lachen" },
        { label: "Lachen reopens to tourists (Urban Acres, Sep 2026)", url: "https://urbanacres.in/lachen-tourism-reopens-as-sikkim-restores-key-north-sikkim-route/" },
        E_FRRO,
      ],
    },
    season: {
      months: months("OOBBBRRRRBBO"),
      summary: "March to May for rhododendrons, October to November for the clearest mountain views.",
      notes: [
        "June to September brings landslides that close NH-10 and the North Sikkim roads, sometimes for days.",
        "December to February is cold and clear; high passes and lakes can close for snow.",
      ],
    },
    road: {
      gateway: "Siliguri, NJP station or Bagdogra airport, then NH-10 along the Teesta to Rangpo and Gangtok.",
      notes: [
        "NH-10 is the main and often the only quick road in, and it's frequently cut by landslides. Check its status the morning you ride; the alternative through Kalimpong and Rhenock is slower.",
        "On North Sikkim trips, tourist vehicles must pass the Toong check post before the evening cut-off. Plan to reach it by mid-afternoon.",
        "Above 4,000 m (Gurudongmar, Nathu La) altitude sickness is real. Sleep lower the night before and don't stay long at the top.",
      ],
    },
    mustSees: [
      { name: "Tsomgo Lake", slug: "tsomgo-lake", note: "Glacial lake an hour above Gangtok; permit needed." },
      { name: "Nathu La", slug: "nathula-pass", note: "The border pass on the old trade road; permit needed." },
      { name: "Gurudongmar Lake", slug: "gurudongmar-lake", note: "One of the highest lakes in India; permit needed." },
      { name: "Lachen", slug: "lachen", note: "The base for Gurudongmar." },
      { name: "Pelling", slug: "pelling", note: "Kanchenjunga at sunrise, no permit needed." },
      { name: "Ravangla", slug: "ravangla", note: "Buddha Park and quiet South Sikkim roads." },
    ],
  },
];

const BY_SLUG = new Map(STATE_GUIDES.map((g) => [g.slug, g]));
const BY_STATE = new Map(STATE_GUIDES.map((g) => [g.state, g]));

export const guideBySlug = (slug: string | undefined): StateGuide | undefined => (slug ? BY_SLUG.get(slug) : undefined);

/** The guide for a state name as stored on places and festivals ("Arunachal Pradesh"). */
export const guideForState = (state: string | null | undefined): StateGuide | undefined => (state ? BY_STATE.get(state) : undefined);

export const stateGuidePath = (guide: { slug: string }) => `/explore/state/${guide.slug}`;

/** "8 November 2026" */
export const formatCheckedOn = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export const PERMIT_LABEL: Record<StateGuide["permits"]["indians"], string> = {
  ilp: "Inner Line Permit needed",
  areas: "Permit for some areas",
  none: "No permit needed",
};

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The "best" months as short ranges, wrapping over the new year:
 * "Oct–Apr", or "Mar–Apr, Oct–Nov" for two seasons. Empty when none.
 */
export function bestMonthsLabel(ratings: MonthRating[]): string {
  const best = ratings.map((r) => r === "best");
  if (best.every(Boolean)) return "All year";
  if (!best.some(Boolean)) return "";
  const runs: [number, number][] = [];
  // Start just after a non-best month so a run over December–January stays whole.
  const start = (best.findIndex((b) => !b) + 1) % 12;
  for (let k = 0; k < 12; k++) {
    const m = (start + k) % 12;
    if (!best[m]) continue;
    const prev = (m + 11) % 12;
    if (k > 0 && best[prev]) runs[runs.length - 1][1] = m;
    else runs.push([m, m]);
  }
  return runs
    .sort((a, b) => a[0] - b[0])
    .map(([a, b]) => (a === b ? SHORT_MONTHS[a] : `${SHORT_MONTHS[a]}–${SHORT_MONTHS[b]}`))
    .join(", ");
}
