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


  /* ---------- شاشة التذكير الكاملة (بتظهر فوق أي صفحة) ---------- */
  let alertAudio = null;
  function injectAlertStyle() {
    if (document.getElementById("pa-style")) return;
    const st = document.createElement("style"); st.id = "pa-style";
    st.textContent =
      "#prayer-alert{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;box-sizing:border-box;" +
      "padding:calc(env(safe-area-inset-top,0px) + 56px) 28px calc(env(safe-area-inset-bottom,0px) + 32px);" +
      "background:linear-gradient(180deg,#0b3a30 0%,#07221d 55%,#051a16 100%);color:#f1efe6;font-family:Tajawal,system-ui,sans-serif;text-align:center}" +
      "#prayer-alert .pa-l{color:#e3b95c;font-size:17px;font-weight:500}" +
      "#prayer-alert h1{margin:8px 0 0;font-size:60px;font-weight:800;line-height:1.2;color:#fff}" +
      "#prayer-alert .pa-t{margin-top:6px;font-size:22px;color:#b9d3c8}" +
      "#prayer-alert .pa-ic{margin-top:36px;width:150px;height:150px;border-radius:50%;border:1px solid #1d5144;background:radial-gradient(circle,#0f4a3c,#0a2f27 70%);display:flex;align-items:center;justify-content:center}" +
      "#prayer-alert .pa-w{margin-top:22px;display:flex;gap:5px;align-items:center;height:34px}" +
      "#prayer-alert .pa-w i{display:block;width:4px;border-radius:2px;background:#58c28f;animation:pa-b 1s ease-in-out infinite}" +
      "@keyframes pa-b{0%,100%{height:10px}50%{height:30px}}" +
      "@media (prefers-reduced-motion:reduce){#prayer-alert .pa-w i{animation:none;height:20px}}" +
      "#prayer-alert .pa-m{margin-top:18px;font-size:17px;line-height:1.7;color:#d6e6de;max-width:300px}" +
      "#prayer-alert .pa-sp{flex:1}" +
      "#prayer-alert button{font-family:inherit;width:100%;border:0;cursor:pointer}" +
      "#prayer-alert .pa-ok{height:66px;border-radius:18px;background:#7ee2a8;color:#04281c;font-size:24px;font-weight:800}" +
      "#prayer-alert .pa-later{margin-top:12px;height:58px;border-radius:18px;background:#fff;color:#0b2a23;font-size:20px;font-weight:700}" +
      "#prayer-alert .pa-skip{margin-top:14px;min-height:44px;width:auto;padding:0 16px;background:transparent;color:#b9d3c8;font-size:15px;text-decoration:underline}";
    document.head.appendChild(st);
  }
  function closeAlert() {
    const el = document.getElementById("prayer-alert"); if (el) el.remove();
    if (alertAudio) { try { alertAudio.pause(); } catch (e) {} alertAudio = null; }
    if (LN) { try { LN.removeAllDeliveredNotifications(); } catch (e) {} }
  }
  async function snooze(key, title) {
    if (!LN) return;
    await LN.schedule({ notifications: [{
      id: 9000 + Math.floor(Math.random() * 900), title: title, body: "فكّرتك تاني — صلاتك في وقتها",
      schedule: { at: new Date(Date.now() + 10 * 60000), allowWhileIdle: true }, channelId: "adhan", sound: SOUND,
      actionTypeId: "PRAYER", extra: { key: key } }] });
  }
  function showAlert(key, demo) {
    if (!key || document.getElementById("prayer-alert")) return;
    injectAlertStyle();
    const name = "صلاة " + (window.Prayer && Prayer.NAMES ? Prayer.NAMES[key] : key);
    const time = new Date().toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" });
    const el = document.createElement("div"); el.id = "prayer-alert"; el.dir = "rtl";
    el.setAttribute("role", "alertdialog"); el.setAttribute("aria-label", "حان وقت " + name);
    el.innerHTML =
      '<div class="pa-l">حان وقت الصلاة</div><h1></h1><div class="pa-t"></div>' +
      '<div class="pa-ic"><svg width="80" height="80" viewBox="0 0 84 84" fill="none" stroke="#e3b95c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 34h14l18-14v44L26 50H12z"/><path d="M54 30c5 5 5 19 0 24"/><path d="M62 22c9 9 9 31 0 40"/></svg></div>' +
      '<div class="pa-w" aria-hidden="true">' + [0, .15, .3, .45, .6, .75, .9].map(function (d) { return '<i style="animation-delay:' + d + 's"></i>'; }).join("") + '</div>' +
      '<div class="pa-m">الصلاة على وقتها من أحب الأعمال إلى الله. قوم صلّي وارجع لشغلك.' + (demo ? '<br><small>(ده تجريب، مفيش حاجة هتتسجل)</small>' : '') + '</div>' +
      '<div class="pa-sp"></div>' +
      '<button class="pa-ok" type="button">والله صليت</button>' +
      '<button class="pa-later" type="button">ذكرني لاحقاً</button>' +
      '<button class="pa-skip" type="button">تخطي طارئ</button>';
    el.querySelector("h1").textContent = name;
    el.querySelector(".pa-t").textContent = time;
    el.querySelector(".pa-ok").onclick = async function () {
      closeAlert(); if (!demo && window.App) await window.App.markPrayer(key, "ontime");
    };
    el.querySelector(".pa-later").onclick = async function () {
      closeAlert(); if (!demo) await snooze(key, "حان وقت " + name);
    };
    el.querySelector(".pa-skip").onclick = closeAlert; // تخطي طارئ: بيقفل من غير تسجيل
    document.body.appendChild(el);
    if (customAudio) { alertAudio = new Audio(customAudio.url); alertAudio.play().catch(function () {}); }
    else if (demo || !isNative) { alertAudio = new Audio("audio/adhan.mp3"); alertAudio.play().catch(function () {}); }
  }

  async function onAction(ev) {
    const key = ev.notification && ev.notification.extra && ev.notification.extra.key;
    const A = window.App;
    // لو التطبيق لسه بيفتح، نستنى لحد ما يخلص التهيئة
    for (let i = 0; i < 40 && !(A && A.S && A.S.booted); i++) await new Promise(function (r) { setTimeout(r, 250); });
    if (ev.actionId === "done" && key) { await A.markPrayer(key, "ontime"); }
    else if (ev.actionId === "later" && key) { await snooze(key, ev.notification.title); }
    else if (key) { showAlert(key); }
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
      LN.addListener("localNotificationReceived", function (n) { const k = n.extra && n.extra.key; if (k) showAlert(k); else play(); });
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
      '<button class="btn primary block" style="margin-top:8px" data-action="adhan-alert-test">جرّب شاشة التذكير</button>' +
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
    if (e.target.closest && e.target.closest('[data-action="adhan-alert-test"]')) { showAlert("dhuhr", true); return; }
    if (e.target.closest && e.target.closest('[data-action="adhan-test"]')) {
      if (customAudio) play(); else if (window.App) window.App.toast("اختار ملف الأول");
    }
  });

  window.addEventListener("load", function () { setTimeout(init, 1500); });
  return { isNative: isNative, schedule: schedule, settingsHtml: settingsHtml };
})();
