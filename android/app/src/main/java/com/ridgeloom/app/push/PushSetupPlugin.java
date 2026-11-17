package com.ridgeloom.app.push;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Whether this build has Firebase set up (P11.3). Used from src/lib/native/push.ts.
 *
 * The push plugin's register() crashes the app when Firebase isn't configured, so the
 * web app asks first. The google-services Gradle plugin writes the `google_app_id`
 * string resource only when android/app/google-services.json is present.
 *
 *   isConfigured()  ->  { configured: boolean }
 */
@CapacitorPlugin(name = "PushSetup")
public class PushSetupPlugin extends Plugin {

    @PluginMethod
    public void isConfigured(PluginCall call) {
        int id = getContext().getResources().getIdentifier("google_app_id", "string", getContext().getPackageName());
        JSObject ret = new JSObject();
        ret.put("configured", id != 0);
        call.resolve(ret);
    }
}
