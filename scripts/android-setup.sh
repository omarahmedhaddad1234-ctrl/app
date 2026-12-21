#!/usr/bin/env bash
# بيجهّز مشروع الأندرويد: الصلاحيات + صوت الأذان. شغّله بعد: npx cap add android
set -e
M=android/app/src/main/AndroidManifest.xml
if ! grep -q SCHEDULE_EXACT_ALARM "$M"; then
  sed -i 's#<application#<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>\n    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM"/>\n    <uses-permission android:name="android.permission.USE_EXACT_ALARM"/>\n    <uses-permission android:name="android.permission.VIBRATE"/>\n    <application#' "$M"
fi
mkdir -p android/app/src/main/res/raw
if [ -f resources/adhan.mp3 ]; then cp resources/adhan.mp3 android/app/src/main/res/raw/adhan.mp3; echo "تم نسخ صوت الأذان"
else echo "تنبيه: مفيش resources/adhan.mp3 — الإشعار هيشتغل بصوت النظام"; fi

# شاشة الأذان فوق التطبيقات
cp native-android/*.java android/app/src/main/java/com/aslehny/app/
cp resources/adhan_1.mp3.mp3 android/app/src/main/res/raw/adhan.mp3
for n in 1 2 3 4; do cp "resources/adhan_$n.mp3.mp3" "android/app/src/main/res/raw/adhan_$n.mp3"; done
python3 - <<'PY'
p = "android/app/src/main/AndroidManifest.xml"
s = open(p).read()
if "PrayerReceiver" not in s:
    perms = "".join(f'<uses-permission android:name="android.permission.{n}"/>\n    ' for n in
        ["SYSTEM_ALERT_WINDOW", "USE_FULL_SCREEN_INTENT", "RECEIVE_BOOT_COMPLETED"])
    s = s.replace("<application", perms + "<application", 1)
    s = s.replace("</application>", '''    <activity android:name=".PrayerActivity" android:exported="false" android:excludeFromRecents="true" android:taskAffinity="" />
        <receiver android:name=".PrayerReceiver" android:exported="false">
            <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED"/></intent-filter>
        </receiver>
    </application>''')
    open(p, "w").write(s)
PY
