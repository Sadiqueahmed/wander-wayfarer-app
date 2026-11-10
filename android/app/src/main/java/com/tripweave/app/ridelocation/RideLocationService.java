package com.tripweave.app.ridelocation;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.os.BatteryManager;
import android.os.Build;
import android.os.IBinder;
import android.os.Looper;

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

import com.tripweave.app.MainActivity;
import com.tripweave.app.R;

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
 */
public class RideLocationService extends Service {

    static final String ACTION_START = "com.tripweave.app.ridelocation.START";
    static final String ACTION_UPDATE = "com.tripweave.app.ridelocation.UPDATE";
    static final String ACTION_STOP = "com.tripweave.app.ridelocation.STOP";
    /** The "Stop sharing" button on the notification. */
    static final String ACTION_STOP_BY_USER = "com.tripweave.app.ridelocation.STOP_BY_USER";

    static final String EXTRA_TITLE = "title";
    static final String EXTRA_TEXT = "text";
    static final String EXTRA_INTERVAL = "intervalMs";
    static final String EXTRA_MIN_INTERVAL = "minIntervalMs";

    private static final String CHANNEL_ID = "ride_sharing";
    private static final int NOTIFICATION_ID = 7106;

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
        Notification notification = buildNotification(
            title != null ? title : "Sharing your location with your group",
            text != null ? text : "Your group can see where you are until you end or leave the ride."
        );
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
        running = false;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
        Listener l = listener;
        if (reason != null && l != null && (wasRunning || "error".equals(reason))) l.onStopped(reason);
    }

    private Notification buildNotification(String title, String text) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Live ride sharing", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Shown while your location is shared with your ride group and family.");
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }
        int immutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;

        // Tapping the notification brings the app (Ride Mode) back.
        Intent open = new Intent(this, MainActivity.class)
            .setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | immutable);

        Intent stop = new Intent(this, RideLocationService.class).setAction(ACTION_STOP_BY_USER);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_UPDATE_CURRENT | immutable);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setContentIntent(openPi)
            .addAction(0, "Stop sharing", stopPi)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build();
    }
}
