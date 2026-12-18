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
