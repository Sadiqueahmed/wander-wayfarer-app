package com.ridgeloom.app.push;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Shader;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

import com.ridgeloom.app.MainActivity;
import com.ridgeloom.app.R;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Builds a rich push (N3) from its data: title, body, channel, url, tag, count,
 * color, and optional avatar / image links.
 *
 *  - avatar: the sender's photo, round, as the large icon (Instagram / Snapchat look).
 *  - image: a big picture when the notification is opened out (a post's photo).
 *  - Notifications of one channel are grouped, with an InboxStyle summary listing
 *    the latest few ("3 new" under Community).
 *  - The tap opens the app the way an FCM notification does: the intent carries
 *    `google.message_id` and the data, so the push plugin fires
 *    pushNotificationActionPerformed and src/lib/native/push.ts opens the url.
 */
final class RichNotifications {

    private static final String TAG = "RidgeloomPush";
    private static final int TIMEOUT_MS = 4000;
    private static final int MAX_BYTES = 3 * 1024 * 1024;
    private static final String SUMMARY_TAG = "rl-summary";
    private static final int SUMMARY_LINES = 5;

    private static final String EXTRA_DATA = "rl_push";

    private RichNotifications() {}

    /** N3b-2: puts a notification back after its button was pressed, saying what happened, without the button. */
    static void showResult(Context ctx, String tag, String message) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (StatusBarNotification s : nm.getActiveNotifications()) {
            if (!tag.equals(s.getTag())) continue;
            android.os.Bundle kept = s.getNotification().extras.getBundle(EXTRA_DATA);
            if (kept == null) return;
            java.util.Map<String, String> data = new java.util.HashMap<>();
            for (String k : kept.keySet()) data.put(k, kept.getString(k));
            data.remove("act");
            data.remove("actLabel");
            data.remove("actToken");
            data.put("body", message);
            data.put("silent", "1");
            show(ctx, null, data, true);
            return;
        }
    }

    /** The channels the app makes in src/lib/native/push.ts, in case a push comes before the app first opened. */
    private static String[] channelInfo(String id) {
        switch (id) {
            case "messages": return new String[] { "Messages", "New messages in your chats and groups", "4" };
            case "rides": return new String[] { "Rides and convoys", "Ride joins, club events, convoys going live", "4" };
            case "community": return new String[] { "Community", "Replies, mentions, friend requests, clubs", "3" };
            case "listings": return new String[] { "Your listings", "Enquiries and reviews for stays you host", "3" };
            case "ride_ideas": return new String[] { "Ride ideas", "Festivals, open roads and rides worth planning", "2" };
            case "quiet": return new String[] { "During quiet hours", "Arrives without sound while your quiet hours are on", "2" };
            case "updates": return new String[] { "Replies and updates", "Comments, mentions, ride joins, club events and convoys", "3" };
            default: return null;
        }
    }

    /** The channel to post on: the one asked for if we know it, made if it's missing. */
    static String channel(Context ctx, String asked) {
        String id = asked != null && channelInfo(asked) != null ? asked : "updates";
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = ctx.getSystemService(NotificationManager.class);
            if (nm != null && nm.getNotificationChannel(id) == null) {
                String[] info = channelInfo(id);
                NotificationChannel c = new NotificationChannel(id, info[0], Integer.parseInt(info[2]));
                c.setDescription(info[1]);
                if ("quiet".equals(id)) {
                    c.setSound(null, null);
                    c.enableVibration(false);
                }
                nm.createNotificationChannel(c);
            }
        }
        return id;
    }

    static int color(String hex) {
        try {
            return Color.parseColor(hex != null ? hex : "#F59E0B");
        } catch (IllegalArgumentException e) {
            return Color.parseColor("#F59E0B");
        }
    }

    static PendingIntent tapIntent(Context ctx, String messageId, Map<String, String> data, String key) {
        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        // What the push plugin looks for (PushNotificationsPlugin.handleOnNewIntent).
        intent.putExtra("google.message_id", messageId);
        for (String k : new String[] { "url", "id", "type", "tag" }) {
            String v = data.get(k);
            if (v != null) intent.putExtra(k, v);
        }
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getActivity(ctx, key.hashCode(), intent, flags);
    }

    static void show(Context ctx, String messageId, Map<String, String> data, boolean withPictures) {
        if (Build.VERSION.SDK_INT >= 33 && !NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return;
        // N3b: a chat message is a conversation notification with Reply.
        if ("msg".equals(data.get("kind")) && data.get("conv") != null) {
            ChatNotifications.show(ctx, messageId, data, withPictures);
            return;
        }

        String title = nonEmpty(data.get("title"), "Ridgeloom");
        String body = nonEmpty(data.get("body"), "");
        String channel = channel(ctx, data.get("channel"));
        String id = messageId != null ? messageId : UUID.randomUUID().toString();
        String tag = nonEmpty(data.get("tag"), "rl-" + id);
        String group = "rl-" + channel;
        int accent = color(data.get("color"));
        boolean quiet = "quiet".equals(channel);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setColor(accent)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setShowWhen(true)
            .setWhen(System.currentTimeMillis())
            .setGroup(group)
            .setContentIntent(tapIntent(ctx, id, data, tag))
            .setPriority(priority(channel))
            .setSilent(quiet);
        if ("community".equals(channel)) b.setCategory(NotificationCompat.CATEGORY_SOCIAL);
        else if ("rides".equals(channel)) b.setCategory(NotificationCompat.CATEGORY_EVENT);

        // N3b-2: after a button press the notification is put back with the result, quietly.
        if ("1".equals(data.get("silent"))) b.setOnlyAlertOnce(true).setSilent(true);
        // Kept so the button's result can rebuild it with the app closed.
        Bundle keep = new Bundle();
        for (Map.Entry<String, String> e : data.entrySet()) keep.putString(e.getKey(), e.getValue());
        Bundle extras = new Bundle();
        extras.putBundle(EXTRA_DATA, keep);
        b.addExtras(extras);
        String act = data.get("act");
        String actToken = data.get("actToken");
        if (act != null && actToken != null && !actToken.isEmpty()) {
            Intent i = new Intent(ctx, ChatActionReceiver.class).setAction(ChatActionReceiver.ACTION_DO);
            i.putExtra("tag", tag);
            i.putExtra("act", act);
            i.putExtra("token", actToken);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, ("do" + tag).hashCode(), i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(new NotificationCompat.Action.Builder(R.drawable.ic_stat_ride, nonEmpty(data.get("actLabel"), "OK"), pi)
                .setShowsUserInterface(false)
                .build());
        }

        int count = parseInt(data.get("count"));
        if (count > 1) b.setNumber(count);

        Bitmap avatar = withPictures ? fetch(data.get("avatar"), 192) : null;
        Bitmap image = withPictures ? fetch(data.get("image"), 1024) : null;
        if (avatar != null) b.setLargeIcon(round(avatar));
        if (image != null) {
            NotificationCompat.BigPictureStyle style = new NotificationCompat.BigPictureStyle().bigPicture(image);
            if (!body.isEmpty()) style.setSummaryText(body);
            // Opened out, the photo is the picture; the round avatar stays only in the closed view.
            if (avatar != null) style.bigLargeIcon((Bitmap) null);
            b.setStyle(style);
        } else if (body.length() > 40) {
            b.setStyle(new NotificationCompat.BigTextStyle().bigText(body));
        }

        NotificationManagerCompat nm = NotificationManagerCompat.from(ctx);
        try {
            nm.notify(tag, 0, b.build());
            summarize(ctx, group, channel, accent);
        } catch (SecurityException e) {
            Log.w(TAG, "notifications not allowed", e);
        }
    }

    /** Two or more in one channel: a summary that lists the latest few, so the shade shows one tidy stack. */
    private static void summarize(Context ctx, String group, String channel, int accent) {
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        List<StatusBarNotification> children = new ArrayList<>();
        for (StatusBarNotification s : nm.getActiveNotifications()) {
            android.app.Notification n = s.getNotification();
            if (group.equals(n.getGroup()) && (n.flags & android.app.Notification.FLAG_GROUP_SUMMARY) == 0) children.add(s);
        }
        if (children.size() < 2) return;
        children.sort((a, c) -> Long.compare(c.getPostTime(), a.getPostTime()));

        NotificationCompat.InboxStyle inbox = new NotificationCompat.InboxStyle();
        for (int i = 0; i < Math.min(SUMMARY_LINES, children.size()); i++) {
            android.os.Bundle ex = children.get(i).getNotification().extras;
            CharSequence t = ex.getCharSequence(android.app.Notification.EXTRA_TITLE);
            CharSequence x = ex.getCharSequence(android.app.Notification.EXTRA_TEXT);
            inbox.addLine(x != null && x.length() > 0 ? t + "  " + x : String.valueOf(t));
        }
        String label = channelInfo(channel) != null ? channelInfo(channel)[0] : "Ridgeloom";
        String more = children.size() + " new";
        inbox.setBigContentTitle(label).setSummaryText(more);

        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        open.putExtra("google.message_id", "summary-" + group);
        open.putExtra("url", "/notifications");
        PendingIntent pi = PendingIntent.getActivity(ctx, (SUMMARY_TAG + group).hashCode(), open,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder s = new NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_stat_ride)
            .setColor(accent)
            .setContentTitle(label)
            .setContentText(more)
            .setStyle(inbox)
            .setNumber(children.size())
            .setGroup(group)
            .setGroupSummary(true)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .setAutoCancel(true)
            .setContentIntent(pi);
        try {
            NotificationManagerCompat.from(ctx).notify(SUMMARY_TAG, group.hashCode(), s.build());
        } catch (SecurityException e) {
            Log.w(TAG, "notifications not allowed", e);
        }
    }

    private static int priority(String channel) {
        switch (channel) {
            case "rides": return NotificationCompat.PRIORITY_HIGH;
            case "ride_ideas":
            case "quiet": return NotificationCompat.PRIORITY_LOW;
            default: return NotificationCompat.PRIORITY_DEFAULT;
        }
    }

    private static String nonEmpty(String s, String fallback) {
        return s != null && !s.trim().isEmpty() ? s : fallback;
    }

    private static int parseInt(String s) {
        try {
            return s != null ? Integer.parseInt(s) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** Downloads an https image, at most 3 MB, scaled down so its long side is about `maxSide`. Null on any failure. */
    static Bitmap fetch(String link, int maxSide) {
        if (link == null || !link.startsWith("https://")) return null;
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(link).openConnection();
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(TIMEOUT_MS);
            conn.setInstanceFollowRedirects(true);
            if (conn.getResponseCode() != 200) return null;
            byte[] bytes;
            try (InputStream in = conn.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                byte[] buf = new byte[16 * 1024];
                int n;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                    if (out.size() > MAX_BYTES) return null;
                }
                bytes = out.toByteArray();
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null;
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= maxSide) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
        } catch (Exception e) {
            Log.w(TAG, "could not load notification image", e);
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    /** A centred square of the photo, cut round. */
    static Bitmap round(Bitmap src) {
        int size = Math.min(src.getWidth(), src.getHeight());
        Bitmap out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        BitmapShader shader = new BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP);
        android.graphics.Matrix m = new android.graphics.Matrix();
        m.setTranslate(-(src.getWidth() - size) / 2f, -(src.getHeight() - size) / 2f);
        shader.setLocalMatrix(m);
        paint.setShader(shader);
        canvas.drawCircle(size / 2f, size / 2f, size / 2f, paint);
        return out;
    }
}
