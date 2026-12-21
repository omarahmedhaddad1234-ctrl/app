package com.aslehny.app;
import android.app.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.*;

public class PrayerActivity extends Activity {
  @Override public void onCreate(Bundle s) {
    super.onCreate(s);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    final int id = getIntent().getIntExtra("id", 1);
    final String key = getIntent().getStringExtra("key"), name = getIntent().getStringExtra("name");
    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setGravity(Gravity.CENTER);
    box.setPadding(60, 60, 60, 60);
    box.setBackgroundColor(0xFF07221D);
    TextView t = new TextView(this);
    t.setText("حان وقت\n" + name); t.setTextSize(40); t.setTextColor(0xFFFFFFFF); t.setGravity(Gravity.CENTER); t.setPadding(0, 0, 0, 100);
    box.addView(t);
    add(box, "والله صليت", id, () -> {
      Set<String> done = new HashSet<>(PrayerReceiver.prefs(this).getStringSet("done", new HashSet<>()));
      done.add(today() + "|" + key);
      PrayerReceiver.prefs(this).edit().putStringSet("done", done).apply();
    });
    add(box, "ذكرني لاحقاً", id, () -> PrayerReceiver.arm(this, 8000, key, name, System.currentTimeMillis() + 600000));
    add(box, "تخطي", id, () -> {});
    setContentView(box);
  }
  static String today() { return new java.text.SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date()); }
  private void add(LinearLayout box, String label, int id, Runnable r) {
    Button b = new Button(this);
    b.setText(label); b.setTextSize(20);
    b.setOnClickListener(v -> { r.run(); getSystemService(NotificationManager.class).cancel(id); finish(); });
    box.addView(b, new LinearLayout.LayoutParams(-1, -2));
  }
}
