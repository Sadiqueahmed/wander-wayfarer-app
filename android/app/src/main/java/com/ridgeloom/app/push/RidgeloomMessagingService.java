package com.ridgeloom.app.push;

import android.util.Log;

import androidx.annotation.NonNull;

import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import com.ridgeloom.app.MainActivity;

import java.util.Map;

/**
 * Takes every FCM message for the app (N3). Replaces the push plugin's own
 * MessagingService (removed in AndroidManifest.xml) and passes on to it what it
 * used to get, so tokens and the JS listeners in src/lib/native/push.ts work as before.
 *
 *  - A rich push (data-only, `rl` = "1", from supabase/functions/_shared/fcmMessage.ts)
 *    with the app not on screen: RichNotifications builds it (photo, big picture,
 *    group summary). This runs without the WebView, so it works with the app closed.
 *  - Anything else, or the app on screen: handed to the plugin. Plain pushes (SOS,
 *    ride alerts) are shown by Android's FCM code before this is ever called.
 */
public class RidgeloomMessagingService extends FirebaseMessagingService {

    private static final String TAG = "RidgeloomPush";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        super.onMessageReceived(message);
        Map<String, String> data = message.getData();
        if (!"1".equals(data.get("rl")) || MainActivity.isVisible()) {
            PushNotificationsPlugin.sendRemoteMessage(message);
            return;
        }
        try {
            RichNotifications.show(this, message.getMessageId(), data, true);
        } catch (Throwable t) {
            // A bad photo must never cost the rider the notification: show it without pictures.
            Log.w(TAG, "rich notification failed, showing it plain", t);
            try {
                RichNotifications.show(this, message.getMessageId(), data, false);
            } catch (Throwable t2) {
                Log.e(TAG, "could not show notification", t2);
            }
        }
    }

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }
}
