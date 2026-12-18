/* =========================================================
   الطبقة الأصلية (Capacitor): أذان بإشعار محلي في ميعاد كل صلاة
   + زرارين «صليت والله» / «ذكرني لاحقاً» + صوت الأذان.
   على المتصفح العادي مبتعملش حاجة.
   ========================================================= */
const Native = (function () {
  const C = window.Capacitor;
  const isNative = !!(C && C.isNativePlatform && C.isNativePlatform());
  const LN = isNative && C.Plugins ? C.Plugins.LocalNotifications : null;
  const KEYS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const DAYS = 7;          // بنجدول ٧ أيام قدام (iOS حده ٦٤ إشعار)
  const SOUND = "adhan.mp3";
  let customAudio = null;

  /* ---------- صوت مخصص من ملفات الموبايل (بيشتغل والتطبيق مفتوح) ---------- */
  function idb() {
    return new Promise(function (res, rej) {
      const r = indexedDB.open("aslehni-native", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("kv"); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
    });
  }
  async function kv(mode, fn) {
    const db = await idb();
    return new Promise(function (res, rej) {
      const st = db.transaction("kv", mode).objectStore("kv"), rq = fn(st);
      rq.onsuccess = function () { res(rq.result); }; rq.onerror = function () { rej(rq.error); };
    });
  }
  async function loadCustom() {
    try { const f = await kv("readonly", function (s) { return s.get("adhan"); });
      if (f) customAudio = { name: f.name, url: URL.createObjectURL(f) }; } catch (e) {}
  }
  function play() { if (customAudio) { try { new Audio(customAudio.url).play(); } catch (e) {} } }

  /* ---------- الجدولة ---------- */
  async function schedule() {
    if (!LN) return;
    const A = window.App; if (!A) return;
    try {
      const pend = await LN.getPending();
      if (pend.notifications.length) await LN.cancel({ notifications: pend.notifications.map(function (n) { return { id: n.id }; }) });
      if (A.S.settings && A.S.settings.excused) return; // وضع العذر
      const now = Date.now(), list = [];
      for (let d = 0; d < DAYS; d++) {
        const day = new Date(now + d * 86400000), t = Prayer.forDate(day);
        KEYS.forEach(function (k, i) {
          const at = t[k]; if (!at || at.getTime() <= now) return;
          list.push({
            id: 1000 + d * 10 + i, title: "حان وقت صلاة " + Prayer.NAMES[k], body: "صلاتك في وقتها",
            schedule: { at: at, allowWhileIdle: true }, channelId: "adhan", sound: SOUND,
            actionTypeId: "PRAYER", extra: { key: k }
          });
        });
      }
      if (list.length) await LN.schedule({ notifications: list });
    } catch (e) { console.warn("schedule failed", e); }
  }

  async function onAction(ev) {
    const key = ev.notification && ev.notification.extra && ev.notification.extra.key;
    const A = window.App;
    // لو التطبيق لسه بيفتح، نستنى لحد ما يخلص التهيئة
    for (let i = 0; i < 40 && !(A && A.S && A.S.booted); i++) await new Promise(function (r) { setTimeout(r, 250); });
    if (ev.actionId === "done" && key) { await A.markPrayer(key, "ontime"); }
    else if (ev.actionId === "later" && key) {
      await LN.schedule({ notifications: [{
        id: 9000 + Math.floor(Math.random() * 900), title: ev.notification.title, body: "فكّرتك تاني — صلاتك في وقتها",
        schedule: { at: new Date(Date.now() + 10 * 60000), allowWhileIdle: true }, channelId: "adhan", sound: SOUND,
        actionTypeId: "PRAYER", extra: { key: key } }] });
    } else if (A && A.go) A.go("salah");
  }

  async function init() {
    loadCustom();
    if (!LN) return;
    try {
      const p = await LN.requestPermissions();
      if (p.display !== "granted") return;
      await LN.createChannel({ id: "adhan", name: "الأذان", description: "إشعار ميعاد الصلاة", importance: 5, sound: SOUND, vibration: true, visibility: 1 });
      await LN.registerActionTypes({ types: [{ id: "PRAYER", actions: [
        { id: "done", title: "صليت والله" }, { id: "later", title: "ذكرني لاحقاً" }] }] });
      LN.addListener("localNotificationActionPerformed", onAction);
      LN.addListener("localNotificationReceived", play);
      await schedule();
      document.addEventListener("visibilitychange", function () { if (!document.hidden) schedule(); });
    } catch (e) { console.warn("native init", e); }
  }

  /* ---------- قسم «الأذان» في الإعدادات ---------- */
  function settingsHtml() {
    return '<p class="tiny muted" style="margin-top:0">' + (isNative
      ? "إشعار في ميعاد كل صلاة بصوت المؤذن، وفيه زرارين: «صليت والله» و«ذكرني لاحقاً»."
      : "الأذان بصوت المؤذن شغال في تطبيق الموبايل بس.") + '</p>' +
      '<label class="field"><span>اختار صوت الأذان من ملفات الموبايل</span><input id="adhan-file" type="file" accept="audio/*"></label>' +
      '<p class="tiny muted" id="adhan-name">' + (customAudio ? "الصوت: " + customAudio.name : "الصوت الافتراضي") + '</p>' +
      '<button class="btn ghost block" data-action="adhan-test">جرّب الصوت</button>' +
      '<p class="tiny muted" style="margin-top:12px">الصوت اللي بتختاره بيتسمع وانت فاتح التطبيق. صوت الإشعار وهو مقفول بيتحدد وقت بناء التطبيق (شوف README).</p>';
  }
  document.addEventListener("change", async function (e) {
    if (e.target.id !== "adhan-file" || !e.target.files[0]) return;
    const f = e.target.files[0];
    try { await kv("readwrite", function (s) { return s.put(f, "adhan"); }); } catch (x) {}
    customAudio = { name: f.name, url: URL.createObjectURL(f) };
    const n = document.getElementById("adhan-name"); if (n) n.textContent = "الصوت: " + f.name;
  });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('[data-action="adhan-test"]')) {
      if (customAudio) play(); else if (window.App) window.App.toast("اختار ملف الأول");
    }
  });

  window.addEventListener("load", function () { setTimeout(init, 1500); });
  return { isNative: isNative, schedule: schedule, settingsHtml: settingsHtml };
})();
