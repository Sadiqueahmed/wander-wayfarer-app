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
| `platform.ts`: `isNative`, `publicOrigin` | links that leave the phone use the public site (the page itself is `https://localhost`) | the page's own origin |

Also in the app:
- Ride Mode keeps the screen on with the keep-awake plugin (the WebView has no Wake Lock API).
- No service worker: the app's files ship inside it, and a cached copy could outlive an app update.
- Google and Facebook sign-in are hidden: Google refuses sign-in inside a WebView, and the app needs deep links before OAuth can return to it. Email sign-in works; the confirmation email links to the website.
- Photo inputs (`<input type="file">`) open the camera or the system photo picker through Capacitor's WebView, so the Camera plugin isn't called from code yet.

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
Background location is P11.2.

## Notes
- Safe areas are handled in CSS (`.pt-safe`, `.pb-safe` in `src/index.css`); `index.html` sets `viewport-fit=cover` and the iOS config uses `contentInset: "never"`.
- Native OAuth and opening `/watch/…` or `/ride/join/…` links straight in the app need deep links (App Links); not set up yet.
