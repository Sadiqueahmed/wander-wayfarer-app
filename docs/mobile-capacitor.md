# TripWeave Native Shell (Capacitor 8)

Config: `capacitor.config.ts` — App ID `com.tripweave.app`, name `TripWeave`, web assets `dist/`.
Installed plugins: `@capacitor/geolocation`, `@capacitor/camera`, `@capacitor/network`, `@capacitor/haptics`.

## First-time platform setup
Requires Xcode (iOS) and/or Android Studio (Android).

```bash
npm run build
npx cap add ios        # creates ios/
npx cap add android    # creates android/
```

Then add the permission entries below.

## Day-to-day
```bash
npm run cap:sync       # vite build + copy dist/ and plugins into native projects
npm run cap:ios        # open in Xcode
npm run cap:android    # open in Android Studio
```

## Native permissions

### iOS — `ios/App/App/Info.plist`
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

### Android — `android/app/src/main/AndroidManifest.xml` (inside `<manifest>`)
```xml
<!-- Geolocation -->
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-feature android:name="android.hardware.location.gps" android:required="false" />
<!-- Camera -->
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />
<!-- Network -->
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<!-- Haptics -->
<uses-permission android:name="android.permission.VIBRATE" />
```
`INTERNET` is already present in the Capacitor template.

## Notes
- Safe areas are handled in CSS (`.pt-safe`, `.pb-safe` in `src/index.css`); `index.html` sets `viewport-fit=cover` and the iOS config uses `contentInset: "never"`.
- Supabase auth redirects use `window.location.origin`; for native OAuth / email links a custom URL scheme (deep link) will need to be added later.
