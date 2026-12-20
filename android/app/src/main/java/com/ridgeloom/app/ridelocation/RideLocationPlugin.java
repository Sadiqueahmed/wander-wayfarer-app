package com.ridgeloom.app.ridelocation;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;

import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * JS side of {@link RideLocationService} (P11.2). Used from src/lib/native/rideLocation.ts.
 *
 *   start({ title, text, intervalMs, minIntervalMs })  starts the service (asks for the
 *       notification permission first on Android 13+; sharing works either way)
 *   update({ intervalMs, minIntervalMs })               changes how often it asks for a fix
 *   stop()                                              ends it
 *   card({ title, text, lines, chip, progress, urgent }) redraws the notification as the
 *       live ride card (N4, built in src/lib/rideCard.ts); ignored when not running
 *
 * Events: "fix" { lat, lng, accuracy, t, speed, battery, charging },
 *         "availability" { available }, "stopped" { reason: "user" | "closed" | "error" },
 *         "sos" {} (the card's SOS button brought the app up: Ride Mode opens its SOS screen).
 *
 * start() rejects with code "denied" (no location permission) or "off" (location is off).
 * It never asks for location itself: Ride Mode already has it from the Geolocation plugin.
 */
@CapacitorPlugin(
    name = "RideLocation",
    permissions = { @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }) }
)
public class RideLocationPlugin extends Plugin implements RideLocationService.Listener {

    @Override
    public void load() {
        RideLocationService.listener = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (RideLocationService.listener == this) RideLocationService.listener = null;
        // The web app is going away; nothing would send the fixes.
        if (RideLocationService.isRunning()) sendToService(RideLocationService.ACTION_STOP, null);
    }

    @PluginMethod
    public void start(PluginCall call) {
        Context ctx = getContext();
        boolean fine = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean coarse = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!fine && !coarse) {
            call.reject("Location permission is not granted", "denied");
            return;
        }
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm != null && !LocationManagerCompat.isLocationEnabled(lm)) {
            call.reject("Location is turned off", "off");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getPermissionState("notifications") == PermissionState.PROMPT) {
            requestPermissionForAlias("notifications", call, "afterNotifications");
            return;
        }
        startService(call);
    }

    /** Whatever the answer: without it the notification is hidden, but sharing still works. */
    @PermissionCallback
    private void afterNotifications(PluginCall call) {
        startService(call);
    }

    private void startService(PluginCall call) {
        try {
            sendToService(RideLocationService.ACTION_START, call);
            JSObject ret = new JSObject();
            ret.put("notifications", Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || getPermissionState("notifications") == PermissionState.GRANTED);
            call.resolve(ret);
        } catch (Exception e) {
            // Android 12+ refuses to start a foreground service from the background.
            call.reject("Could not start background sharing", "unavailable", e);
        }
    }

    @PluginMethod
    public void update(PluginCall call) {
        if (RideLocationService.isRunning()) sendToService(RideLocationService.ACTION_UPDATE, call);
        call.resolve();
    }

    @PluginMethod
    public void card(PluginCall call) {
        if (!RideLocationService.isRunning()) {
            call.resolve();
            return;
        }
        Context ctx = getContext();
        Intent intent = new Intent(ctx, RideLocationService.class).setAction(RideLocationService.ACTION_CARD);
        intent.putExtra(RideLocationService.EXTRA_TITLE, call.getString("title", ""));
        intent.putExtra(RideLocationService.EXTRA_TEXT, call.getString("text", ""));
        JSArray lines = call.getArray("lines", new JSArray());
        java.util.ArrayList<String> list = new java.util.ArrayList<>();
        for (int i = 0; i < lines.length(); i++) {
            String line = lines.optString(i, null);
            if (line != null && !line.isEmpty()) list.add(line);
        }
        intent.putStringArrayListExtra(RideLocationService.EXTRA_LINES, list);
        String chip = call.getString("chip");
        if (chip != null) intent.putExtra(RideLocationService.EXTRA_CHIP, chip);
        JSObject progress = call.getObject("progress");
        if (progress != null && progress.has("max") && progress.has("value")) {
            intent.putExtra(RideLocationService.EXTRA_PROGRESS_MAX, progress.optInt("max", 0));
            intent.putExtra(RideLocationService.EXTRA_PROGRESS, progress.optInt("value", 0));
        }
        intent.putExtra(RideLocationService.EXTRA_URGENT, Boolean.TRUE.equals(call.getBoolean("urgent", false)));
        try {
            ctx.startService(intent);
        } catch (IllegalStateException e) {
            // In the background with the service gone: nothing to redraw.
        }
        call.resolve();
    }

    /** The card's SOS button: the app is in front now; tell Ride Mode (kept until it listens). */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent != null && RideLocationService.ACTION_OPEN_SOS.equals(intent.getAction())) {
            notifyListeners("sos", new JSObject(), true);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (RideLocationService.isRunning()) sendToService(RideLocationService.ACTION_STOP, null);
        call.resolve();
    }

    private void sendToService(String action, PluginCall call) {
        Context ctx = getContext();
        Intent intent = new Intent(ctx, RideLocationService.class).setAction(action);
        if (call != null) {
            String title = call.getString("title");
            String text = call.getString("text");
            if (title != null) intent.putExtra(RideLocationService.EXTRA_TITLE, title);
            if (text != null) intent.putExtra(RideLocationService.EXTRA_TEXT, text);
            Long interval = call.getLong("intervalMs");
            Long minInterval = call.getLong("minIntervalMs");
            if (interval != null) intent.putExtra(RideLocationService.EXTRA_INTERVAL, interval);
            if (minInterval != null) intent.putExtra(RideLocationService.EXTRA_MIN_INTERVAL, minInterval);
        }
        if (RideLocationService.ACTION_START.equals(action)) {
            ContextCompat.startForegroundService(ctx, intent);
        } else {
            try {
                ctx.startService(intent);
            } catch (IllegalStateException e) {
                // The service isn't running and the app is in the background: nothing to change.
            }
        }
    }

    // RideLocationService.Listener

    @Override
    public void onFix(Location location, int batteryPercent, boolean charging) {
        JSObject data = new JSObject();
        data.put("lat", location.getLatitude());
        data.put("lng", location.getLongitude());
        data.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : 999);
        data.put("t", location.getTime());
        data.put("speed", location.hasSpeed() ? location.getSpeed() : -1);
        data.put("battery", batteryPercent);
        data.put("charging", charging);
        notifyListeners("fix", data);
    }

    @Override
    public void onAvailability(boolean available) {
        JSObject data = new JSObject();
        data.put("available", available);
        notifyListeners("availability", data);
    }

    @Override
    public void onStopped(String reason) {
        JSObject data = new JSObject();
        data.put("reason", reason);
        notifyListeners("stopped", data);
    }
}
