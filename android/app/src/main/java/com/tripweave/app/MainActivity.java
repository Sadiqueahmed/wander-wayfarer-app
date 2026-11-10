package com.tripweave.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.tripweave.app.push.PushSetupPlugin;
import com.tripweave.app.ridelocation.RideLocationPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own plugins must be registered before the bridge starts.
        registerPlugin(RideLocationPlugin.class);
        registerPlugin(PushSetupPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
