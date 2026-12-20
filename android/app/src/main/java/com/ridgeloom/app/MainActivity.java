package com.ridgeloom.app;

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
    }
}
