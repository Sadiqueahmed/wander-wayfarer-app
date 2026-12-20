package com.ridgeloom.app;

import android.app.Application;
import android.content.pm.ApplicationInfo;

import io.sentry.Sentry;
import io.sentry.android.core.SentryAndroid;

/**
 * Crash reports for the app's own Java code (RR2): the push receiver, the ride location
 * service and plugin, the live ride card. Web errors inside the WebView still go through
 * @sentry/react (src/lib/telemetry/sentry.ts); both land in the same Sentry project.
 *
 * Started here, not in MainActivity, because a push or the ride service can start the
 * process without any screen.
 *
 * Privacy matches the website (/privacy, "Crash reports"): what broke, the phone model
 * and the app version. No user and no device id (not even Sentry's random install ids), no IP, no
 * screenshots or view tree, no tap breadcrumbs, no performance tracing.
 *
 * Off when the build has no DSN (R.string.sentry_dsn is empty).
 */
public class RidgeloomApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        String dsn = getString(R.string.sentry_dsn);
        if (dsn.isEmpty()) return;
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        SentryAndroid.init(this, options -> {
            options.setDsn(dsn);
            // Release is packageName@versionName+versionCode, e.g. com.ridgeloom.app@1.0.0+1.
            options.setEnvironment(debuggable ? "android-dev" : "android");
            options.setSendDefaultPii(false);
            options.setAttachScreenshot(false);
            options.setAttachViewHierarchy(false);
            options.setEnableUserInteractionBreadcrumbs(false);
            options.setEnableUserInteractionTracing(false);
            options.setTracesSampleRate(null);
            options.setBeforeSend((event, hint) -> {
                event.setUser(null);
                // Sentry's random per-install id would still tie reports to one phone.
                if (event.getContexts().getDevice() != null) event.getContexts().getDevice().setId(null);
                return event;
            });
        });
        Sentry.setTag("platform", "android-native");
    }
}
