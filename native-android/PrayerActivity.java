package com.aslehny.app;
import android.animation.*;
import android.app.*;
import android.graphics.drawable.GradientDrawable;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.util.*;

public class PrayerActivity extends Activity {
  private MediaPlayer player;

  @Override public void onCreate(Bundle s) {
    super.onCreate(s);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    getWindow().setStatusBarColor(0xFF0B3A30);
    getWindow().setNavigationBarColor(0xFF051A16);
    final int id = getIntent().getIntExtra("id", 1);
    final String key = getIntent().getStringExtra("key"), name = getIntent().getStringExtra("name");

    LinearLayout box = new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL);
    box.setGravity(Gravity.CENTER_HORIZONTAL);
    box.setPadding(dp(28), dp(40), dp(28), dp(24));

    text(box, "حان وقت الصلاة", 17, 0xFFE3B95C, 0);
    text(box, name, 46, 0xFFFFFFFF, 8);
    text(box, new java.text.SimpleDateFormat("h:mm a", new Locale("ar", "EG")).format(new Date()), 22, 0xFFB9D3C8, 4);

    TextView icon = text(box, "🔊", 60, 0xFFE3B95C, 0);
    icon.setGravity(Gravity.CENTER);
    icon.setBackground(round(0xFF0F4A3C, 100, 0xFF1D5144));
    icon.setLayoutParams(margin(dp(150), dp(150), 32));

    LinearLayout wave = new LinearLayout(this);
    wave.setGravity(Gravity.CENTER);
    for (int i = 0; i < 7; i++) {
      View bar = new View(this);
      bar.setBackground(round(0xFF58C28F, 2, 0));
      LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(4), dp(30));
      p.setMargins(dp(3), 0, dp(3), 0);
      wave.addView(bar, p);
      ObjectAnimator a = ObjectAnimator.ofFloat(bar, "scaleY", 0.3f, 1f);
      a.setDuration(500); a.setStartDelay(i * 120);
      a.setRepeatCount(ValueAnimator.INFINITE); a.setRepeatMode(ValueAnimator.REVERSE);
      a.start();
    }
    box.addView(wave, margin(-1, dp(34), 22));

    text(box, "الصلاة على وقتها من أحب الأعمال إلى الله.\nقوم صلّي وارجع لشغلك.", 17, 0xFFD6E6DE, 18);
    box.addView(new View(this), new LinearLayout.LayoutParams(1, 0, 1));

    button(box, "صليت والله", 0xFF7EE2A8, 0xFF04281C, 66, 20, id, () -> {
      if ("demo".equals(key)) return;
      Set<String> done = new HashSet<>(PrayerReceiver.prefs(this).getStringSet("done", new HashSet<>()));
      done.add(today() + "|" + key);
      PrayerReceiver.prefs(this).edit().putStringSet("done", done).apply();
    });
    button(box, "ذكرني لاحقاً", 0xFFFFFFFF, 0xFF0B2A23, 58, 12, id,
      () -> PrayerReceiver.arm(this, 8000, key, name, System.currentTimeMillis() + 600000));

    ScrollView scroll = new ScrollView(this);
    scroll.setFillViewport(true);
    scroll.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[]{0xFF0B3A30, 0xFF07221D, 0xFF051A16}));
    scroll.addView(box);
    setContentView(scroll);

    if (getIntent().getBooleanExtra("play", false)) playAdhan();
  }

  private void playAdhan() {
    try {
      player = new MediaPlayer();
      player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
      player.setDataSource(this, Uri.parse("android.resource://" + getPackageName() + "/raw/" + PrayerReceiver.sound(this)));
      player.prepare();
      player.start();
    } catch (Exception e) {}
  }

  @Override protected void onDestroy() {
    if (player != null) { player.release(); player = null; }
    super.onDestroy();
  }

  static String today() { return new java.text.SimpleDateFormat("yyyyMMdd", Locale.US).format(new Date()); }
  private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
  private LinearLayout.LayoutParams margin(int w, int h, int top) {
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(w, h);
    p.topMargin = dp(top);
    return p;
  }
  private GradientDrawable round(int color, int radius, int stroke) {
    GradientDrawable g = new GradientDrawable();
    g.setColor(color); g.setCornerRadius(dp(radius));
    if (stroke != 0) g.setStroke(dp(1), stroke);
    return g;
  }
  private TextView text(LinearLayout box, String value, int size, int color, int top) {
    TextView t = new TextView(this);
    t.setText(value); t.setTextSize(size); t.setTextColor(color); t.setGravity(Gravity.CENTER);
    box.addView(t, margin(-1, -2, top));
    return t;
  }
  private void button(LinearLayout box, String label, int bg, int fg, int h, int top, int id, Runnable r) {
    TextView b = text(box, label, 22, fg, 0);
    b.setTypeface(null, android.graphics.Typeface.BOLD);
    b.setBackground(round(bg, 18, 0));
    b.setLayoutParams(margin(-1, dp(h), top));
    b.setOnClickListener(v -> { r.run(); getSystemService(NotificationManager.class).cancel(id); finish(); });
  }
}
