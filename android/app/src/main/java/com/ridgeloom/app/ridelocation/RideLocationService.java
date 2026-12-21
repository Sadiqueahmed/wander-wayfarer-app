package com.ridgeloom.app.ridelocation;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.SystemClock;

import java.util.ArrayList;
import java.util.Collections;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationAvailability;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import com.ridgeloom.app.MainActivity;
import com.ridgeloom.app.R;

/**
 * Keeps the rider's location coming while the screen is off or another app
 * (Google Maps) is in front, during a live ride (P11.2).
 *
 * It's a foreground service of type "location" with an ongoing notification.
 * Because it is only ever started while Ride Mode is on screen, Android lets
 * it keep "while in use" location: the app never asks for background location
 * (ACCESS_BACKGROUND_LOCATION).
 *
 * Fixes go to {@link RideLocationPlugin}, which hands them to the web app; the
 * web app decides what to send to the group. Nothing is stored here.
 *
 * During a live ride the web app redraws the notification as the live ride
 * card (N4, ACTION_CARD): km to go, riders, next regroup point, next fuel and
 * the group's alerts, with a progress bar along the route. On Android 16 it
 * asks to be a Live Update (pinned at the top, with a status-bar chip). Its
 * SOS button only brings up Ride Mode's SOS screen: nothing is sent from the
 * notification, so a pocket press can't raise an alarm.
 *
 * RR4, phones that kill ride sharing: the web app reports each position that
 * reached the group ({@link #markSent}). If none has for STALL_MS while the
 * phone has signal, a watchdog here buzzes once with a warning notification,
 * since then something on the phone (battery saver, a frozen web view) is
 * stopping it. No signal (common in the hills) never warns: nothing the rider
 * can fix. And because a phone that kills the whole app leaves nothing
 * running to warn, the service also records that it is running
 * (SharedPreferences); {@link #takeInterrupted} tells Ride Mode next time it
 * opens that sharing was cut off, and when.
 */
public class RideLocationService extends Service {

    static final String ACTION_START = "com.ridgeloom.app.ridelocation.START";
    static final String ACTION_UPDATE = "com.ridgeloom.app.ridelocation.UPDATE";
    static final String ACTION_STOP = "com.ridgeloom.app.ridelocation.STOP";
    /** The "Stop sharing" button on the notification. */
    static final String ACTION_STOP_BY_USER = "com.ridgeloom.app.ridelocation.STOP_BY_USER";
    /** Redraw the notification as the live ride card (N4). */
    static final String ACTION_CARD = "com.ridgeloom.app.ridelocation.CARD";
    /** The card's SOS button: sent to MainActivity, heard by {@link RideLocationPlugin}. */
    static final String ACTION_OPEN_SOS = "com.ridgeloom.app.ridelocation.OPEN_SOS";

    static final String EXTRA_TITLE = "title";
    static final String EXTRA_TEXT = "text";
    static final String EXTRA_INTERVAL = "intervalMs";
    static final String EXTRA_MIN_INTERVAL = "minIntervalMs";
    static final String EXTRA_LINES = "lines";
    static final String EXTRA_CHIP = "chip";
    static final String EXTRA_PROGRESS = "progress";
    static final String EXTRA_PROGRESS_MAX = "progressMax";
    static final String EXTRA_URGENT = "urgent";

    private static final String CHANNEL_ID = "ride_sharing";
    private static final int NOTIFICATION_ID = 7106;

    /** RR4: the "your group can't see you" warning, on its own channel so it can buzz. */
    private static final String STALL_CHANNEL_ID = "ride_sharing_stalled";
    private static final int STALL_NOTIFICATION_ID = 7107;
    /** Nothing reached the group for this long, with signal: warn. */
    static final long STALL_MS = 5 * 60_000;
    private static final long WATCHDOG_EVERY_MS = 60_000;

    private static final String PREFS = "ride_sharing";
    private static final String PREF_ACTIVE = "active";
    private static final String PREF_LAST_SENT = "lastSentAt";
    /** Write the last-sent time at most this often (it's only for "stopped at 3:12"). */
    private static final long PERSIST_EVERY_MS = 60_000;

    /** Elapsed-realtime of the last position that reached the group (or the start). */
    private static volatile long lastSentElapsed = 0;
    private static volatile long lastSentWall = 0;
    private static volatile long lastPersistedWall = 0;

    /** What the plugin hears. Set while the plugin is loaded. */
    interface Listener {
        void onFix(Location location, int batteryPercent, boolean charging);

        void onAvailability(boolean available);

        void onStopped(String reason);
    }

    @Nullable
    static volatile Listener listener;

    private static volatile boolean running = false;

    static boolean isRunning() {
        return running;
    }

    private final Handler watchdog = new Handler(Looper.getMainLooper());
    private boolean stallWarned = false;
    private final Runnable watchdogTick = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            checkStall();
            watchdog.postDelayed(this, WATCHDOG_EVERY_MS);
        }
    };

    private FusedLocationProviderClient client;
    private long intervalMs = 10_000;
    private long minIntervalMs = 5_000;
    private boolean requesting = false;

    private final LocationCallback callback = new LocationCallback() {
        @Override
        public void onLocationResult(@NonNull LocationResult result) {
            Location location = result.getLastLocation();
            Listener l = listener;
            if (location == null || l == null) return;
            BatteryManager bm = (BatteryManager) getSystemService(Context.BATTERY_SERVICE);
            int battery = -1;
            boolean charging = false;
            if (bm != null) {
                battery = bm.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) charging = bm.isCharging();
            }
            l.onFix(location, battery, charging);
        }

        @Override
        public void onLocationAvailability(@NonNull LocationAvailability availability) {
            Listener l = listener;
            if (l != null) l.onAvailability(availability.isLocationAvailable());
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        client = LocationServices.getFusedLocationProviderClient(this);
    }

    @Override
    public int onStartCommand(@Nullable Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (intent == null || action == null) {
            // Restarted by the system with no ride to follow (the web app is gone): don't come back.
            stopEverything(null);
            return START_NOT_STICKY;
        }
        switch (action) {
            case ACTION_START:
                if (!goForeground(intent)) return START_NOT_STICKY;
                readIntervals(intent);
                requestUpdates();
                startWatchdog();
                break;
            case ACTION_CARD:
                if (running) showCard(intent);
                break;
            case ACTION_UPDATE:
                readIntervals(intent);
                if (running) requestUpdates();
                break;
            case ACTION_STOP_BY_USER:
                stopEverything("user");
                break;
            case ACTION_STOP:
            default:
                stopEverything(null);
                break;
        }
        return START_NOT_STICKY;
    }

    /** The app was swiped away: the web app that sends positions is gone, so stop saying we're sharing. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        stopEverything("closed");
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        removeUpdates();
        stopWatchdog();
        running = false;
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private boolean goForeground(Intent intent) {
        String title = intent.getStringExtra(EXTRA_TITLE);
        String text = intent.getStringExtra(EXTRA_TEXT);
        String t = title != null ? title : "Sharing your location with your group";
        String x = text != null ? text : "Your group can see where you are until you end or leave the ride.";
        Notification notification = builder(t, x, false).setStyle(new NotificationCompat.BigTextStyle().bigText(x)).build();
        try {
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0;
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type);
            running = true;
            return true;
        } catch (Exception e) {
            // No location permission (Android 14+ checks), or started from the background (Android 12+).
            stopEverything("error");
            return false;
        }
    }

    private void readIntervals(Intent intent) {
        intervalMs = Math.max(1_000, intent.getLongExtra(EXTRA_INTERVAL, intervalMs));
        minIntervalMs = Math.max(1_000, Math.min(intervalMs, intent.getLongExtra(EXTRA_MIN_INTERVAL, minIntervalMs)));
    }

    private void requestUpdates() {
        removeUpdates();
        // Always high accuracy: in the hills a network-only fix can be kilometres off, which
        // would break gap alerts. Battery is saved by asking less often instead (set from JS).
        LocationRequest request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, intervalMs)
            .setMinUpdateIntervalMillis(minIntervalMs)
            .setWaitForAccurateLocation(false)
            .build();
        try {
            client.requestLocationUpdates(request, callback, Looper.getMainLooper());
            requesting = true;
        } catch (SecurityException e) {
            // Location permission was taken away mid-ride.
            stopEverything("error");
        }
    }

    private void removeUpdates() {
        if (requesting && client != null) client.removeLocationUpdates(callback);
        requesting = false;
    }

    private void stopEverything(@Nullable String reason) {
        boolean wasRunning = running;
        removeUpdates();
        stopWatchdog();
        running = false;
        // Stopped on purpose (any reason): not an interruption.
        prefs(this).edit().putBoolean(PREF_ACTIVE, false).apply();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
        Listener l = listener;
        if (reason != null && l != null && (wasRunning || "error".equals(reason))) l.onStopped(reason);
    }

    /* ---- RR4: stalled sharing ------------------------------------ */

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /**
     * A position reached the group (called by the plugin for the web app).
     * Clears the warning if one is showing.
     */
    static void markSent(Context ctx) {
        lastSentElapsed = SystemClock.elapsedRealtime();
        long now = System.currentTimeMillis();
        lastSentWall = now;
        if (now - lastPersistedWall >= PERSIST_EVERY_MS) {
            lastPersistedWall = now;
            prefs(ctx).edit().putLong(PREF_LAST_SENT, now).apply();
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(STALL_NOTIFICATION_ID);
    }

    /**
     * Sharing was running and the app died without stopping it (the phone
     * killed it): the wall-clock time of the last position that got out, or
     * 0 if unknown. -1 when there was no interruption. Asking clears it.
     */
    static long takeInterrupted(Context ctx) {
        if (running) return -1;
        SharedPreferences p = prefs(ctx);
        if (!p.getBoolean(PREF_ACTIVE, false)) return -1;
        long at = p.getLong(PREF_LAST_SENT, 0);
        p.edit().putBoolean(PREF_ACTIVE, false).apply();
        return at;
    }

    private void startWatchdog() {
        long now = System.currentTimeMillis();
        // The start counts as "sent", so a ride isn't flagged before it's had a chance.
        lastSentElapsed = SystemClock.elapsedRealtime();
        lastSentWall = now;
        lastPersistedWall = now;
        stallWarned = false;
        prefs(this).edit().putBoolean(PREF_ACTIVE, true).putLong(PREF_LAST_SENT, now).apply();
        watchdog.removeCallbacks(watchdogTick);
        watchdog.postDelayed(watchdogTick, WATCHDOG_EVERY_MS);
    }

    private void stopWatchdog() {
        watchdog.removeCallbacks(watchdogTick);
        stallWarned = false;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(STALL_NOTIFICATION_ID);
    }

    private void checkStall() {
        long quiet = SystemClock.elapsedRealtime() - lastSentElapsed;
        if (quiet < STALL_MS) {
            stallWarned = false;
            return;
        }
        // One warning per stall, and only with signal: without it the group's
        // "last seen" already says why, and the rider can't do anything.
        if (stallWarned || !hasInternet()) return;
        stallWarned = true;
        showStallWarning(quiet);
    }

    private boolean hasInternet() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Network n = cm.getActiveNetwork();
            NetworkCapabilities c = n != null ? cm.getNetworkCapabilities(n) : null;
            return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        }
        android.net.NetworkInfo info = cm.getActiveNetworkInfo();
        return info != null && info.isConnected();
    }

    private void showStallWarning(long quietMs) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(STALL_CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(STALL_CHANNEL_ID, "Ride sharing stopped", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("When your group hasn't had your location for a while, though your phone has signal.");
            channel.enableVibration(true);
            nm.createNotificationChannel(channel);
        }
        int immutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
        Intent open = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 3, open, PendingIntent.FLAG_UPDATE_CURRENT | immutable);
        long min = Math.max(1, quietMs / 60_000);
        String text = "Nothing has reached your group for " + min + " min. Open Ridgeloom to keep sharing.";
        Notification n = new NotificationCompat.Builder(this, STALL_CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle("Your group can't see you")
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openPi)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setColor(getColor(R.color.ride_card_alert))
            .build();
        nm.notify(STALL_NOTIFICATION_ID, n);
    }

    /** The live ride card (N4): the web app's words, drawn over the same notification. */
    private void showCard(Intent intent) {
        String title = intent.getStringExtra(EXTRA_TITLE);
        String text = intent.getStringExtra(EXTRA_TEXT);
        if (title == null || title.isEmpty() || text == null) return;
        ArrayList<String> lines = intent.getStringArrayListExtra(EXTRA_LINES);
        String chip = intent.getStringExtra(EXTRA_CHIP);
        int max = intent.getIntExtra(EXTRA_PROGRESS_MAX, 0);
        int value = Math.max(0, Math.min(max, intent.getIntExtra(EXTRA_PROGRESS, 0)));
        boolean urgent = intent.getBooleanExtra(EXTRA_URGENT, false);

        // Expanded: every line. The last one says why the card is there at all.
        StringBuilder big = new StringBuilder();
        if (lines != null) for (String l : lines) big.append(big.length() > 0 ? "\n" : "").append(l);
        if (big.length() == 0) big.append(text);
        big.append("\nSharing your location with your group.");

        NotificationCompat.Builder b = builder(title, text, urgent);
        if (Build.VERSION.SDK_INT >= 36 && max > 0) {
            // Android 16: the progress bar is the card's own style, which a Live Update allows.
            b.setStyle(new NotificationCompat.ProgressStyle()
                .setProgressSegments(Collections.singletonList(
                    new NotificationCompat.ProgressStyle.Segment(max).setColor(getColor(urgent ? R.color.ride_card_alert : R.color.ride_card_progress))))
                .setStyledByProgress(true)
                .setProgress(value));
            b.setSubText(lines != null && lines.size() > 1 ? lines.get(1) : null);
        } else {
            b.setStyle(new NotificationCompat.BigTextStyle().bigText(big.toString()));
            if (max > 0) b.setProgress(max, value, false);
        }
        if (chip != null && !chip.isEmpty()) b.setShortCriticalText(chip);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIFICATION_ID, b.build());
    }

    private NotificationCompat.Builder builder(String title, String text, boolean urgent) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Live ride sharing", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Shown while your location is shared with your ride group and family: the live ride card.");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }
        int immutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;

        // Tapping the notification brings the app (Ride Mode) back.
        Intent open = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | immutable);

        // SOS brings Ride Mode up with its SOS screen open; the rider still has to send it there.
        Intent sos = new Intent(this, MainActivity.class)
            .setAction(ACTION_OPEN_SOS)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent sosPi = PendingIntent.getActivity(this, 2, sos, PendingIntent.FLAG_UPDATE_CURRENT | immutable);

        Intent stop = new Intent(this, RideLocationService.class).setAction(ACTION_STOP_BY_USER);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_UPDATE_CURRENT | immutable);

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle(title)
            .setContentText(text)
            .setContentIntent(openPi)
            .addAction(0, "SOS", sosPi)
            .addAction(0, "Stop sharing", stopPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(false)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            // Android 16: pinned at the top as a Live Update, with the chip in the status bar.
            .setRequestPromotedOngoing(true);
        if (urgent) b.setColor(getColor(R.color.ride_card_alert));
        return b;
    }
}
