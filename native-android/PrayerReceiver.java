package com.aslehny.app;
import android.app.*;
import android.content.*;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import org.json.*;

public class PrayerReceiver extends BroadcastReceiver {
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("prayer", 0); }

  static String sound(Context c) { return "adhan_" + prefs(c).getInt("sound", 1); }

  static PendingIntent pi(Context c, int id, String key, String name) {
    Intent i = new Intent(c, PrayerReceiver.class).setAction("PRAYER").putExtra("id", id).putExtra("key", key).putExtra("name", name);
    return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  static void arm(Context c, int id, String key, String name, long at) {
    AlarmManager am = c.getSystemService(AlarmManager.class);
    PendingIntent p = pi(c, id, key, name);
    if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms())
      am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, p), p);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
  }

  static void armAll(Context c) {
    try {
      JSONArray a = new JSONArray(prefs(c).getString("alarms", "[]"));
      for (int i = 0; i < a.length(); i++) {
        JSONObject o = a.getJSONObject(i);
        if (o.getLong("at") > System.currentTimeMillis())
          arm(c, o.getInt("id"), o.getString("key"), o.getString("name"), o.getLong("at"));
      }
    } catch (JSONException e) {}
  }

  @Override public void onReceive(Context c, Intent in) {
    if (!"PRAYER".equals(in.getAction())) { armAll(c); return; }
    int id = in.getIntExtra("id", 1);
    String name = in.getStringExtra("name");
    // لو الشاشة هتتفتح فوق التطبيقات هي اللي تشغّل الأذان، غير كده الإشعار
    boolean overlay = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c);
    Intent screen = new Intent(c, PrayerActivity.class).putExtras(in).putExtra("play", overlay).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent open = PendingIntent.getActivity(c, id, screen, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    Uri sound = Uri.parse("android.resource://" + c.getPackageName() + "/raw/" + sound(c));
    Notification.Builder b;
    if (Build.VERSION.SDK_INT >= 26) {
      NotificationChannel ch = new NotificationChannel(overlay ? "prayer_silent" : "prayer_" + sound(c), overlay ? "شاشة الأذان" : "إشعار الأذان", NotificationManager.IMPORTANCE_HIGH);
      ch.setSound(overlay ? null : sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
      nm.createNotificationChannel(ch);
      b = new Notification.Builder(c, ch.getId());
    } else b = new Notification.Builder(c).setPriority(Notification.PRIORITY_MAX).setSound(overlay ? null : sound);
    nm.notify(id, b.setSmallIcon(c.getApplicationInfo().icon).setContentTitle("حان وقت " + name)
      .setCategory(Notification.CATEGORY_ALARM).setContentIntent(open).setFullScreenIntent(open, true).setAutoCancel(true).build());
    if (overlay) c.startActivity(screen);
  }
}
