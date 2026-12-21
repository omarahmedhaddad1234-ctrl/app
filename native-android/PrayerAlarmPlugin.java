package com.aslehny.app;
import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.*;
import java.util.*;

@CapacitorPlugin(name = "PrayerAlarm")
public class PrayerAlarmPlugin extends Plugin {
  @PluginMethod public void schedule(PluginCall call) {
    Context c = getContext();
    AlarmManager am = c.getSystemService(AlarmManager.class);
    try {
      JSONArray old = new JSONArray(PrayerReceiver.prefs(c).getString("alarms", "[]"));
      for (int i = 0; i < old.length(); i++) am.cancel(PrayerReceiver.pi(c, old.getJSONObject(i).getInt("id"), "", ""));
    } catch (JSONException e) {}
    PrayerReceiver.prefs(c).edit().putString("alarms", call.getArray("alarms", new JSArray()).toString()).apply();
    PrayerReceiver.armAll(c);
    call.resolve();
  }
  @PluginMethod public void setSound(PluginCall call) {
    PrayerReceiver.prefs(getContext()).edit().putInt("sound", call.getInt("n", 1)).apply();
    call.resolve();
  }
  @PluginMethod public void test(PluginCall call) {
    PrayerReceiver.arm(getContext(), 9999, "demo", "صلاة الظهر (تجربة)", System.currentTimeMillis() + 5000);
    call.resolve();
  }
  @PluginMethod public void status(PluginCall call) {
    JSObject r = new JSObject();
    r.put("overlay", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(getContext()));
    r.put("fullScreen", Build.VERSION.SDK_INT < 34 || getContext().getSystemService(NotificationManager.class).canUseFullScreenIntent());
    call.resolve(r);
  }
  @PluginMethod public void openSettings(PluginCall call) {
    String action = "overlay".equals(call.getString("type"))
      ? "android.settings.action.MANAGE_OVERLAY_PERMISSION" : "android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT";
    getActivity().startActivity(new Intent(action, Uri.parse("package:" + getContext().getPackageName())));
    call.resolve();
  }
  @PluginMethod public void takeDone(PluginCall call) {
    JSArray keys = new JSArray();
    for (String s : PrayerReceiver.prefs(getContext()).getStringSet("done", new HashSet<>()))
      if (s.startsWith(PrayerActivity.today() + "|")) keys.put(s.split("\\|")[1]);
    PrayerReceiver.prefs(getContext()).edit().remove("done").apply();
    JSObject r = new JSObject(); r.put("keys", keys); call.resolve(r);
  }
}
