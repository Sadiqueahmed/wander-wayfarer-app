package com.ridgeloom.app.ridelocation;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;

import androidx.core.content.ContextCompat;
import androidx.core.location.LocationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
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
 * RR4, phones that kill ride sharing:
 *   sent()                  a position reached the group (feeds the service's stall watchdog)
 *   interrupted()           { interrupted, at }: sharing was cut off by the phone last time
 *   batteryHelp()           { exempt, manufacturer, brand }
 *   askBatteryExemption()   Android's own "let this app run in the background?" dialog, once;
 *                           resolves { exempt } when the rider answers
 *   openBatterySettings()   { opened: "autostart" | "app" }: the phone maker's autostart /
 *                           background screen when we know it, else the app's settings page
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

    /* ---- RR4: phones that kill ride sharing ---------------------- */

    @PluginMethod
    public void sent(PluginCall call) {
        RideLocationService.markSent(getContext());
        call.resolve();
    }

    @PluginMethod
    public void interrupted(PluginCall call) {
        long at = RideLocationService.takeInterrupted(getContext());
        JSObject ret = new JSObject();
        ret.put("interrupted", at >= 0);
        ret.put("at", Math.max(0, at));
        call.resolve(ret);
    }

    private boolean isExempt() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }

    @PluginMethod
    public void batteryHelp(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("exempt", isExempt());
        ret.put("manufacturer", Build.MANUFACTURER != null ? Build.MANUFACTURER : "");
        ret.put("brand", Build.BRAND != null ? Build.BRAND : "");
        call.resolve(ret);
    }

    /**
     * Android's own dialog. Ride sharing for a group's safety is the kind of
     * use Play allows it for (a foreground location service the rider started).
     * If the phone has no such dialog, the battery settings list opens instead.
     */
    @PluginMethod
    public void askBatteryExemption(PluginCall call) {
        if (isExempt()) {
            JSObject ret = new JSObject();
            ret.put("exempt", true);
            call.resolve(ret);
            return;
        }
        Intent ask = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
            .setData(Uri.parse("package:" + getContext().getPackageName()));
        try {
            startActivityForResult(call, ask, "afterBatteryAsk");
        } catch (ActivityNotFoundException e) {
            try {
                startActivityForResult(call, new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), "afterBatteryAsk");
            } catch (ActivityNotFoundException e2) {
                JSObject ret = new JSObject();
                ret.put("exempt", false);
                call.resolve(ret);
            }
        }
    }

    @ActivityCallback
    private void afterBatteryAsk(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject ret = new JSObject();
        ret.put("exempt", isExempt());
        call.resolve(ret);
    }

    /** Known autostart / background screens, by phone maker. Tried in order; most aren't on a given phone. */
    private static final String[][] AUTOSTART = {
        { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
        { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
        { "com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity" },
        { "com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity" },
        { "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity" },
        { "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity" },
        { "com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager" },
        { "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
        { "com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity" },
        { "com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
        { "com.oneplus.security", "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity" },
        { "com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity" },
    };

    @PluginMethod
    public void openBatterySettings(PluginCall call) {
        JSObject ret = new JSObject();
        Context ctx = getContext();
        for (String[] c : AUTOSTART) {
            Intent i = new Intent().setComponent(new ComponentName(c[0], c[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                ctx.startActivity(i);
                ret.put("opened", "autostart");
                call.resolve(ret);
                return;
            } catch (ActivityNotFoundException | SecurityException e) {
                // Not this phone, or not open to other apps: try the next.
            }
        }
        Intent app = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
            .setData(Uri.parse("package:" + ctx.getPackageName()))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            ctx.startActivity(app);
            ret.put("opened", "app");
        } catch (ActivityNotFoundException e) {
            ret.put("opened", "none");
        }
        call.resolve(ret);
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
