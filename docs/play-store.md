# Google Play: release, listing and review (P11.6)

Everything Play Console asks for, ready to paste, plus the steps only the owner can do.
Keep this in step with `/privacy` (P10.1): Play compares the data-safety form with the privacy policy.

## 1. One-time setup (owner)

1. **Create a Play developer account** at <https://play.google.com/console> (US$25 once, identity check takes a few days).
   - A **personal** account must run a **closed test with at least 12 testers for 14 days in a row** before it can apply for production. Start recruiting riders now (section 7).
   - An organisation account (needs a D-U-N-S number) skips that rule.
2. **Make the upload key** on your Mac. Keep the `.jks` file and both passwords somewhere safe and backed up (a password manager). Never commit them. If the upload key is lost, Google can reset it, but it takes days.

   ```bash
   "$(brew --prefix openjdk@21)/bin/keytool" -genkeypair -v \
     -keystore ~/keys/tripweave-upload.jks -alias upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

3. **Tell Gradle where it is:** create `android/keystore.properties` (git-ignored):

   ```properties
   storeFile=/Users/<you>/keys/tripweave-upload.jks
   storePassword=<store password>
   keyAlias=upload
   keyPassword=<key password>
   ```

4. In Play Console, create the app (name below, default language English (India), App, Free). Accept **Play App Signing**: Google keeps the app signing key, and you sign uploads with the upload key above.

## 2. Build a release

1. Bump `versionCode` (by 1) and `versionName` in `android/app/build.gradle`. Play refuses a versionCode it has seen.
2. Make sure `.env` has the production values (`VITE_SUPABASE_*`, `VITE_MAPBOX_TOKEN`, `VITE_MAP_TILES_URL`), and `android/app/google-services.json` is in place (push).
3. Build:

   ```bash
   JAVA_HOME=$(brew --prefix openjdk@21) ANDROID_HOME=~/Library/Android/sdk npm run android:bundle
   ```

   The bundle is `android/app/build/outputs/bundle/release/app-release.aab`. Without `keystore.properties` the build stops with a message instead of making an unsigned bundle.
4. Upload it to the **Closed testing** track first (section 7).

## 3. Store listing

**App name** (30 max):

> Ridgeloom: Ride Northeast

**Short description** (80 max):

> Plan road trips in Northeast India, ride together, and keep family in the loop.

**Full description** (4,000 max):

> Ridgeloom is a road-travel companion for Northeast India, made for riders and road trippers.
>
> PLAN THE ROAD
> • Plan a route with real distances and hill-road times, permits (ILP and PAP) and weather on the way
> • Find homestays and local hosts, and contact them directly on WhatsApp or by phone. No commission.
> • Let the co-pilot draft your days, suggest stops and sort your route
>
> RIDE TOGETHER
> • Start a group ride and share a code. Everyone sees who is where on the route.
> • Alerts when someone falls behind, stops for a while or loses signal, and regroup points
> • Keeps sharing with the screen off or Google Maps in front, with a notification and a Stop button the whole time
> • Navigation hands off to Google Maps
>
> TELL HOME
> • A private link for family to follow your ride and your check-ins ("Reached Bomdila"), without an app or account
> • Turn a link off at any time
>
> WHEN THINGS GO WRONG
> • SOS goes to your group first, then to riders nearby
> • Help points: mechanics, puncture repair, towing and hospitals, added and checked by riders
> • Next fuel, ATM and mobile signal ahead, from riders' reports
> • Offline maps of your route for valleys with no signal
>
> MADE BY RIDERS
> • Add places, road reports and stories; join clubs and rides
> • No ads. Safety features are always free.
>
> In an emergency, call 112 first. Ridgeloom helps riders reach each other; it is not an emergency service.

- **Category:** Travel & Local. **Tags:** Travel, Navigation, Maps.
- **Contact email:** the `LEGAL_CONTACT_EMAIL` in `src/lib/legal.ts`. **Website:** <https://ridgeloom.netlify.app>.
- **Privacy policy:** <https://ridgeloom.netlify.app/privacy>

**Graphics** (made by `scripts/make-app-icons.cjs`):

| Asset | File | Size |
|---|---|---|
| App icon | `docs/play/icon-512.png` | 512 × 512 |
| Feature graphic | `docs/play/feature-graphic.png` | 1024 × 500 |
| Phone screenshots | to take (2–8) | 1080 × 1920 or larger, 9:16 |

Screenshots to take on a phone, in this order: the planner with a route, Ride Mode with a group map, the watch page family see, help points on the Road page, a homestay listing, the Days tab.

## 4. App content (Policy → App content)

| Section | Answer |
|---|---|
| Privacy policy | <https://ridgeloom.netlify.app/privacy> |
| App access | Some features need sign-in. Give reviewers a **test account** (email and password, not Google), and say: "Sign in with email. Ride Mode: Road tab → Ride Mode; Ride together needs a saved trip, so open Plan, pick any template and save it." |
| Ads | No ads |
| Content rating | Fill the IARC questionnaire. Answer **yes** to: users can interact or exchange content (posts, messages, clubs) and the app shares a user's location with other users (group rides, Tell home). The app's own content has no violence, sexual content, gambling, drugs or profanity. |
| Target audience | **18 and over** only (the privacy policy says accounts are 18+). Not designed for children. |
| News app | No |
| Government app | No |
| Financial features | None |
| Health | None |
| Data safety | Section 5 |
| Foreground service permissions | Section 6 |
| Account deletion | In the app: **Me → Settings → Profile → Delete your account**. Web link (works signed out): <https://ridgeloom.netlify.app/delete-account> |

## 5. Data safety form

Play counts data as **collected** when it leaves the phone. Data sent to service providers that work for us (Supabase, Google Gemini, Mapbox, Firebase, Cloudflare) and data a user chooses to show other users are **not "shared"** in Play's sense. So: collected, not shared.

- Does the app collect or share user data? **Yes**
- Is all user data encrypted in transit? **Yes** (HTTPS everywhere)
- Can users ask for their data to be deleted? **Yes** (in-app, and on the web at `/delete-account`)

| Data type | Collected | Shared | Optional? | Purposes |
|---|---|---|---|---|
| Location: Approximate | Yes | No | Optional | App functionality (SOS alerts to riders within 50 km, rounded to ~1 km) |
| Location: Precise | Yes | No | Optional | App functionality (latest position on a group ride or Tell home, deleted when the ride ends) |
| Personal info: Name | Yes | No | Required | Account management, App functionality |
| Personal info: Email address | Yes | No | Required | Account management |
| Personal info: User IDs | Yes | No | Required | Account management |
| Personal info: Phone number | Yes | No | Optional | App functionality (hosts' listing numbers) |
| Personal info: Other info | Yes | No | Optional | App functionality (bio, home town, interests, travel windows) |
| Messages: Other in-app messages | Yes | No | Optional | App functionality (direct messages, posts, comments) |
| Photos and videos: Photos | Yes | No | Optional | App functionality (profile photo, posts, places) |
| Files and docs | Yes | No | Optional | App functionality (permit vault) |
| App activity: Other user-generated content | Yes | No | Optional | App functionality (trips, reviews, road reports, check-ins) |
| App activity: In-app search history | No | | | Recent searches stay on the phone |
| Device or other IDs | Yes | No | Optional | App functionality (Firebase push token for alerts) |
| App info and performance | No | | | No crash reporting or analytics yet (P10.2 will change this: update the form then) |
| Financial info, Health, Contacts, Calendar, Web browsing, Audio | No | | | |

Location is **not** collected in the background in Play's sense of "all the time" permission: the app never asks for it. Sharing with the screen off runs as a foreground service with its notification (section 6).

## 6. Foreground service declaration (location)

**Play Console → App content → Foreground service permissions → Location.**

- **Feature:** Ride together and Tell home.
- **Description to paste:**
  > During a group ride or a ride family are following, Ridgeloom keeps sharing the rider's latest position with the group and their family while the screen is off or another app (usually Google Maps for navigation) is in front. It starts only when the rider starts sharing in Ride Mode, shows an ongoing "sharing your location" notification with a Stop button the whole time, and stops when the ride ends or the rider taps Stop. Riders on mountain roads keep the screen off to save battery, and stopping updates would wrongly tell the group the rider has lost signal or fallen behind.
- **User impact if deferred or interrupted:** the group and family lose the rider's position and get false "lost signal" alerts.

**Video** (30–60 s, screen recording on a phone, upload to YouTube as unlisted and paste the link):

1. Open Ridgeloom → Plan → open a saved trip → Ride Mode → **Ride together** → Start. Show the code and the group map.
2. Show Android's **"Sharing your location"** notification appearing.
3. Turn the screen off for a few seconds, turn it on: the notification is still there.
4. Switch to Google Maps (navigation hand-off), pull down the notification shade: the notification is still there.
5. Tap **Stop sharing** in the notification: it disappears.
6. Back in Ridgeloom, end the ride.

## 7. Closed testing (personal accounts: 12 testers, 14 days)

1. Testing → Closed testing → create a track, add testers by **email list** (Google accounts they use on their Android phones). At least 12, ideally 15–20, as some drop out.
2. Upload the bundle (section 2), fill "What's new", roll out to the track.
3. Send testers the **opt-in link**. They must accept and install from Play, and keep it installed for **14 days in a row**.
4. Ask them to really use it: plan a trip, do a short group ride together, try Tell home. Collect feedback (it doubles as M1 Honest Beta).
5. After 14 days: Dashboard → **Apply for production**, answering the questions about the test.

**Before inviting testers:**

- Testers who signed up on the website with **Google** can't sign in to the app yet (native Google sign-in is a P11.1 follow-up, parked with PR #59). Ask testers to sign up with email in the app, or fix this first.
- Review the listing screenshots against the current build.
