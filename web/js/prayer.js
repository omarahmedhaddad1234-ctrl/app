/* =========================================================
   حساب مواقيت الصلاة — بيعتمد على مكتبة adhan (vendor/adhan.umd.min.js)
   مفيش أي أوقات ثابتة في الكود.
   ========================================================= */
const Prayer = (function () {
  const ORDER = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
  const NAMES = {
    fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر",
    asr: "العصر", maghrib: "المغرب", isha: "العشاء"
  };
  const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

  let cfg = window.ASLEHNI_CONFIG;

  function setLocation(loc) { cfg.location = loc; }
  function setMethod(m) { cfg.method = m; }

  function params() {
    const m = (window.adhan.CalculationMethod[cfg.method] || window.adhan.CalculationMethod.Egyptian)();
    return m;
  }

  /* أوقات يوم معين (كائنات Date بالتوقيت المحلي للجهاز) */
  function forDate(date) {
    const c = new window.adhan.Coordinates(cfg.location.lat, cfg.location.lon);
    const pt = new window.adhan.PrayerTimes(
      c, new Date(date.getFullYear(), date.getMonth(), date.getDate()), params()
    );
    const out = {};
    ORDER.forEach(function (k) { out[k] = pt[k]; });
    return out;
  }

  /* الصلاة الجاية + الصلاة الحالية ونهاية وقتها */
  function state(now) {
    now = now || new Date();
    const today = forDate(now);
    const tomorrow = forDate(new Date(now.getTime() + 86400000));

    // كل الصلوات الخمس على مدار اليومين، مرتّبة
    const seq = [];
    PRAYERS.forEach(function (k) {
      if (today[k]) seq.push({ key: k, at: today[k], windowEnd: windowEndFor(k, today, tomorrow) });
    });
    PRAYERS.forEach(function (k) {
      if (tomorrow[k]) seq.push({ key: k, at: tomorrow[k], windowEnd: windowEndFor(k, tomorrow, forDate(new Date(now.getTime() + 2 * 86400000))) });
    });
    seq.sort(function (a, b) { return a.at - b.at; });

    let next = null, current = null;
    for (let i = 0; i < seq.length; i++) {
      if (seq[i].at > now) { next = seq[i]; break; }
      current = seq[i];
    }
    return {
      times: today,
      sunrise: today.sunrise,
      next: next,
      current: current,
      qibla: window.adhan.Qibla(new window.adhan.Coordinates(cfg.location.lat, cfg.location.lon))
    };
  }

  /* نهاية وقت الصلاة = بداية الصلاة اللي بعدها (الفجر → الشروق) */
  function windowEndFor(key, day, nextDay) {
    switch (key) {
      case "fajr": return day.sunrise;
      case "dhuhr": return day.asr;
      case "asr": return day.maghrib;
      case "maghrib": return day.isha;
      case "isha": return nextDay.fajr;
      default: return day.sunrise;
    }
  }

  function fmt(d) {
    if (!d) return "--:--";
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  /* "بعد ٣ ساعات و١٢ دقيقة" */
  function humanLeft(ms) {
    if (ms < 0) ms = 0;
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    const mm = m % 60;
    if (h === 0) return mm + " دقيقة";
    if (mm === 0) return h + " ساعة";
    return h + " ساعة و" + mm + " دقيقة";
  }

  function countdown(ms) {
    if (ms < 0) ms = 0;
    const s = Math.floor(ms / 1000);
    const h = String(Math.floor(s / 3600)).padStart(2, "0");
    const m = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return h + ":" + m + ":" + ss;
  }

  /* التاريخ الهجري من المتصفح (أم القرى) */
  function hijri(date) {
    try {
      return new Intl.DateTimeFormat("ar-EG-u-ca-islamic-umalqura", {
        day: "numeric", month: "long", year: "numeric"
      }).format(date || new Date());
    } catch (e) { return ""; }
  }

  function hijriParts(date) {
    try {
      const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
        day: "numeric", month: "numeric", year: "numeric"
      }).formatToParts(date || new Date());
      const o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      return { day: parseInt(o.day, 10), month: parseInt(o.month, 10), year: parseInt(o.year, 10) };
    } catch (e) { return null; }
  }

  function weekdayAr(date) {
    try {
      return new Intl.DateTimeFormat("ar-EG", { weekday: "long" }).format(date);
    } catch (e) { return ""; }
  }

  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  return {
    ORDER: ORDER, PRAYERS: PRAYERS, NAMES: NAMES,
    forDate: forDate, state: state, fmt: fmt, humanLeft: humanLeft,
    countdown: countdown, hijri: hijri, hijriParts: hijriParts,
    weekdayAr: weekdayAr, dateKey: dateKey,
    setLocation: setLocation, setMethod: setMethod
  };
})();
