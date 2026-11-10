# TripWeave Native Shell (Capacitor 8)

Config: `capacitor.config.ts` — App ID `com.tripweave.app`, name `TripWeave`, web assets `dist/`.
Installed plugins: `@capacitor/geolocation`, `@capacitor/camera`, `@capacitor/network`, `@capacitor/haptics`, `@capacitor-community/keep-awake`.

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
| `platform.ts`: `isNative`, `publicOrigin` | links that leave the phone use the public site (the page itself is `https://localhost`) | the page's own origin |

Also in the app:
- Ride Mode keeps the screen on with the keep-awake plugin (the WebView has no Wake Lock API).
- No service worker: the app's files ship inside it, and a cached copy could outlive an app update.
- Google and Facebook sign-in are hidden: Google refuses sign-in inside a WebView, and the app needs deep links before OAuth can return to it. Email sign-in works; the confirmation email links to the website.
- Photo inputs (`<input type="file">`) open the camera or the system photo picker through Capacitor's WebView, so the Camera plugin isn't called from code yet.

## Sharing with the screen off (P11.2)
During a live ride (Ride together, which also feeds Tell home), Ride Mode in the app gets its fixes from `RideLocationService`, a foreground service of type `location` in `android/app/src/main/java/com/tripweave/app/ridelocation/`. The web app still decides what the group gets (`useLivePublisher`).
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
<string>TripWeave uses your location to show your position on the route and nearby fuel, stays and help.</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>TripWeave uses your location to keep your convoy and SOS position up to date on the road.</string>
<key>NSCameraUsageDescription</key>
<string>TripWeave uses the camera to scan permits and capture road and trip photos.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>TripWeave lets you attach photos from your library to trips and community posts.</string>
<key>NSPhotoLibraryAddUsageDescription</key>
<string>TripWeave saves trip photos and permit cards to your library.</string>
```
Network and Haptics need no iOS permission strings.

### Android — `android/app/src/main/AndroidManifest.xml`
Already set: fine and coarse location (GPS optional), camera (optional), network state and vibrate.
`READ_MEDIA_IMAGES` is left out on purpose: Google Play only allows it for apps whose core job is the photo library, and the system photo picker needs no permission.
Live ride with the screen off (P11.2): `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` and `POST_NOTIFICATIONS`, and the `RideLocationService` (not exported). No `ACCESS_BACKGROUND_LOCATION`.

## Notes
- Safe areas are handled in CSS (`.pt-safe`, `.pb-safe` in `src/index.css`); `index.html` sets `viewport-fit=cover` and the iOS config uses `contentInset: "never"`.
- Native OAuth and opening `/watch/…` or `/ride/join/…` links straight in the app need deep links (App Links); not set up yet.
