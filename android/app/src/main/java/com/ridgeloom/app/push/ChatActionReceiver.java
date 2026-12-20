package com.ridgeloom.app.push;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

import androidx.core.app.RemoteInput;

import com.ridgeloom.app.R;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * N3b: Reply and Mark as read, pressed in a message notification
 * (ChatNotifications). Works with the app closed: it posts the push's signed
 * token to the push-action function, which acts as that rider on that one chat.
 * Not exported: only our own notifications can call it.
 */
public class ChatActionReceiver extends BroadcastReceiver {

    private static final String TAG = "RidgeloomPush";
    private static final int TIMEOUT_MS = 10_000;

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        String conv = intent.getStringExtra("conv");
        String token = intent.getStringExtra("token");
        if (conv == null || token == null) return;

        final boolean reply = ChatNotifications.ACTION_REPLY.equals(action);
        if (!reply && !ChatNotifications.ACTION_READ.equals(action)) return;

        String typed = null;
        if (reply) {
            Bundle results = RemoteInput.getResultsFromIntent(intent);
            CharSequence cs = results != null ? results.getCharSequence(ChatNotifications.KEY_REPLY) : null;
            typed = cs != null ? cs.toString().trim() : "";
            if (typed.isEmpty()) {
                // Nothing typed: put the notification back as it was (stops the spinner).
                ChatNotifications.refresh(context, conv);
                return;
            }
        } else {
            // Gone at once; the server catches up in the background.
            ChatNotifications.cancel(context, conv);
        }

        final String text = typed;
        final Context app = context.getApplicationContext();
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                boolean ok = post(app, token, reply ? "reply" : "read", text);
                if (reply) ChatNotifications.addMine(app, conv, text, ok);
            } catch (Throwable t) {
                Log.w(TAG, "push action failed", t);
                if (reply) ChatNotifications.addMine(app, conv, text, false);
            } finally {
                pending.finish();
            }
        }, "rl-push-action").start();
    }

    private static boolean post(Context ctx, String token, String action, String text) throws Exception {
        JSONObject body = new JSONObject();
        body.put("token", token);
        body.put("action", action);
        if (text != null) body.put("text", text);
        byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);

        HttpURLConnection conn = (HttpURLConnection) new URL(ctx.getString(R.string.push_action_url)).openConnection();
        try {
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(TIMEOUT_MS);
            conn.setRequestMethod("POST");
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            try (OutputStream out = conn.getOutputStream()) {
                out.write(bytes);
            }
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) Log.w(TAG, "push action " + action + " answered " + code);
            return code >= 200 && code < 300;
        } finally {
            conn.disconnect();
        }
    }
}
