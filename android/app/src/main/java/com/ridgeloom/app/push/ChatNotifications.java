package com.ridgeloom.app.push;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.app.RemoteInput;
import androidx.core.graphics.drawable.IconCompat;

import com.ridgeloom.app.R;

import java.util.HashMap;
import java.util.Map;

/**
 * N3b: one notification per chat, like a messenger's.
 *
 *  - MessagingStyle: each new message is added to the chat's notification (tag
 *    "chat-<conversation>"), so the shade shows the last few lines with who said
 *    them, the sender's photo beside their lines, and the group's name for a group.
 *  - Reply: type in the shade; ChatActionReceiver sends it through the push-action
 *    function with the signed token from the push, then adds "You: …" here.
 *  - Mark as read: the same, then the notification goes away.
 *
 * The push's data is kept in the notification's extras ("rl_chat"), so the
 * receiver can rebuild it after a reply without the app running.
 */
final class ChatNotifications {

    private static final String TAG = "RidgeloomPush";
    private static final String EXTRA_DATA = "rl_chat";
    static final String KEY_REPLY = "reply_text";
    static final String ACTION_REPLY = "com.ridgeloom.app.push.REPLY";
    static final String ACTION_READ = "com.ridgeloom.app.push.MARK_READ";

    private ChatNotifications() {}

    static String tag(String conv) {
        return "chat-" + conv;
    }

    private static Person me() {
        return new Person.Builder().setKey("me").setName("You").build();
    }

    /** The chat's notification now in the shade, if any. */
    private static Notification active(Context ctx, String conv) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return null;
        String t = tag(conv);
        for (StatusBarNotification s : nm.getActiveNotifications()) {
            if (t.equals(s.getTag())) return s.getNotification();
        }
        return null;
    }

    /** The lines already shown for this chat, or a fresh conversation. */
    private static NotificationCompat.MessagingStyle styleFor(Context ctx, String conv) {
        Notification n = active(ctx, conv);
        NotificationCompat.MessagingStyle style = n != null ? NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(n) : null;
        return style != null ? style : new NotificationCompat.MessagingStyle(me());
    }

    private static Map<String, String> savedData(Context ctx, String conv) {
        Notification n = active(ctx, conv);
        Bundle b = n != null ? n.extras.getBundle(EXTRA_DATA) : null;
        Map<String, String> out = new HashMap<>();
        if (b != null) for (String k : b.keySet()) out.put(k, b.getString(k));
        return out;
    }

    /** A new message from someone else. */
    static void show(Context ctx, String messageId, Map<String, String> data, boolean withPictures) {
        String conv = data.get("conv");
        String text = nonEmpty(data.get("text"), nonEmpty(data.get("body"), "New message"));
        String sender = nonEmpty(data.get("sender"), "A rider");
        long ts = parseLong(data.get("ts"), System.currentTimeMillis());

        Person.Builder pb = new Person.Builder().setName(sender).setKey(nonEmpty(data.get("senderId"), sender));
        Bitmap avatar = withPictures ? RichNotifications.fetch(data.get("avatar"), 192) : null;
        if (avatar != null) pb.setIcon(IconCompat.createWithBitmap(RichNotifications.round(avatar)));

        NotificationCompat.MessagingStyle style = styleFor(ctx, conv);
        style.addMessage(text, ts, pb.build());
        post(ctx, messageId, data, style, false);
    }

    /** After the rider replied from the shade: their line, or a note that it didn't go. */
    static void addMine(Context ctx, String conv, String text, boolean sent) {
        Map<String, String> data = savedData(ctx, conv);
        if (data.isEmpty()) return; // swiped away meanwhile
        NotificationCompat.MessagingStyle style = styleFor(ctx, conv);
        style.addMessage(sent ? text : "Not sent: " + text + ". Tap to open the chat", System.currentTimeMillis(), (Person) null);
        post(ctx, null, data, style, true);
    }

    /** Puts the chat's notification back as it was (after an empty reply). */
    static void refresh(Context ctx, String conv) {
        Map<String, String> data = savedData(ctx, conv);
        if (data.isEmpty()) return;
        post(ctx, null, data, styleFor(ctx, conv), true);
    }

    static void cancel(Context ctx, String conv) {
        NotificationManagerCompat.from(ctx).cancel(tag(conv), 0);
    }

    private static void post(Context ctx, String messageId, Map<String, String> data, NotificationCompat.MessagingStyle style, boolean silently) {
        String conv = data.get("conv");
        String group = data.get("group");
        String channel = RichNotifications.channel(ctx, nonEmpty(data.get("channel"), "messages"));
        String t = tag(conv);

        if (group != null && !group.trim().isEmpty()) {
            style.setConversationTitle(group);
            style.setGroupConversation(true);
        } else {
            style.setGroupConversation(false);
        }

        Bundle keep = new Bundle();
        for (Map.Entry<String, String> e : data.entrySet()) {
            // The photo link isn't needed again; everything else is, to rebuild after a reply.
            if (!"avatar".equals(e.getKey()) && !"image".equals(e.getKey())) keep.putString(e.getKey(), e.getValue());
        }

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setColor(RichNotifications.color(data.get("color")))
            .setStyle(style)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority("quiet".equals(channel) ? NotificationCompat.PRIORITY_LOW : NotificationCompat.PRIORITY_HIGH)
            .setSilent("quiet".equals(channel))
            .setOnlyAlertOnce(silently)
            .setAutoCancel(true)
            .setShowWhen(true)
            .setGroup("rl-chat-" + conv)
            .addExtras(wrap(keep))
            .setContentIntent(RichNotifications.tapIntent(ctx, messageId != null ? messageId : "chat-" + conv + "-" + System.currentTimeMillis(), data, t));

        String token = data.get("reply");
        if (token != null && !token.isEmpty()) {
            RemoteInput input = new RemoteInput.Builder(KEY_REPLY).setLabel("Reply").build();
            NotificationCompat.Action reply = new NotificationCompat.Action.Builder(
                    R.drawable.ic_stat_ride, "Reply", actionIntent(ctx, ACTION_REPLY, conv, token, true))
                .addRemoteInput(input)
                .setAllowGeneratedReplies(true)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setShowsUserInterface(false)
                .build();
            NotificationCompat.Action read = new NotificationCompat.Action.Builder(
                    R.drawable.ic_stat_ride, "Mark as read", actionIntent(ctx, ACTION_READ, conv, token, false))
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
                .setShowsUserInterface(false)
                .build();
            b.addAction(reply).addAction(read);
        }

        try {
            NotificationManagerCompat.from(ctx).notify(t, 0, b.build());
        } catch (SecurityException e) {
            Log.w(TAG, "notifications not allowed", e);
        }
    }

    private static Bundle wrap(Bundle data) {
        Bundle b = new Bundle();
        b.putBundle(EXTRA_DATA, data);
        return b;
    }

    private static PendingIntent actionIntent(Context ctx, String action, String conv, String token, boolean mutable) {
        Intent i = new Intent(ctx, ChatActionReceiver.class).setAction(action);
        i.putExtra("conv", conv);
        i.putExtra("token", token);
        // The reply's text is added by the system, so that one must be mutable.
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (mutable ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE);
        return PendingIntent.getBroadcast(ctx, (action + conv).hashCode(), i, flags);
    }

    private static String nonEmpty(String s, String fallback) {
        return s != null && !s.trim().isEmpty() ? s : fallback;
    }

    private static long parseLong(String s, long fallback) {
        try {
            return s != null ? Long.parseLong(s) : fallback;
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
