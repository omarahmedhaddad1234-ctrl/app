/* =========================================================
   أصلحني — إشعارات Push حقيقية (Web Push + VAPID)
   ---------------------------------------------------------
   الفكرة: المتصفح بيسجّل "اشتراك" عند خدمة الـ push بتاعته
   (جوجل على أندرويد، آبل على آيفون)، وبنبعت الاشتراك ده للسيرفر
   بتاعنا (Cloudflare Worker) مع مكانك وتوقيتك. الـ Worker بيصحى
   كل شوية بالـ cron، بيحسب مواقيت الصلاة، وبيبعت إشعار — والمتصفح
   بيصحّي الـ service worker ويعرضه حتى لو التطبيق مقفول.

   مفيش أي مفتاح سري هنا. المفتاح العام (VAPID public) عادي إنه
   يبقى في الكود — ده زي رقم تليفون، مش سر. المفتاح الخاص في الـ Worker.
   ========================================================= */
/* ملاحظة: بنحطها على window عشان كل الملفات التانية تلاقيها
   (const في أول الملف مش بيبقى على window). */
window.Push = (function () {
  "use strict";

  const LS = {
    sub: "aslehni.push.sub",
    auth: "aslehni.push.auth",
    uid: "aslehni.push.uid",
    last: "aslehni.push.lastSync",
    hide: "aslehni.push.hideCard"
  };
  const DB_NAME = "aslehni-push";
  const DB_STORE = "kv";

  const S = { ready: false, perm: "default", subscribed: false, code: "loading", error: "" };

  /* ---------------- إعدادات ---------------- */
  function cfg() { return (window.ASLEHNI_CONFIG || {}).push || {}; }
  function workerUrl() { return String(cfg().workerUrl || "").replace(/\/+$/, ""); }
  function vapidKey() { return String(cfg().vapidPublicKey || ""); }
  function configured() { return !!workerUrl() && !!vapidKey(); }

  function ua() { return navigator.userAgent || ""; }
  function inApp() {
    return /(Telegram|FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|MicroMessenger|Snapchat|Pinterest)/i.test(ua());
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(ua()) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }
  function isStandalone() {
    return (navigator.standalone === true) ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  }
  function supported() {
    return ("serviceWorker" in navigator) && ("PushManager" in window) &&
      ("Notification" in window) && location.protocol !== "file:";
  }

  /* ---------------- أدوات ---------------- */
  function b64uToBytes(s) {
    s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function userId() {
    let id = lsGet(LS.uid);
    if (!id) {
      const rnd = crypto.getRandomValues(new Uint8Array(8));
      id = "u" + Array.prototype.map.call(rnd, function (b) { return b.toString(16).padStart(2, "0"); }).join("");
      lsSet(LS.uid, id);
    }
    return id;
  }

  function tzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; }
    catch (e) { return "UTC"; }
  }

  /* IndexedDB بسيط — الـ service worker بيقرا منه وقت ما يجدّد الاشتراك */
  function idb() {
    return new Promise(function (resolve) {
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return resolve(null); }
      req.onupgradeneeded = function () { try { req.result.createObjectStore(DB_STORE); } catch (e) {} };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
    });
  }
  async function idbSet(key, value) {
    const db = await idb();
    if (!db) return;
    try {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(value, key);
    } catch (e) {}
  }

  /* ---------------- الحالة (للعرض في الإعدادات) ---------------- */
  function computeCode() {
    if (location.protocol === "file:") return "nofile";
    if (inApp()) return "inapp";
    if (!supported()) return isIOS() ? "iosinstall" : "unsupported";
    if (isIOS() && !isStandalone()) return "iosinstall";
    if (!configured()) return "noconfig";
    if (S.perm === "denied") return "denied";
    if (S.subscribed) return "on";
    return "off";
  }

  const TEXT = {
    nofile: ["محتاج تفتح التطبيق من اللينك", "الإشعارات وانت قافل التطبيق محتاجة التطبيق يبقى مفتوح من لينك (GitHub Pages) مش من ملف على الجهاز."],
    inapp: ["المتصفح ده جوه تطبيق تاني", "لو فاتح أصلحني من جوه تليجرام أو فيسبوك أو انستجرام، الإشعارات مش هتشتغل. افتح اللينك في كروم (أندرويد) أو سفاري (آيفون) الأول."],
    iosinstall: ["ضيفه للشاشة الرئيسية الأول", "على الآيفون: دوس زرار المشاركة في سفاري → «إضافة إلى الشاشة الرئيسية» → افتح التطبيق من الأيقونة → وبعدين فعّل الإشعارات من هنا. لازم iOS 16.4 أو أحدث."],
    unsupported: ["المتصفح مش بيدعم الإشعارات دي", "جرّب كروم على أندرويد أو سفاري على آيفون (١٦.٤+)."],
    noconfig: ["السيرفر لسه مش متظبط", "لازم تحط رابط الـ Worker والمفتاح العام في js/config.js — الخطوات في worker/README-push-ar.md."],
    denied: ["الإشعارات مقفولة", "قفلتها من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح → الإشعارات → اسمح، وبعدين ارجع هنا."],
    off: ["الإشعارات مقفولة", "دوس تحت وفعّلها — هتوصلك حتى لو التطبيق مقفول."],
    on: ["الإشعارات شغالة", "هيوصلك وقت الصلاة، وتنبيه لو لسه مصليتش، والورد، وأذكار الصباح والمساء — حتى لو التطبيق مقفول."]
  };

  function state() {
    const code = computeCode();
    const t = TEXT[code] || ["", ""];
    return {
      code: code,
      title: t[0],
      detail: t[1],
      canEnable: code === "off",
      on: code === "on",
      ready: S.ready
    };
  }

  async function refresh() {
    try {
      S.perm = ("Notification" in window) ? Notification.permission : "unsupported";
      if (supported()) {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        S.subscribed = !!(sub && S.perm === "granted");
      }
    } catch (e) { S.subscribed = false; }
    S.ready = true;
    return state();
  }

  /* ---------------- التسجيل ---------------- */
  async function getReg() {
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) reg = await navigator.serviceWorker.register("sw.js", { scope: "./" });
    // لازم الـ service worker يبقى فعّال قبل ما نعمل اشتراك، وإلا المتصفح بيرفض
    try {
      reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(function (resolve) { setTimeout(function () { resolve(reg); }, 6000); })
      ]);
    } catch (e) {}
    return reg;
  }

  function prefsFromApp() {
    let s = (window.__S && window.__S.settings) || null;
    if (!s) { try { s = JSON.parse(localStorage.getItem("aslehni.settings") || "{}"); } catch (e) { s = {}; } }
    const rm = s.reminders || {};
    const on = function (k, dflt) { return rm[k] && rm[k].on !== undefined ? !!rm[k].on : dflt; };
    return {
      prayer: { on: true },
      nudge: { on: true, mins: 30 },
      wird: { on: on("wird", true), time: (rm.wird && rm.wird.time) || "20:00" },
      morning: { on: on("morning", true), time: (rm.morning && rm.morning.time) || "06:30" },
      evening: { on: on("evening", true), time: (rm.evening && rm.evening.time) || "17:30" }
    };
  }

  function bodyFor(sub) {
    let s = (window.__S && window.__S.settings) || {};
    if (!s.lat) { try { s = Object.assign(s, JSON.parse(localStorage.getItem("aslehni.settings") || "{}")); } catch (e) {} }
    const cf = (window.ASLEHNI_CONFIG || {}).location || {};
    return {
      sub: sub.toJSON(),
      userId: userId(),
      tz: tzName(),
      tzOffset: -new Date().getTimezoneOffset(),
      lat: Number(s.lat || cf.lat || 31.2001),
      lon: Number(s.lon || cf.lon || 29.9187),
      method: s.method || (window.ASLEHNI_CONFIG || {}).method || "Egyptian",
      paused: !!s.excused,
      prefs: prefsFromApp(),
      auth: lsGet(LS.auth)
    };
  }

  async function post(path, body) {
    const res = await fetch(workerUrl() + path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    let data = null;
    try { data = await res.json(); } catch (e) {}
    return { ok: res.ok, status: res.status, data: data };
  }

  /* تسجيل/تجديد الاشتراك. لازم يتنادى من دوسة المستخدم (زرار). */
  async function enable() {
    const st = state();
    if (!st.canEnable && st.code !== "off") return { ok: false, reason: st.code };

    let perm = S.perm;
    if (perm !== "granted") {
      try { perm = await Notification.requestPermission(); }
      catch (e) { return { ok: false, reason: "permission_error" }; }
      S.perm = perm;
    }
    if (perm !== "granted") {
      S.subscribed = false;
      S.ready = true;
      return { ok: false, reason: perm === "denied" ? "denied" : "dismissed" };
    }

    let reg, sub;
    try {
      reg = await getReg();
      sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: b64uToBytes(vapidKey())
        });
      }
    } catch (e) {
      S.error = String(e && e.message || e);
      return { ok: false, reason: "subscribe_failed", error: S.error };
    }

    const r = await post("/subscribe", bodyFor(sub));
    if (!r.ok || !r.data || !r.data.ok) {
      return { ok: false, reason: "server", status: r.status, error: (r.data && r.data.error) || "" };
    }

    lsSet(LS.auth, r.data.auth || "");
    lsSet(LS.sub, JSON.stringify(sub.toJSON()));
    lsSet(LS.last, String(Date.now()));
    await idbSet("auth", r.data.auth || "");
    await idbSet("vapid", vapidKey());
    await idbSet("worker", workerUrl());
    await idbSet("endpoint", sub.endpoint);
    await idbSet("payload", JSON.stringify(bodyFor(sub)));

    S.subscribed = true;
    S.ready = true;
    return { ok: true };
  }

  /* مزامنة صامتة: لو الإذن متسجل والاشتراك موجود، بنقول للسيرفر تاني
     (مرة كل ٦ ساعات) — كده أي اشتراك اتمسح على السيرفر بيرجع لوحده. */
  async function sync(opts) {
    if (!configured() || !supported() || inApp()) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (location.protocol === "file:") return;
    const force = !!(opts && opts.force);
    const last = +(lsGet(LS.last) || 0);
    if (!force && Date.now() - last < 6 * 3600 * 1000) return;
    try {
      const reg = await getReg();
      const sub = await reg.pushManager.getSubscription();
      if (!sub) { S.subscribed = false; return; }
      const r = await post("/subscribe", bodyFor(sub));
      if (r.ok && r.data && r.data.ok) {
        lsSet(LS.auth, r.data.auth || "");
        lsSet(LS.last, String(Date.now()));
        await idbSet("auth", r.data.auth || "");
        await idbSet("vapid", vapidKey());
        await idbSet("worker", workerUrl());
        await idbSet("endpoint", sub.endpoint);
        await idbSet("payload", JSON.stringify(bodyFor(sub)));
        S.subscribed = true;
      }
    } catch (e) {}
  }

  /* بعد ما تسجّل صلاة: بنقول للسيرفر يبطل الـ nudge بتاعها */
  async function done(prayer) {
    if (!S.subscribed || !configured()) return;
    const ep = lsGet(LS.sub);
    let endpoint = "";
    try { endpoint = JSON.parse(ep || "{}").endpoint || ""; } catch (e) {}
    if (!endpoint) return;
    try {
      await post("/done", { endpoint: endpoint, auth: lsGet(LS.auth), prayer: prayer });
    } catch (e) {}
  }

  async function test() {
    const ep = lsGet(LS.sub);
    let endpoint = "";
    try { endpoint = JSON.parse(ep || "{}").endpoint || ""; } catch (e) {}
    if (!endpoint) return { ok: false, reason: "not_subscribed" };
    try {
      const r = await post("/test", { endpoint: endpoint, auth: lsGet(LS.auth) });
      if (r.ok && r.data && r.data.ok) return { ok: true };
      return { ok: false, reason: (r.data && r.data.error) || "rejected", status: r.data && r.data.status };
    } catch (e) {
      return { ok: false, reason: "network" };
    }
  }

  async function disable() {
    try {
      const ep = lsGet(LS.sub);
      let endpoint = "";
      try { endpoint = JSON.parse(ep || "{}").endpoint || ""; } catch (e) {}
      if (endpoint && configured()) {
        try { await post("/unsubscribe", { endpoint: endpoint, auth: lsGet(LS.auth) }); } catch (e) {}
      }
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) await sub.unsubscribe();
    } catch (e) {}
    try {
      localStorage.removeItem(LS.sub);
      localStorage.removeItem(LS.auth);
      localStorage.removeItem(LS.last);
    } catch (e) {}
    S.subscribed = false;
    return true;
  }

  /* كارت صغير في الرئيسية — بيظهر بعد ما يكون سجّل حاجة النهاردة،
     مش أول ما يفتح التطبيق (عشان مفيش إزعاج ومفيش رفض بالغلط). */
  function cardHtml() {
    if (lsGet(LS.hide) === "1") return "";
    const st = state();
    if (st.code !== "off" || !st.ready) return "";
    return '<div class="card tight push-card" id="push-card">' +
      '<div class="row"><div><b>عايز الإشعارات توصلَك والتطبيق مقفول؟</b>' +
      '<div class="tiny muted">وقت الصلاة والورد وأذكار الصباح والمساء — من غير ما تفتح التطبيق.</div></div></div>' +
      '<div class="gap8" style="margin-top:10px">' +
      '<button class="btn primary small" data-action="push-enable">فعّلها</button>' +
      '<button class="btn ghost small" data-action="push-hide">مش دلوقتي</button>' +
      '</div></div>';
  }

  function hideCard() { lsSet(LS.hide, "1"); }

  return {
    enable: enable, sync: sync, done: done, test: test, disable: disable,
    refresh: refresh, state: state, cardHtml: cardHtml, hideCard: hideCard,
    configured: configured, supported: supported, inApp: inApp, isIOS: isIOS, isStandalone: isStandalone,
    /* توافق مع الكود القديم */
    register: function () { return enable(); }
  };
})();
