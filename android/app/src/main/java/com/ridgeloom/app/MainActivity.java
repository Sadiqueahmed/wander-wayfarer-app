package com.ridgeloom.app;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.ridgeloom.app.push.PushSetupPlugin;
import com.ridgeloom.app.ridelocation.RideLocationPlugin;

public class MainActivity extends BridgeActivity {
    /** On screen right now: a push then shows inside the app, not in the tray (N3). */
    private static volatile boolean visible = false;

    public static boolean isVisible() {
        return visible;
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugins must be registered before the bridge starts.
        registerPlugin(RideLocationPlugin.class);
        registerPlugin(PushSetupPlugin.class);
        super.onCreate(savedInstanceState);
        crashForTest();
    }

    /**
     * RR2 check, debug builds only: start the app with
     *   adb shell am start -n com.ridgeloom.app/.MainActivity --ez sentry_test_crash true
     * and it crashes on purpose; the report goes out on the next open.
     */
    private void crashForTest() {
        boolean debuggable = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (debuggable && getIntent() != null && getIntent().getBooleanExtra("sentry_test_crash", false)) {
            throw new RuntimeException("Ridgeloom native test crash (RR2)");
        }
    }
}
