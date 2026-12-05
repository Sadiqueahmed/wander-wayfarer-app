# M1 Honest Beta: the playbook

How we run the closed beta: who we invite, how they get in, what we ask them to do, how feedback reaches us, and when the beta is over. Written 2026-11-18, the day the website finishing pass closed. Section 1 brought up to date on 2026-12-02.

"Honest" means we tell testers it's a beta, we don't invent content to look bigger, and we say what's missing.

## 1. Ready or not

| | State on 2026-12-02 |
|---|---|
| Website | Live at ridgeloom.netlify.app. All pre-beta work is merged (R1, R2, the R1.26 launch list, the R1.25b tool upgrade). No open PRs. |
| Stays | 41 verified homestays and guesthouses, plus 19 rental agencies. More come at the owner's pace. |
| Festivals and NERM | 18 festivals with galleries, including the Dong Sunrise Festival with its photos and current prices. NERM 2026 has its page. |
| Sign-in | Email, and Google sign-in (live and checked with a real account on 2026-11-25). |
| Feedback | "Send feedback" in the app's More sheet, the phone menu and the footer, into `/admin` → Feedback. Contact email: ridgeloom@zohomail.in until the domain is bought. |
| Safety nets | Sentry crash reports, Umami visit counts, site-wide spend caps with a Usage tab in `/admin`, a rate limit on anonymous writes, nightly database backups (first run 2026-11-26). |
| Security | Security headers with an enforced CSP, safe redirects after sign-in, anonymous read limits, a public `/delete-account` page, an 18+ sign-up line, gitleaks in CI. |
| Smoke tests | Sign up, plan and save, enquire, post, SOS run in CI on every PR. |

**Owner to-dos before inviting anyone:**

- [ ] **Check the "new version" prompt** after the R1.25b upgrade (#203), on the website and on an installed copy.
- [ ] **Spend caps at the providers** (`docs/spend-caps.md`): the Gemini budget and quota, Mapbox token restrictions, the Supabase spend cap. The caps in code protect us, but these are the real limit on a bill.
- [ ] **Stories:** if none are published, write 2–3 real ones with your own photos, or say in the invite that Stories come later.
- [ ] **Play Console account** (only for the app track, `docs/play-store.md`). The web beta doesn't wait for it.
- [x] **Google sign-in:** done on 2026-11-25. The Google logo on the consent screen and brand checks wait for the domain.

**The first invites:**

- [ ] **QR card or link** that opens the sign-up page, plus the invite message from section 4. The link is `ridgeloom.netlify.app/auth?tab=signup`: it opens on "Create account", not Sign in. Move it to the domain once it's bought.
- [ ] **Your own open convoy, with Ride Together on the ride.** It's the real test of live tracking, gap alerts and SOS on hill roads with patchy signal. Note where the signal dropped and what the app did.
- [ ] **Start the Play closed test now**, even with a few testers. The 12-tester, 14-day clock starts only when they join.
- [ ] **The real domain** (ridgeloom.in, not bought yet) before links spread in WhatsApp groups. Then check that convoy and festival links show a photo, title and dates in the WhatsApp preview, and move the contact email to the domain.
- [ ] **Be the first user:** your own club, your rides, your riding friends. An empty community page loses people.
- **Ask every beta rider:** "Do you use an Android Auto screen on your bike or car?" The answer sets when the Android Auto work starts (TASKLIST, after M3).
- **Also ask:** "Would you want convoy reminders and SOS alerts on WhatsApp?" The answer decides the parked WhatsApp alerts (TASKLIST, after beta week 1).
- **Ask for place photos** (2026-11-25): 4 places still have no photo, and Commons, Flickr and Openverse have nothing usable for them: Saramati Peak, Benreu (Nagaland), Kyllang Rock, Mawryngkhang (Meghalaya). Post this in the beta group: "Been to one of these? Send your own photo (the original file, not a screenshot) and the name you want in the credit." Only take photos the rider took themselves. They go through the same pipeline (1024 px WebP, metadata stripped, credited to the rider).
- **Three numbers to watch** (Umami and `/admin`): riders who sign up, Ride Together sessions started, and riders back after 7 days. Sign-ups with no rides means the companion idea needs work.

## 2. Two doors in

1. **Website (everyone, starts now).** Send the link. Nothing to install. Most testers start here.
2. **Android app (Play closed testing).** A personal Play account needs **at least 12 testers who keep the app installed for 14 days in a row** before it can go public. Ask for 15–20, as some drop out. Steps: `docs/play-store.md`, section 7. Testers give you the Gmail they use on their phone, then accept the opt-in link and install from Play.

The app is the riding companion (Ride together, live tracking, SOS to the group). Riders who ride in groups should get the app. Hosts and planners can stay on the web.

## 3. Who to invite (20–50 people)

Aim for a mix, as each group tests a different part:

| Who | How many | What they test | Where to find them |
|---|---|---|---|
| Riders who ride in groups | 10–20 | Ride together, convoys, SOS, the planner, Road | Riders and clubs met at NERM (20–22 Nov), the owner's riding friends, NE riding WhatsApp groups. |
| Solo and two-up road travellers | 5–10 | Plan a trip, permits, fuel and cash, stays | Friends, Instagram travel contacts |
| Hosts already listed | 5–10 | Their listing, claiming it, enquiries | The 41 listed stays: call the ones you know. Start with Tawang (the official list) and the ones who sent photos. |
| A few locals | 3–5 | Festivals, cultures, wrong facts | People from the communities whose festivals are listed |

**Keep the ask small.** No long form. One QR code or link, one line: "We're building a free app for NE riders. Use it, tell us what's broken." Collect the Gmails of the ones who want the Play app.

## 4. The invite message

Short, on WhatsApp. Change the first line per group.

> Hi! I'm building **Ridgeloom**, a free app for riding and road trips in the Northeast: route planning with fuel and permits, group rides with live tracking and SOS, homestays you can call directly (no commission), and festivals.
>
> It's in a closed beta and I'd love you to try it: **ridgeloom.netlify.app/auth?tab=signup**
>
> Plan one real trip or ride with it. When something is wrong, confusing or missing, tap **Send feedback** in the menu. Honest is better than polite.
>
> Android app (Play Store beta): send me the Gmail on your phone and I'll add you.

**For hosts:**

> Hi, this is [name] from Ridgeloom. Your homestay is listed for free on our site for riders and road travellers: [link to their listing]. Guests call or WhatsApp you directly, and we take no commission. Could you check that your details are right? If anything is wrong, or you'd like to add photos, just reply here.

## 5. What we ask testers to do

Give each group one or two real tasks, not a checklist:

- **Riders:** plan your next real ride; ride it with Ride together. Open the SOS panel to see how it works, but **don't send a test SOS**: it alerts your group and then real riders within 50 km. It isn't an emergency service either; in an emergency, call 112.
- **Travellers:** plan a trip with a stay on the way; check the permits and fuel; enquire at a stay.
- **Hosts:** open your listing; check the facts; claim it.
- **Everyone:** "Send feedback" on anything.

## 6. How feedback is handled

- **Where it lands:** `/admin` → Feedback (signed-in testers), or the contact email (signed out). WhatsApp replies count too. Paste them into a feedback row or a note so nothing gets lost.
- **Every day (5 minutes):** read new feedback; check Sentry for new crashes; check `/admin` → Usage for spend.
- **Every week:** sort the week's feedback into **broken** (fix now), **wrong info** (fix the data), **confusing** (design fix) and **idea** (note it, don't build yet). Bring the list to a session and we fix one item at a time, the "Beta fixes" step in TASKLIST.
- **Feature freeze:** no new features during the beta. In the first week we only fix bugs. Also note which screens riders open most (analytics and feedback): that decides which screens the native redesign (P11.8, TASKLIST) does first.
- **Reply to every tester** who sends something, even just "thanks, fixed" or "noted". It's what keeps them testing.

## 7. When the beta is over

M1 ends, and M2 (public launch) prep starts, when:

1. **The Play closed test has run 14 days with 12+ testers** (Google's rule, needed for the app at all).
2. **No open "broken" feedback** on the core flows: plan, save, enquire, Ride together, SOS.
3. **At least 20 people used it for a real trip or ride**, not just opened it.
4. **At least 5 hosts confirmed** their listing is right.

The numbers that unlock Phase 9 (charging) come later and are separate: ~300 monthly users, ~30% coming back after a month, weekly host enquiries (TASKLIST, Phase 9).
