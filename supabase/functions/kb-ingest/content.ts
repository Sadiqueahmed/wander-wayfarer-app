// Static help articles for the Ridgeloom in-app guide.
// Each article is embedded and retrieved by the `assistant-chat` function.

export interface HelpArticle {
  id: string;
  title: string;
  url: string;
  body: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'overview',
    title: 'What Ridgeloom does',
    url: '/',
    body: `Ridgeloom is a road-trip planner built specifically for Northeast India — Assam, Meghalaya, Arunachal Pradesh, Nagaland, Manipur, Mizoram, Tripura and Sikkim.

Main areas of the app:
- Home (/) — search a destination and start a trip.
- Plan Trip (/plan) — the planner, with three tabs (Route, Days, Budget), a Co-pilot panel for AI help and a Trip tools panel for settings, saved trips, weather, permits and road conditions. Export and share from the top of the page.
- Stays (/stays) — homestays, camps and guesthouses on a map and list.
- Explore (/explore) — every place on one map and list, filtered by state, type, month and rider-friendly roads; add a missing place at /explore/add.
- Festival calendar (/festivals) — upcoming festivals by month and state, each with its own page and "Plan a trip around this".
- Tribes and cultures (/cultures) — sourced pages on Northeast communities and how to visit them as a good guest.
- Permits (/permits) — which permits your trip needs (for Indian or foreign visitors), your own permit checklist, and the ILP check gates map.
- On the road (/road) — emergency numbers, road conditions, incident reports, mechanics and pit stops.
- Stories (/stories) — travellers' long-form stories from the road, and /stories/write to publish your own (you can start from a trip diary).
- Community (/community) — feed, groups, events, biker rides.
- Profile (/me) — saved trips, travel diary, garage badges, document vault, permit tracker.
- Messages (/messages) — direct messages with friends.
- Saved (/saved) — posts you bookmarked.`,
  },
  {
    id: 'plan-basics',
    title: 'Planning a trip: start and end locations',
    url: '/plan',
    body: `Open Plan Trip (/plan). In the Route tab, type where you start and where you're going. Suggestions appear as you type — places you used before show first, then live search results. Pick one from the list so the exact coordinates are stored.

As soon as both locations are chosen, the distance and driving time are calculated automatically and shown in the Trip Overview (for example "100 km · 2h 37m"), along with an estimated fuel cost based on the vehicle, mileage and fuel price you enter.

You can also press "Pick" to drop a pin anywhere; the address is filled in from the map position.

"Plan a trip" buttons on place, stay, festival, state and culture pages open the planner with the destination already set. If you allow location access, your current location becomes the start; otherwise type where you're starting from. Festival links also fill in the festival dates. Everything stays editable.

To add stops on the way, use "Add Stop" and search the place the same way. Stops can be reordered, and the route recalculates each time. Hill routes get a longer time buffer because mountain roads are slow.`,
  },
  {
    id: 'plan-details',
    title: 'Trip details: dates, travellers, budget and vehicle',
    url: '/plan',
    body: `In Plan Trip, open "Trip tools" to find the trip settings: the trip title, start and end dates, number of travellers, budget in rupees, vehicle type (car, bike, SUV), fuel type, mileage in km per litre and the fuel price. These numbers drive the fuel-cost estimate on the Budget tab, the daily pace suggestions and the AI itinerary, so filling them in gives much better results.

Everything is saved with the trip, so reopening a saved trip restores the same details.`,
  },
  {
    id: 'day-by-day',
    title: 'Building the Day-by-Day itinerary',
    url: '/plan',
    body: `The Days tab turns your route into days. Each day shows driving legs with distance and time, and you can add items: a place to visit, a stay, a meal, a fuel stop or a plain note. Every item can carry a time and an estimated cost.

You can drag items to reorder them, edit any line inline, and delete what you do not need. Days are colour-coded by item type. Changes are saved automatically with the trip.`,
  },
  {
    id: 'ai-itinerary',
    title: 'Generating an AI itinerary',
    url: '/plan',
    body: `In Plan Trip, open "Co-pilot" and tap "Draft my days" to get a full day-by-day itinerary for your actual route. It needs a start, a destination and trip dates (set the dates in Trip tools). Days appear one by one as they are written, and you can stop it part way.

Each day includes morning, afternoon and evening plans plus Northeast-specific practical notes: road and terrain condition, permit or checkpoint reminders, fuel-stop advice, network and ATM warnings, sunset-driving caution, and a food or stay suggestion with an estimated cost. Days that exceed a safe driving limit are flagged.

Press "Put these days in Days" to copy the draft into the Days tab, where you can edit, export and share it like anything you built by hand.`,
  },
  {
    id: 'copilot',
    title: 'Trip Co-pilot: one conversation about your route',
    url: '/plan',
    body: `The Co-pilot in Plan Trip is one conversation that already knows your route: start and end, every stop with coordinates, dates, travellers, budget, vehicle, computed distance and driving time, and the current day plans. It stays open while you plan, and keeps the conversation if you close and reopen it ("Start over" clears it).

Ask things like "is 3 days enough for Tawang?", "where should I break the ride?", "what if Sela Pass is shut?" or "a cheaper alternative to this stay". Three buttons do the common jobs in the same conversation:
- Draft my days: a day-by-day itinerary for your dates.
- Suggest stops: places on or near your route, each with an "Add" button.
- Best stop order: puts the stops between your start and destination in the shortest order. It works on straight-line distance, so it shows the road distance after you apply it, and you can undo it.

You can follow up on any of them ("make day 2 shorter", "why that stop?"). When the Co-pilot proposes a change it appears as an action card, for example "Add stop: Dirang" with an "Add to route" button, or a suggestion to split a long driving day.`,
  },
  {
    id: 'save-trips',
    title: 'Saving a trip and opening it again',
    url: '/me',
    body: `Press Save in Plan Trip to store the trip on your account (you need to be signed in). Saved trips appear in your Profile (/me) under your trips.

You can also reopen one from "Trip tools" → "Load Saved Trip" in the planner. From a saved trip card you can choose "Edit Itinerary" to reopen it in the planner with the route, stops, dates and vehicle details restored, "Preview" to look at the itinerary, or "View Trip" to open its page. Trips can be marked completed, which counts towards your traveller verification.`,
  },
  {
    id: 'export-share',
    title: 'Exporting and sharing an itinerary',
    url: '/plan',
    body: `Use the Export button in Plan Trip to download the itinerary. PDF export includes the day-by-day plan, a route map image, distances, costs, emergency contacts and, where relevant, the permits your route needs (fees and official links, the same as the state guides). You can edit the title and description in the preview first. Word export is available for editing offline.

The Share button creates a link so someone else can view the trip. Nothing is shared unless you create the link.`,
  },
  {
    id: 'rentals',
    title: 'Vehicle rentals and the Union Helper',
    url: '/stays',
    body: `The bike and car rentals section on the Stays page (/stays#transport) lists rental agencies across the Northeast with self-drive and with-driver options and indicative per-day prices. Sending an enquiry creates a booking reference that the agency dashboard can pick up.

The Union Helper explains local taxi-union rules that apply on some Northeast routes — where an outside vehicle may not be allowed and a local vehicle must be hired — so you are not surprised at the stand.`,
  },
  {
    id: 'permits',
    title: 'Permits, ILP and the document vault',
    url: '/permits',
    body: `Arunachal Pradesh, Nagaland, Mizoram and Manipur require an Inner Line Permit (ILP) for Indian visitors from other states; foreign nationals follow separate rules. Apply online on the state portal before you travel and carry a printed copy plus photo ID.

In Ridgeloom:
- The Permits page (/permits) starts with "Which permits does my trip need?". Pick the states on your trip and whether you are Indian or a foreign national, and it lists each permit with its fee, how long it's valid, what to have ready (photo, ID, phone number) and a button to the official portal. States that need nothing are listed as "No permit".
- Below that, "My permits" is your own checklist (sign in): add a permit, mark "I've applied" and "I've got it" (enter the valid-until date printed on it). It warns you when your trip is a week away and a permit isn't sorted, and when a permit is about to run out. The same checklist is in your Profile under Documents & permits.
- The Permits page also has the ILP check gates map with the official Arunachal Pradesh gates and Nagaland entry checkposts, searchable by gate or district.
- The planner warns you when your route enters a permit state; "What to apply for and how" opens the Permits page with those states already picked.
- Your Profile has a Document Vault for keeping ID and permit copies privately.
- Ridgeloom doesn't fill in or submit permit applications. Every state takes them on its own official portal.
- Each state has a guide at /explore/state/<state> with its permit rules, links to the official portal and the sources we checked.`,
  },
  {
    id: 'state-guides',
    title: 'State guides: permits, best season and road notes',
    url: '/explore',
    body: `Each of the eight states has a guide at /explore/state/<state>, for example /explore/state/arunachal-pradesh or /explore/state/sikkim. A guide covers permits for Indian and foreign visitors (with links to the official portals and the date the rules were last checked), a month-by-month best-season strip, road notes for riders, must-see places and the state's upcoming festivals. Open one from Explore by choosing a state, from a place page (tap the state name), from the Permits page or from search.

Permits in short (checked 8 November 2026; always confirm on the official portal):
- Arunachal Pradesh: every Indian visitor needs an eILP from eilp.arunachal.gov.in. The Tourist eILP is ₹300 for up to 3 days or ₹500 for 4 to 14 days. Foreigners need a Protected Area Permit.
- Nagaland: Inner Line Permit from ilp.nagaland.gov.in; domestic tourists ₹200 for 30 days. It also applies in Dimapur, Chumoukedima and Niuland. Foreigners need a Nagaland ILP and, since December 2024, a Protected Area Permit.
- Manipur: Inner Line Permit from manipurilponline.mn.gov.in; tourists get a Temporary Permit of up to 30 days, not renewable. The UK government advises against all but essential travel to Manipur.
- Mizoram: Inner Line Pass, Temporary ILP for up to 15 days, online at ilp.mizoram.gov.in or on arrival at Lengpui Airport. Not issued at road check gates.
- Sikkim: no permit to enter, but Tsomgo Lake, Nathu La, Zuluk and North Sikkim need a protected-area permit filed through a Sikkim-registered tour operator.
- Meghalaya: no permit, but stays must register guests, and renting a private vehicle to drive yourself is not allowed.
- Assam and Tripura: no permit.`,
  },
  {
    id: 'cultures',
    title: 'Tribes and cultures: visiting communities respectfully',
    url: '/cultures',
    body: `Tribes and cultures (/cultures) has a page for each community we have written up so far, at /cultures/<name>: the Apatani of Ziro (Arunachal Pradesh), the Khasi of the Khasi Hills (Meghalaya), the Angami around Kohima (Nagaland), the Mizo (Mizoram) and the Lepcha of Dzongu (Sikkim). Each page covers who they are, their festivals (with upcoming dates from the festival calendar), notes on being a good guest, places to go and the sources it was written from. The Khasi page includes a few everyday words (Kumno for hello, Khublei shibun for thank you very much, Bah and Kong to address an older man or woman). Pages only include facts and phrases a source gives; community members can suggest corrections in the community section.

Good manners across the region: ask before photographing people, homes, shrines and ceremonies; take shoes off indoors; take nothing out of sacred forests or lakes and stay on the path; walk clockwise around stupas and prayer wheels; carry your rubbish out; stay in homestays and buy from makers; keep out of local politics.

Dzongu, the Lepcha reserve in North Sikkim, needs its own permit, from the tourism office in Gangtok or arranged by a tour operator. Place pages for Ziro, Khonoma, Mawphlang and other homeland places link to the community's page, and so do festival pages.`,
  },
  {
    id: 'roadwatch',
    title: 'Road-Watch, safety and SOS',
    url: '/road',
    body: `Road-Watch on the On the road page (/road) shows current road conditions, landslide and closure reports, infrastructure health and a seasonal outlook. Travellers can file an incident report so others see it.

The "Offline survival kit" in the planner's Trip tools panel produces an offline PDF with emergency numbers, hospitals, fuel stops and checkpoint details for your route — useful where there is no network.

SOS sends an alert with your location to travellers within about 50 km and opens a chat thread with whoever responds. It needs notifications enabled and location permission.`,
  },
  {
    id: 'ride-mode',
    title: 'Ride Mode: the screen for riding',
    url: '/road/ride',
    body: `Ride Mode (/road/ride, "Start Ride Mode" at the top of On the road) is a full-screen, big-button screen made for riding. It has a large SOS button, Call 112, and three tiles: Next fuel, Next ATM and Signal ahead, each with distance and a Directions button that opens Google Maps. It keeps the screen awake and follows your position only while it is open.

"Ahead" means along your saved trip's route when you are on it; otherwise it uses the direction you are moving. Navigation itself is handed to Google Maps; Ridgeloom does not give turn-by-turn directions.`,
  },
  {
    id: 'ride-together',
    title: 'Ride Together: group rides with live tracking',
    url: '/road/ride',
    body: `Ride Together lives inside Ride Mode (/road/ride). It lets a group see each other on one map during a ride.

How to start: open Ride Mode and start a ride from one of your saved trips that has a route. You get a 6-character code and an Invite button that shares the link /ride/join/<code>.
How to join: open the invite link, or type the code in Ride Mode. You need to be signed in.

What the group sees: a map of the route with every rider (green riding, amber stopped, faded no signal, "S" for the sweep rider) and a list showing who is in front, how far behind each rider is, and when they were last seen. Alerts: when someone falls 5 km or more behind (the sweep rider is left out), has stopped for 15 minutes, or has had no signal for 20 minutes. Up to 30 riders per ride.

The rider who started the ride can choose a sweep rider and regroup points from the trip's stops, and can end the ride for everyone. Anyone else can leave. When a ride ends, every position is deleted; there is no stored trail. Positions are only visible to the group.

SOS during a group ride alerts your own group first, then riders within about 50 km.

Tell home: in Ride Mode, make a private link for family (up to 5). They see only you, only during a live ride, with your check-ins ("Reached Bomdila", "Stopped for food"). "Text home my location" sends a map link by SMS, which often works where data doesn't.`,
  },
  {
    id: 'offline',
    title: 'Using Ridgeloom without signal',
    url: '/offline',
    body: `Many roads in the Northeast have no signal, so save before you ride.

- In the planner, "Save offline" keeps a trip on this phone: stops, warnings, day plan, permits and contacts along the route. Open it any time at Offline trips (/offline).
- In Ride Mode, "Save for this trip" also keeps fuel, ATMs, help points and signal reports along that trip's route, so the tiles still work with no signal.
- The "Offline survival kit" in the planner's Trip tools panel makes a PDF with emergency numbers, hospitals, fuel and checkpoints for your route.
- Without data, "Text home my location" in Ride Mode sends your position by SMS.

Saved data lives only on this device. Save again before a new trip to refresh it.`,
  },
  {
    id: 'convoys',
    title: 'Riding to a festival: convoys',
    url: '/festivals',
    body: `A convoy is a group ride to a festival. Every festival page (/festivals/<name-year>) has a "Riding to <festival>" section with the convoys going there, plus Start a convoy. Community → Rides & Trips → Convoys lists all upcoming ones.

Anyone signed in can start an open convoy (up to 3 a day), and clubs can run their own convoys for members. Riders say Going or Interested.

Each convoy has its own page (/convoys/<id>) with the plan: departure time and return date, a meeting point on a map with Directions, the night stop, bikes, cars and pillion seats, the route (copied from one of your saved trips, which stay private) with "Open the route in Google Maps", who is going, and a WhatsApp group link shown to going riders. Going riders are told when the time, meeting point, route or name changes, or when it's cancelled.

On the day, the organiser taps "Start the ride" (from 6 hours before departure). Going riders get a notification and join with one tap, no code needed, and the convoy becomes a Ride Together ride in Ride Mode.`,
  },
  {
    id: 'destinations',
    title: 'Destinations',
    url: '/explore',
    body: `Explore (/explore) shows Northeast places on a map and in a list, with photos, description and best time to visit. Filters cover state, place type (town, village, valley, mountain pass, lake, waterfall, trek, viewpoint, monastery, national park, heritage, island, cave, river), the month you are going and rider-friendly roads; search matches name or location. Filtered views can be shared as a link.

Each place has its own page at /explore/<name>, for example /explore/tawang-monastery, with photos, quick facts, a map pin, nearby places within about 100 km, places in the same state, a "Plan a trip here" button and reviews. Signed-in travellers can leave one star-rated review per place and edit or delete it later; a place's rating comes only from these reviews.

Anyone signed in can add a missing place at /explore/add (also reachable from the "Add a place" button on Explore, or from search when nothing matches). Find it by search, tap the map or use your current location, then give a name, type, state and a short description. Phone numbers are not allowed; homestays go through Stays. A new place shows straight away, labelled "Community-added, unverified", with a blue pin on the map. It becomes verified when 3 other riders press "I've been here, it's real" on its page, or when the Ridgeloom team checks it. Each rider can add up to 5 places a day.`,
  },
  {
    id: 'festivals',
    title: 'Festival calendar',
    url: '/festivals',
    body: `The festival calendar (/festivals) lists upcoming festivals across the eight states, such as Hornbill, Sangai, Bihu, Nyokum, Aoling and Solung, grouped by month and filterable by state. Festivals happening now are shown first.

Every festival says how sure its dates are: "Dates confirmed" means the organisers announced them and the page links the source; "Same dates every year" is a traditional festival on fixed dates; "Usual dates, not yet confirmed" means this year's dates haven't been announced, so check before booking.

Each festival has its own page at /festivals/<name-year>, for example /festivals/hornbill-festival-2026, with the venue on a map, travel and permit notes, the town to stay in, places to see nearby, and buttons to plan a trip around it, add it to your phone or computer calendar (.ics file) and share it. The trip planner also warns you when a festival falls on your route and dates.`,
  },
  {
    id: 'stories',
    title: 'Reading and writing stories',
    url: '/stories',
    body: `Stories (/stories, also the Stories tab in Community) are travellers' write-ups from the Northeast: rides, road trips, food, photography, permits and bike care. Filter by kind and state, or search. Each story shows its author, read time, likes and related stories, and can carry a "Plan this trip" button that opens the planner to its destination. Old /guides links redirect here.

Signed-in travellers write at /stories/write: title, summary, a cover photo they upload, kind, state, the story itself (## headings, - lists, **bold**, > quotes, and photos), tags and an optional destination. Save a draft or publish; authors can edit or delete their stories. "Start from a trip diary" (also "Write a story from this trip" in your trip's diary on /me) turns your day notes into a first draft and copies the diary photos you pick into the story. The trip and diary themselves stay private. Stories can be reported from the ··· menu.`,
  },
  {
    id: 'community',
    title: 'Community: feed, groups and events',
    url: '/community',
    body: `Community (/community) is the social side of Ridgeloom: a chronological feed with photos, videos, moods, locations and polls; hashtags you can tap to filter; reactions and threaded comments; 24-hour moments (photos that expire); and a "new posts" pill when fresh posts arrive.

There are also groups and topic rooms, an events calendar with RSVPs, and Bikerhood for organising rides. Friend requests, presence dots and the notification bell keep track of activity.`,
  },
  {
    id: 'profile',
    title: 'Profile, badges and travel diary',
    url: '/me',
    body: `Your Profile (/me) holds a stats bar, your saved and completed trips, your Digital Travel Diary (day-by-day reflections with photos, which can be published as a guide), My Garage with fifteen rider badges, vibe ratings from travel companions, interest tags used for buddy matching, and your document vault and permit tracker.

Verified Traveler status is awarded automatically after three completed trips. Avatars use your uploaded photo, then Gravatar, then a letter avatar.`,
  },
  {
    id: 'account',
    title: 'Signing in and notifications',
    url: '/auth',
    body: `Create an account or sign in at /auth with email and password; a reset link is available if you forget it. Signing in is needed to save trips, post in the community, message friends, store documents and get notifications.

Push notifications cover friend requests, replies, mentions and nearby SOS alerts, and need permission from the browser. Ridgeloom also installs as an app on a phone home screen, and cached pages keep working with a weak connection.`,
  },
  {
    id: 'shortcuts',
    title: 'Search and shortcuts',
    url: '/',
    body: `Press Cmd+K (or Ctrl+K) anywhere to open the command palette and jump to a page, a destination or a festival; recent choices are remembered.

The floating guide button in the bottom-right corner opens this assistant on any page, and it can take you straight to the page you are asking about.`,
  },
];
