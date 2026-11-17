# Ridgeloom Native Shell (Capacitor 8)

Config: `capacitor.config.ts` — App ID `com.ridgeloom.app`, name `Ridgeloom`, web assets `dist/`.
Installed plugins: `@capacitor/geolocation`, `@capacitor/camera`, `@capacitor/network`, `@capacitor/haptics`, `@capacitor/push-notifications`, `@capacitor-community/keep-awake`.

The Android project (`android/`) is in the repo (P11.1) with its permissions set. iOS isn't set up (the app is Android first).

## Building the Android app
Needs Android Studio (it brings the Android SDK) and **Java 21** exactly: the Capacitor 8 plugins ask Gradle for a Java 21 toolchain, and neither Java 17 nor Android Studio's built-in Java 25 satisfies it. On a Mac: `brew install openjdk@21`, then in Android Studio set **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK** to that JDK (`/opt/homebrew/opt/openjdk@21`).

```bash
npm run cap:sync       # build the website and copy it into android/
npm run cap:android    # open in Android Studio, then Run on a phone or emulator
```
Or from the command line: `cd android && JAVA_HOME=$(brew --prefix openjdk@21) ANDROID_HOME=~/Library/Android/sdk ./gradlew assembleDebug`
(the APK lands in `android/app/build/outputs/apk/debug/`).

## How the app differs from the website
The web code calls small helpers in `src/lib/native/` that pick the plugin in the app and the browser API on the website:

| Helper | In the app | On the website |
| --- | --- | --- |
| `geo.ts`: `getPosition`, `watchPosition`, `locationAllowed` | Geolocation plugin (fused location, Android permission dialog, "location is off" error) | `navigator.geolocation` |
| `network.ts`: `isOnline`, `onNetworkChange` (and the `useOnline` hook) | Network plugin (the WebView's `navigator.onLine` isn't reliable) | `navigator.onLine` and online/offline events |
| `haptics.ts`: `buzz("tap" / "alert" / "sos")` | Haptics plugin | `navigator.vibrate` |
| `rideLocation.ts`: `startBackgroundWatch`, `trackingPlan` | the app's own `RideLocation` plugin and foreground service (see below) | not used: no background tracking on the web |
| `push.ts`: `startPush`, `syncPush`, `askForPush`, `forgetPush` | Firebase push (see below) | not used: the website keeps its web push (`usePushSubscription`) |
| `platform.ts`: `isNative`, `publicOrigin` | links that leave the phone use the public site (the page itself is `https://localhost`) | the page's own origin |

Also in the app:
- Ride Mode keeps the screen on with the keep-awake plugin (the WebView has no Wake Lock API).
- No service worker: the app's files ship inside it, and a cached copy could outlive an app update.
- Google and Facebook sign-in are hidden: Google refuses sign-in inside a WebView, and the app needs deep links before OAuth can return to it. Email sign-in works; the confirmation email links to the website.
- Photo inputs (`<input type="file">`) open the camera or the system photo picker through Capacitor's WebView, so the Camera plugin isn't called from code yet.

## Sharing with the screen off (P11.2)
During a live ride (Ride together, which also feeds Tell home), Ride Mode in the app gets its fixes from `RideLocationService`, a foreground service of type `location` in `android/app/src/main/java/com/ridgeloom/app/ridelocation/`. The web app still decides what the group gets (`useLivePublisher`).
- **No background location permission.** The service is only started while Ride Mode is on screen, so Android keeps "while in use" location after the rider turns the screen off or opens Google Maps. The manifest has `FOREGROUND_SERVICE_LOCATION` and `POST_NOTIFICATIONS`, not `ACCESS_BACKGROUND_LOCATION`.
- **The notification** ("Sharing your location with your group", channel "Live ride sharing", silent) is there the whole time. Tapping it opens the app; **Stop sharing** stops the service, and Ride Mode then says so and offers "Share with the screen off" again. Without the notification permission (Android 13+), sharing still works; the notification just isn't shown in the shade.
- **It stops** when the ride ends or the rider leaves, when Ride Mode closes, and when the app is swiped away (nothing would be left to send the positions).
- **Battery-aware intervals** (`trackingPlan`, always high accuracy, because a network-only fix in the hills can be kilometres off):

| | Moving, screen on | Moving, screen off | Stopped |
| --- | --- | --- | --- |
| Battery above 30 % or charging | 5 s | 10 s | 30 s |
| 16–30 % | 15 s | 15 s | 30 s |
| 15 % or less | 30 s | 30 s | 60 s |

"Stopped" means no speed and under 100 m in the last 2 minutes.
- **Google Play:** declare the location foreground service in Play Console (App content → Foreground service permissions) with a short video: start a group ride, turn the screen off, show the notification and Stop sharing (P11.6).

## Push notifications (P11.3)
The app gets pushes through Firebase Cloud Messaging (FCM). The website keeps its own web push; the app has no service worker, so web push can't reach it.

**What's sent:**
- **SOS** (`send-sos-push`): to the sender's live-ride group first, then to app phones within 50 km. Channel "SOS" (loudest).
- **Ride together alerts** (`send-ride-alert`): "Bikram is 9 km behind" (gap of 5 km or more), "Bikram has stopped" (15 min, not at one of the trip's stops and not with the rest of the group), "No signal from Bikram" (20 min), "Asha reached Balipara" (a regroup point). Channel "Ride together". The in-app list shows stops and lost signal sooner (10 and 5 min); pushes wait longer because signal drops often here.

**How ride alerts work:** every phone in the group already works out the alerts from the same positions (`pushAlerts` in `src/lib/liveRide.ts`), and reports each one once (`useRideAlertReporter`). The server checks the caller is in the ride, checks the alert against the positions in the database, writes the text itself, and sends it once per cooldown however many phones report it (`claim_ride_alert`; gap 30 min, stopped 45 min, no signal 60 min, each regroup point once). It goes to the rest of the group, never to the rider it's about.

**On the phone:**
- Ride Mode asks for the notification permission (Android 13+) when you're in a group ride. After that, signing in registers the phone silently.
- With the app on screen, Android doesn't show the notification: the app buzzes and shows a toast (in Ride Mode the alert list is already there, so only SOS toasts).
- Tapping a notification opens Ride Mode (or Road for an SOS nearby).
- Signing out removes the phone (`unregister_push_device`); a phone that changes hands moves to the new account.

**Stored:** `push_devices` (token, user, platform, rough location rounded to ~1 km for "SOS nearby"), at most 5 phones per account, deleted with the account; tokens Google reports as gone are deleted when a send fails. Users can't read or write it directly, only through `register_push_device` / `unregister_push_device`.

### Setting up Firebase (once)
**After the rename to Ridgeloom (2026-11-12):** the app id changed from `com.tripweave.app` to `com.ridgeloom.app`, so push stops working until the Firebase file matches it. In the existing project (`tripweave-d5de6`), choose **Add app → Android**, use the package name `com.ridgeloom.app`, then download the new `google-services.json` into `android/app/` to replace the old one. The `FCM_SERVICE_ACCOUNT` secret stays as it is, because it belongs to the project, not the app.

1. In the [Firebase console](https://console.firebase.google.com/), create a project (Analytics not needed), then **Add app → Android** with the package name `com.ridgeloom.app`.
2. Download `google-services.json` into `android/app/`. It's git-ignored, so each machine that builds the app needs its own copy. Without it the app builds and runs, with push turned off (the `PushSetup` plugin tells the web app, because the push plugin crashes the app without Firebase).
3. **Project settings → Service accounts → Generate new private key.** Store the whole JSON as one Supabase secret:
   `npx supabase secrets set FCM_SERVICE_ACCOUNT="$(cat ~/Downloads/<key>.json)"`
   Keep the file out of the repo and delete the download afterwards.
4. Deploy the functions: `npx supabase functions deploy send-ride-alert send-sos-push`.

## Day-to-day
```bash
npm run cap:sync       # vite build + copy dist/ and plugins into native projects
npm run cap:ios        # open in Xcode
npm run cap:android    # open in Android Studio
```

## Native permissions

### iOS — `ios/App/App/Info.plist` (for when iOS is added: `npx cap add ios`)
```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Ridgeloom uses your location to show your position on the route and nearby fuel, stays and help.</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Ridgeloom uses your location to keep your convoy and SOS position up to date on the road.</string>
<key>NSCameraUsageDescription</key>
<string>Ridgeloom uses the camera to scan permits and capture road and trip photos.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>Ridgeloom lets you attach photos from your library to trips and community posts.</string>
<key>NSPhotoLibraryAddUsageDescription</key>
<string>Ridgeloom saves trip photos and permit cards to your library.</string>
```
Network and Haptics need no iOS permission strings.

### Android — `android/app/src/main/AndroidManifest.xml`
Already set: fine and coarse location (GPS optional), camera (optional), network state and vibrate.
`READ_MEDIA_IMAGES` is left out on purpose: Google Play only allows it for apps whose core job is the photo library, and the system photo picker needs no permission.
Live ride with the screen off (P11.2): `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` and `POST_NOTIFICATIONS`, and the `RideLocationService` (not exported). No `ACCESS_BACKGROUND_LOCATION`.
Push (P11.3): the Firebase library adds `com.google.android.c2dm.permission.RECEIVE` and `WAKE_LOCK`; the manifest sets the default notification icon and channel.

## Notes
- Safe areas are handled in CSS (`.pt-safe`, `.pb-safe` in `src/index.css`); `index.html` sets `viewport-fit=cover` and the iOS config uses `contentInset: "never"`.
- Native OAuth and opening `/watch/…` or `/ride/join/…` links straight in the app need deep links (App Links); not set up yet.
