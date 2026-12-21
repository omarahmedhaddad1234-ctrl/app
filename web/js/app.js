/* =========================================================
   أصلحني — قلب التطبيق
   الحالة، الراوتر، السايد بار، الثيم، المتابعة، التودو، الصلوات
   (صفحات الأذكار/المصحف/نور/المجموعات/الإعدادات في pages.js)
   ========================================================= */
(function () {
  "use strict";

  const CFG = window.ASLEHNI_CONFIG;
  const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

  /* ---------------- الحالة ---------------- */
  const S = {
    profile: null,
    settings: null,
    days: {},          // cache: dateKey -> day
    dateKey: null,
    weekOffset: 0,
    viewMode: "week",
    page: "home",
    params: {},
    counters: {},      // sectionKey -> {date, counts:{}, done:{}}
    adhkarSection: "morning",
    settingsSection: null,
    noorChat: [],
    groups: [],
    group: null,
    groupData: null,
    quranSurah: null,
    quranAyah: null,
    wirdMode: null,
    busy: {},
    timers: {},
    notified: {},
    booted: false
  };
  window.__S = S;

  /* ---------------- أدوات ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------------- أيقونات SVG (بدل الإيموجي) ---------------- */
  const ICONS = {
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c0-3.6 3.4-6.2 7.5-6.2s7.5 2.6 7.5 6.2"/>',
    pin: '<path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-1.6 2.4h15.2z"/><path d="M10 20.4a2.2 2.2 0 0 0 4 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
    palette: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9.6" r="1"/><circle cx="15" cy="9.6" r="1"/><circle cx="9.6" cy="15" r="1"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.2"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M2.6 20c0-3.3 2.9-5.6 6.4-5.6s6.4 2.3 6.4 5.6"/><path d="M16 5.4a3 3 0 0 1 0 5.8M17.6 14.7c2.2.6 3.9 2.4 3.9 5.3"/>',
    checklist: '<path d="M4 6.4l1.8 1.8 3.2-3.2M4 13l1.8 1.8 3.2-3.2M13 7h7M13 14h7M13 20h7"/>',
    lock: '<rect x="4.6" y="10.4" width="14.8" height="9.6" rx="2.4"/><path d="M8.4 10.4V8.2a3.6 3.6 0 0 1 7.2 0v2.2"/>'
  };
  function ico(name, size) {
    const s = size || 18;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" ' +
      'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + '</svg>';
  }
  window.ico = ico;

  function chev(dir, size) {
    const d = dir === "right" ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7";
    const s = size || 16;
    return '<svg viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" ' +
      'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  }
  window.chev = chev;

  function arDigits(s) {
    return String(s).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }
  window.arDigits = arDigits;

  function arNum(n) {
    try { return Number(n).toLocaleString("ar-EG"); } catch (e) { return String(n); }
  }
  function toast(msg, warn) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.toggle("warn", !!warn);
    t.classList.add("show");
    clearTimeout(S.timers.toast);
    S.timers.toast = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }
  /* ---------------- الاهتزاز (هابتيك) ----------------
     الأرقام القديمة كانت 12ms للدوسة و[14,45,22] للخلاص. 12ms تحت
     أقل مدة الموتور بيحسّها فعلاً على معظم موبايلات أندرويد، وبعض
     المتصفحات بترمي النمط القصير خالص، فالدوسة كانت بتعدّي في الهنا.
     بقى: 25ms للدوسة (محسوسة)، و[50,80,220] للخلاص — نبضتين
     قصيرين وبعدهم واحد طويل، يعني 220ms في الآخر عشان تتفرّق عن
     الدوسة العادية وتتحس وانت مش باصص.
     ملاحظة مهمة: iOS (سفاري) مش بيدعم navigator.vibrate خالص،
     والـ WebView جوه تطبيقات تانية (تليجرام/فيسبوك) غالباً بيقفلها.
     فلو مش حاسس بحاجة، التطبيق لازم يتفتح في كروم على أندرويد. */
  const HAPTIC = { tap: 25, done: [50, 80, 220] };
  let hapticNoteShown = false;
  function buzz(kind) {
    const nav = (typeof navigator !== "undefined") ? navigator : null;
    if (!nav || typeof nav.vibrate !== "function") {
      if (!hapticNoteShown) {
        hapticNoteShown = true;
        toast("الاهتزاز مش مدعوم في المتصفح ده — افتح التطبيق في كروم على أندرويد");
      }
      return false;
    }
    try { return nav.vibrate(kind === "done" ? HAPTIC.done.slice() : HAPTIC.tap); }
    catch (e) { return false; }
  }

  function todayKey() { return Prayer.dateKey(new Date()); }
  function shiftDay(key, delta) {
    const p = key.split("-").map(Number);
    return Prayer.dateKey(new Date(p[0], p[1] - 1, p[2] + delta));
  }
  function groupTasks() { return (S.groupData && S.groupData.tasks) || []; }
  function allTasks() { return groupTasks(); }

  /* ---------------- الإعدادات ---------------- */
  const DEFAULT_REMINDERS = {
    wird: { on: true, time: "20:00" },
    morning: { on: true, time: "06:30" },
    evening: { on: true, time: "17:30" },
    kursi: { on: true }
  };

  function loadSettings() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("aslehni.settings") || "{}"); } catch (e) {}
    S.settings = Object.assign({
      lat: CFG.location.lat, lon: CFG.location.lon, city: CFG.location.city,
      method: CFG.method, notif: false, quranSize: 2,
      theme: "auto", targets: {}, reminders: JSON.parse(JSON.stringify(DEFAULT_REMINDERS))
    }, saved);
    S.settings.reminders = Object.assign(JSON.parse(JSON.stringify(DEFAULT_REMINDERS)), saved.reminders || {});
    Prayer.setLocation({ lat: S.settings.lat, lon: S.settings.lon, city: S.settings.city });
    Prayer.setMethod(S.settings.method);
    applyTheme();
  }
  function saveSettings(patch) {
    Object.assign(S.settings, patch);
    try { localStorage.setItem("aslehni.settings", JSON.stringify(S.settings)); } catch (e) {}
    Prayer.setLocation({ lat: S.settings.lat, lon: S.settings.lon, city: S.settings.city });
    Prayer.setMethod(S.settings.method);
    applyTheme();
  }

  /* ---------------- الثيم ---------------- */
  function resolvedTheme() {
    const t = S.settings ? S.settings.theme : "auto";
    if (t === "light" || t === "dark") return t;
    return (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) ? "light" : "dark";
  }
  function applyTheme() {
    const t = resolvedTheme();
    document.documentElement.setAttribute("data-theme", t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#f7f4ec" : "#07221d");
    const knob = $("#theme-knob");
    if (knob) knob.innerHTML = ico(t === "light" ? "sun" : "moon", 13);
    const lbl = $("#theme-label");
    if (lbl) lbl.textContent = t === "light" ? "الوضع النهاري" : "الوضع الليلي";
    const btn = $("#theme-btn");
    if (btn) btn.innerHTML = ico(t === "light" ? "sun" : "moon", 19);
  }
  function toggleTheme() {
    const next = resolvedTheme() === "light" ? "dark" : "light";
    saveSettings({ theme: next });
    toast(next === "light" ? "الوضع النهاري" : "الوضع الليلي");
    render();
  }
  if (window.matchMedia) {
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = function () { if (S.settings && S.settings.theme === "auto") { applyTheme(); render(); } };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
  }

  /* ---------------- التنقل ---------------- */
  const NAV_GROUPS = [
    { title: "اليوم", ids: ["home", "todo"] },
    { title: "العبادة", ids: ["salah", "adhkar", "quran", "tasbih"] },
    { title: "أدوات", ids: ["qibla", "calendar", "fasting"] },
    { title: "حسابي", ids: ["noor", "groups", "settings"] }
  ];

  const NAV = [
    { id: "home", label: "المتابعة", icon: '<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z"/>' },
    { id: "todo", label: "تودو النهاردة", icon: '<path d="M9 3h6v2h3v16H6V5h3zM8 9h8v2H8zm0 4h8v2H8z"/>' },
    { id: "salah", label: "الصلوات", icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.2 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 10l5.4-.8z"/>' },
    { id: "adhkar", label: "الأذكار", icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/>' },
    { id: "quran", label: "المصحف", icon: '<path d="M4 4a2 2 0 0 1 2-2h6v18H6a2 2 0 0 0-2 2zm16 0a2 2 0 0 0-2-2h-6v18h6a2 2 0 0 1 2 2z"/>' },
    { id: "noor", label: "نور", icon: '<path d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2zm3 5h10v2H7zm0 4h7v2H7z"/>' },
    { id: "groups", label: "مجموعاتي", icon: '<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm7 1a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3.3 3.1-6 7-6s7 2.7 7 6v1H2zm15.5-5.2c2.6.6 4.5 2.6 4.5 5.2v1h-5v-1c0-2-.7-3.8-1.9-5.1z"/>' },
    { id: "qibla", label: "القبلة", icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm3.6 6.4-2.1 5.1-5.1 2.1 2.1-5.1z"/>' },
    { id: "tasbih", label: "السبحة", icon: '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12zm0 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/>' },
    { id: "calendar", label: "تقويم الشهر", icon: '<path d="M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm1 5v10h12V9zM7 2h2v3H7zm8 0h2v3h-2z"/>' },
    { id: "fasting", label: "الصيام", icon: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3a7 7 0 0 1 0 14 7 7 0 0 1 0-14zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>' },
    { id: "settings", label: "الإعدادات", icon: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9.4 4a7.6 7.6 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7.7 7.7 0 0 0-2-1.2L16.6 3h-4l-.4 2.5c-.7.3-1.4.7-2 1.2l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1c.6.5 1.3.9 2 1.2l.4 2.5h4l.4-2.5c.7-.3 1.4-.7 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>' }
  ];

  function renderNav() {
    const nav = $("#sb-nav");
    if (!nav) return;
    const byId = {};
    NAV.forEach(function (n) { byId[n.id] = n; });
    nav.innerHTML = NAV_GROUPS.map(function (g) {
      const items = g.ids.map(function (id) {
        const n = byId[id];
        if (!n) return "";
        return '<button class="sb-item ' + (S.page === id ? "active" : "") + '" data-go="' + id + '">' +
          '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">' + n.icon + '</svg>' +
          '<span>' + n.label + '</span></button>';
      }).join("");
      return '<div class="sb-group"><div class="sb-group-t">' + g.title + '</div>' + items + '</div>';
    }).join("");
  }

  function openSidebar() { $("#sidebar").classList.add("open"); $("#scrim").classList.add("on"); }
  function closeSidebar() { $("#sidebar").classList.remove("open"); $("#scrim").classList.remove("on"); }

  function titleFor(page) {
    const map = {
      home: "المتابعة", todo: "تودو النهاردة", salah: "الصلوات", adhkar: "الأذكار",
      quran: "المصحف", noor: "نور", groups: "مجموعاتي", settings: "الإعدادات",
      qibla: "القبلة", tasbih: "السبحة", calendar: "تقويم الشهر", fasting: "الصيام"
    };
    return map[page] || "أصلحني";
  }

  function go(page, params) {
    S.page = page;
    S.params = params || {};
    closeSidebar();
    $$(".view").forEach(function (v) { v.classList.remove("active"); });
    const el = $("#view-" + page);
    if (el) el.classList.add("active");
    const tb = $("#tb-title");
    if (tb) tb.textContent = titleFor(page);
    renderNav();
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    updateChrome();
    if (S.page === "home") renderHome();
    else if (S.page === "todo") renderTodo();
    else if (S.page === "salah") renderSalah();
    else if (S.page === "adhkar" && window.renderAdhkar) window.renderAdhkar();
    else if (S.page === "quran" && window.renderQuran) window.renderQuran();
    else if (S.page === "noor" && window.renderNoor) window.renderNoor();
    else if (S.page === "groups" && window.renderGroups) window.renderGroups();
    else if (S.page === "settings" && window.renderSettings) window.renderSettings();
    else if (S.page === "qibla" && window.renderQibla) window.renderQibla();
    else if (S.page === "tasbih" && window.renderTasbih) window.renderTasbih();
    else if (S.page === "calendar" && window.renderCalendar) window.renderCalendar();
    else if (S.page === "fasting" && window.renderFasting) window.renderFasting();
  }

  function updateChrome() {
    const p = S.profile || {};
    const name = p.name || "صاحبي";
    const pts = (p.points || 0);
    const pill = $("#points-pill");
    if (pill) pill.innerHTML = "<span>" + arNum(pts) + "</span><span class=\"dot-sep\">نقطة</span>";
    const sn = $("#sb-name"); if (sn) sn.textContent = name;
    const ss = $("#sb-sub"); if (ss) ss.textContent = arNum(pts) + " نقطة · " + arNum(todayPoints()) + " النهاردة";
    const av = $("#sb-avatar"); if (av) av.textContent = (name.trim()[0] || "ع");
  }

  function todayPoints() {
    const d = S.days[todayKey()];
    return Tracker.pointsForDay(d, allTasks());
  }

  /* ---------------- الأيام ---------------- */
  async function dayFor(key) {
    if (S.days[key]) return S.days[key];
    const d = await Store.getDay(key);
    d.tasks = Tracker.migrate(d.tasks);
    S.days[key] = d;
    return d;
  }
  async function loadWeek() {
    const keys = Tracker.weekDays(S.weekOffset).map(function (d) { return d.key; });
    const map = await Store.getDays(keys);
    keys.forEach(function (k) {
      const d = map[k] || { tasks: {} };
      d.tasks = Tracker.migrate(d.tasks);
      S.days[k] = d;
    });
  }

  /* ---------------- تعديل الحالة والنقاط ----------------
     النقاط = فرق مجموع اليوم قبل وبعد. عشان كده الضغط مرتين
     على نفس الحاجة ما يزوّدش النقاط مرتين. */
  async function mutate(key, id, value, opts) {
    if (Store.isGuest()) { guestPopup(); return null; }
    const lock = key + "|" + id;
    if (S.busy[lock]) return null;
    S.busy[lock] = true;
    try {
      const before = Tracker.pointsForDay(await dayFor(key), allTasks());
      const updated = await Store.setTask(key, id, value);
      updated.tasks = Tracker.migrate(updated.tasks);
      S.days[key] = updated;
      const after = Tracker.pointsForDay(updated, allTasks());
      const delta = after - before;
      // Store.addPoints هو اللي بيحدّث profile.points — مش بنزوّدها هنا تاني
      if (delta) await Store.addPoints(delta);
      if (value && Tracker.ITEMS[id] && Tracker.ITEMS[id].type === "prayer") {
        await bumpStreak(key);
        // قول للسيرفر إن الصلاة اتسجلت عشان يبطل تنبيه «لسه مصليتش»
        if (window.Push && key === todayKey()) Push.done(id);
      }
      return { delta: delta, day: updated };
    } finally {
      setTimeout(function () { delete S.busy[lock]; }, 120);
    }
  }

  async function bumpStreak(key) {
    const s = Object.assign({ count: 0, last: null }, (S.profile && S.profile.streak) || {});
    if (s.last === key) return;
    s.count = (s.last === shiftDay(key, -1)) ? (s.count || 0) + 1 : 1;
    s.last = key;
    await Store.saveProfile({ streak: s });
    S.profile.streak = s;
  }

  function streakCount() {
    const s = (S.profile && S.profile.streak) || null;
    if (!s || !s.last) return 0;
    const t = todayKey();
    if (s.last === t || s.last === shiftDay(t, -1)) return s.count || 0;
    return 0;
  }
  function savesInfo() {
    const month = todayKey().slice(0, 7);
    let sv = (S.profile && S.profile.saves) || { month: month, used: 0, days: [] };
    if (sv.month !== month) sv = { month: month, used: 0, days: [] };
    return { month: month, used: sv.used || 0, left: Math.max(0, 3 - (sv.used || 0)), days: sv.days || [] };
  }
  async function useSave(key) {
    const info = savesInfo();
    if (info.left <= 0) return toast("خلصت الـ 3 saves بتوع الشهر ده", true);
    const diff = Math.round((new Date(todayKey()) - new Date(key)) / 86400000);
    if (diff < 0 || diff > 3) return toast("الـ save بيشتغل لأيام آخر 3 أيام بس", true);
    const d = await dayFor(key);
    const marked = PRAYERS.filter(function (k) { return (d.tasks || {})[k]; }).length;
    if (marked > 0) return toast("اليوم ده فيه صلوات مسجلة، مش محتاج save", true);
    await Store.markSaved(key);
    const sv = { month: info.month, used: info.used + 1, days: info.days.concat([key]) };
    await Store.saveProfile({ saves: sv });
    S.profile.saves = sv;
    const s = Object.assign({ count: 0, last: null }, S.profile.streak || {});
    if (!s.last || s.last < key) { s.last = key; await Store.saveProfile({ streak: s }); S.profile.streak = s; }
    toast("تمام، اليوم ده محفوظ");
    render();
  }

  /* ---------------- المتابعة ---------------- */
  function isFriday(d) { return (d || new Date()).getDay() === 5; }

  function heroCard(st) {
    if (!st.next) return "";
    const ms = Math.max(0, st.next.at - new Date());
    return '<div class="hero">' +
      '<div class="row"><div>' +
        '<div class="label">الصلاة الجاية</div>' +
        '<div class="name">' + Prayer.NAMES[st.next.key] + '</div>' +
        '<div class="time">' + Prayer.fmt(st.next.at) + '</div>' +
      '</div><div class="cd" id="cd">' + Prayer.countdown(ms) + '</div></div>' +
      '<div class="meta"><span>فاضل ' + arDigits(Prayer.humanLeft(ms)) + '</span><span>' + esc(S.settings.city) + '</span><span>القبلة ' + Math.round(st.qibla) + '°</span></div>' +
      '</div>';
  }

  function reminderStrip() {
    const d = S.days[todayKey()] || { tasks: {} };
    const now = new Date();
    const items = [];
    const rm = S.settings.reminders;
    if (rm.morning.on && !Tracker.isDone(d, "adhkar_morning")) items.push({ id: "morning", txt: "أذكار الصباح مستنياك", go: "adhkar" });
    if (rm.evening.on && now.getHours() >= 15 && !Tracker.isDone(d, "adhkar_evening")) items.push({ id: "evening", txt: "أذكار المساء", go: "adhkar" });
    if (rm.wird.on && !Tracker.isDone(d, "wird_read")) items.push({ id: "wird", txt: "ورد القرآن النهاردة", go: "quran" });
    if (rm.kursi.on) {
      const missing = PRAYERS.filter(function (k) { return !Tracker.isDone(d, "kursi_" + k); });
      if (missing.length && now > Prayer.state().times.maghrib) items.push({ id: "kursi", txt: "آية الكرسي بعد كل صلاة", go: "salah" });
    }
    if (!items.length) return "";
    return '<div class="card tight" style="padding:12px 14px">' + items.map(function (it) {
      return '<div class="row" style="padding:4px 0"><div style="font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:7px">' + ico("bell", 16) + ' ' + esc(it.txt) + '</div>' +
        '<button class="btn small soft" data-go="' + it.go + '">افتح</button></div>';
    }).join("") + '</div>';
  }

  function weekBar() {
    const days = Tracker.weekDays(S.weekOffset);
    const from = days[0].date, to = days[6].date;
    const fmt = function (d) { return d.getDate() + "/" + (d.getMonth() + 1); };
    return '<div class="week-bar">' +
      '<div class="seg">' +
        '<button data-action="view-mode" data-v="week" class="' + (S.viewMode === "week" ? "on" : "") + '">الأسبوع</button>' +
        '<button data-action="view-mode" data-v="day" class="' + (S.viewMode === "day" ? "on" : "") + '">اليوم</button>' +
      '</div>' +
      '<div class="week-nav">' +
        '<button class="nav-arrow" data-action="week-prev" aria-label="الأسبوع اللي فات">' + chev("right", 18) + '</button>' +
        '<span class="lbl">' + (S.weekOffset === 0 ? "الأسبوع ده" : fmt(from) + " – " + fmt(to)) + '</span>' +
        '<button class="nav-arrow" data-action="week-next" aria-label="الأسبوع الجاي" ' + (S.weekOffset >= 0 ? "disabled" : "") + '>' + chev("left", 18) + '</button>' +
      '</div></div>';
  }

  function cellHTML(key, id, todayKeyStr, isFuture) {
    const day = S.days[key] || { tasks: {} };
    const done = Tracker.isDone(day, id);
    const late = Tracker.isLate(day, id);
    const cls = ["dot"];
    if (done) cls.push("done");
    if (late) cls.push("late");
    if (isFuture) cls.push("future");
    if (key === todayKeyStr) cls.push("today");
    const label = Tracker.label(id);
    return '<div class="cell' + (key === todayKeyStr ? " today" : "") + '">' +
      '<button class="' + cls.join(" ") + '" data-action="cell" data-key="' + key + '" data-id="' + id + '"' +
      (isFuture ? " disabled" : "") + ' aria-label="' + esc(label) + ' — ' + esc(key) + '" title="' + esc(label) + '"></button></div>';
  }

  function gridCard(g) {
    const todayKeyStr = todayKey();
    const days = Tracker.weekDays(S.weekOffset);
    const dayByKey = {};
    days.forEach(function (d) { dayByKey[d.key] = d; });

    if (S.viewMode === "day") {
      const t = days.filter(function (d) { return d.key === todayKeyStr; })[0] || days[6];
      const ids = g.transposed ? g.rows : g.cols;
      const doneCount = ids.filter(function (id) { return Tracker.isDone(S.days[t.key] || { tasks: {} }, id); }).length;
      return '<div class="tracker"><div class="tk-head"><div><h3>' + esc(g.title) + '</h3>' +
        '<div class="th-sub">' + esc(g.sub || "") + '</div></div>' +
        '<span class="th-count">' + arNum(doneCount) + ' / ' + arNum(ids.length) + '</span></div>' +
        '<div class="day-grid">' + ids.map(function (id) {
          const d = S.days[t.key] || { tasks: {} };
          const done = Tracker.isDone(d, id), late = Tracker.isLate(d, id);
          return '<button class="day-cell ' + (done ? "done" : "") + ' ' + (late ? "late" : "") + '" data-action="cell" data-key="' + t.key + '" data-id="' + id + '">' +
            '<span class="dot ' + (done ? "done" : "") + (late ? " late" : "") + '" style="pointer-events:none"></span>' +
            '<span class="lbl">' + esc(Tracker.short(id)) + '</span></button>';
        }).join("") + '</div></div>';
    }

    // عرض الأسبوع
    let cols, rows, transposed = !!g.transposed;
    if (transposed) {
      cols = days.map(function (d) { return d; });
      rows = g.rows;
    } else {
      cols = g.cols.map(function (id) { return { id: id, label: Tracker.short(id), full: Tracker.label(id) }; });
      rows = days;
    }
    const n = cols.length;
    const head = '<div class="hcell"></div>' + cols.map(function (c) {
      if (transposed) {
        return '<div class="hcell ' + (c.key === todayKeyStr ? "colhdr-today" : "") + '">' + esc(c.short) + '</div>';
      }
      return '<div class="hcell" title="' + esc(c.full) + '">' + esc(c.label) + '</div>';
    }).join("");

    const body = rows.map(function (r) {
      if (transposed) {
        return '<div class="dcell" title="' + esc(Tracker.label(r)) + '">' + esc(Tracker.short(r)) + '</div>' +
          days.map(function (d) {
            const future = new Date(d.key) > new Date(todayKey());
            return cellHTML(d.key, r, todayKeyStr, future);
          }).join("");
      }
      const future = new Date(r.key) > new Date(todayKey());
      return '<div class="dcell ' + (r.key === todayKeyStr ? "today" : "") + '">' + esc(r.short) + '</div>' +
        g.cols.map(function (id) { return cellHTML(r.key, id, todayKeyStr, future); }).join("");
    }).join("");

    const ids = transposed ? rows : g.cols;
    const total = ids.length * 7;
    let doneCount = 0;
    days.forEach(function (d) {
      ids.forEach(function (id) { if (Tracker.isDone(S.days[d.key] || { tasks: {} }, id)) doneCount++; });
    });

    return '<div class="tracker"><div class="tk-head"><div><h3>' + esc(g.title) + '</h3>' +
      '<div class="th-sub">' + esc(g.sub || "") + '</div></div>' +
      '<span class="th-count">' + arNum(doneCount) + ' / ' + arNum(total) + '</span></div>' +
      '<div class="tk-scroll"><div class="tg' + (transposed ? " phrases" : "") + '" style="grid-template-columns:' + (transposed ? 96 : 56) + 'px repeat(' + n + ',minmax(30px,1fr))">' +
      head + body + '</div></div></div>';
  }

  function streakCard() {
    const n = streakCount();
    const info = savesInfo();
    const yest = shiftDay(todayKey(), -1);
    let html = '<div class="card tight"><div class="row">' +
      '<div><h3 style="margin:0">السترك: ' + arNum(n) + ' يوم</h3>' +
      '<div class="tiny muted">لو يوم كامل عدّ من غير ولا صلاة، السلسلة تتكسر.</div></div>' +
      '<div class="points-pill" style="font-size:13px">Saves ' + arNum(info.left) + '/3</div></div>';
    if (info.left > 0 && n === 0) {
      html += '<button class="btn ghost small" style="margin-top:10px" data-action="save-day" data-day="' + yest + '">استخدم Save على إمبارح</button>';
    }
    html += '</div>';
    return html;
  }

  function fastingCard() {
    const tomorrow = new Date(Date.now() + 86400000);
    const hij = Prayer.hijriParts(tomorrow);
    const dow = tomorrow.getDay();
    const reasons = [];
    if (hij) {
      if (hij.month === 9) reasons.push("رمضان");
      if (hij.day === 13 || hij.day === 14 || hij.day === 15) reasons.push("الأيام البيض");
      if (hij.month === 12 && hij.day === 9) reasons.push("يوم عرفة");
      if (hij.month === 1 && hij.day === 10) reasons.push("عاشوراء");
      if (hij.month === 8) reasons.push("شعبان");
    }
    if (dow === 1) reasons.push("الاتنين");
    if (dow === 4) reasons.push("الخميس");
    if (!reasons.length) return "";
    return '<div class="note"><b>بكرة صيام سنة</b> (' + esc(reasons.join(" + ")) + ') — ' +
      esc(Prayer.weekdayAr(tomorrow)) + ' ' + esc(Prayer.hijri(tomorrow)) + '. لو هتصوم، اتسحّر وانوِ.</div>';
  }

  function fridayCard() {
    if (!isFriday()) return "";
    return '<div class="note" style="margin-bottom:12px"><b>النهاردة جمعة</b> — متنساش سورة الكهف، وأكتر من الصلاة على النبي ﷺ. ' +
      '<a href="#" data-action="open-surah" data-n="18">افتح سورة الكهف</a></div>';
  }

  function weeklyCard() {
    const days = Tracker.weekDays(0);
    let ontime = 0, late = 0, missed = 0, points = 0, best = null;
    const bars = days.map(function (d) {
      const day = S.days[d.key] || { tasks: {} };
      const p = Tracker.pointsForDay(day, allTasks());
      points += p;
      PRAYERS.forEach(function (k) {
        if (day.tasks[k] === "ontime") ontime++;
        else if (day.tasks[k] === "late") late++;
        else missed++;
      });
      if (!best || p > best.p) best = { p: p, label: d.short };
      return { d: d, p: p };
    });
    const max = Math.max.apply(null, bars.map(function (b) { return b.p; }).concat([1]));
    return '<div class="card"><div class="card-head"><h2>ملخص الأسبوع</h2><span class="sub">' + arNum(points) + ' نقطة</span></div>' +
      '<div style="display:flex;gap:6px;align-items:flex-end;height:78px;margin-bottom:10px">' +
      bars.map(function (b) {
        const h = Math.max(6, Math.round(b.p / max * 66));
        return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">' +
          '<div style="width:100%;height:' + h + 'px;background:' + (b.p ? "var(--green)" : "var(--surface-3)") + ';border-radius:6px 6px 2px 2px"></div>' +
          '<div class="tiny muted">' + esc(b.d.short) + '</div></div>';
      }).join("") + '</div>' +
      '<div class="row tiny muted" style="flex-wrap:wrap;gap:10px">' +
        '<span>في وقتها <b style="color:var(--green)">' + arNum(ontime) + '</b></span>' +
        '<span>متأخرة <b style="color:var(--gold-ink)">' + arNum(late) + '</b></span>' +
        '<span>فايتة <b style="color:var(--red)">' + arNum(missed) + '</b></span>' +
        '<span>النقاط <b>' + arNum(points) + '</b></span>' +
      '</div>' +
      (best && best.p ? '<div class="tiny muted" style="margin-top:8px">أحسن يوم: ' + esc(best.label) + '</div>' : "") +
      '</div>';
  }

  /* كارت تفعيل الإشعارات: بيظهر بس بعد ما يكون سجّل حاجة النهاردة
     (يعني التطبيق مستخدم فعلاً)، ومش أول ما يفتح. */
  function pushCardSlot() {
    if (!window.Push) return "";
    const d = S.days[todayKey()] || { tasks: {} };
    if (!Object.keys(d.tasks || {}).length) return "";
    return Push.cardHtml();
  }

  function renderHome() {
    const st = Prayer.state();
    const groups = Tracker.GROUPS;
    let html = heroCard(st) + reminderStrip() + pushCardSlot() + fridayCard() + weekBar();
    html += '<div class="trackers">' + groups.map(gridCard).join("") + '</div>';
    html += '<div class="verse">{وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۖ وَإِنَّهَا لَكَبِيرَةٌ إِلَّا عَلَى الْخَاشِعِينَ}</div>';
    html += '<div class="grid-2">' + streakCard() + (fastingCard() || weeklyCard()) + '</div>';
    if (fastingCard()) html += weeklyCard();
    $("#view-home").innerHTML = html;
  }

  /* ---------------- تودو النهاردة ---------------- */
  function renderTodo() {
    const d = S.days[todayKey()] || { tasks: {} };
    const items = Tracker.itemsForDay(new Date());
    const pts = Tracker.pointsForDay(d, allTasks());
    const doneCount = items.filter(function (it) { return Tracker.isDone(d, it.id); }).length;

    let html = '<div class="card tight">' +
      '<div class="row"><div><h3 style="margin:0">النهاردة</h3>' +
      '<div class="tiny muted">' + arNum(doneCount) + ' من ' + arNum(items.length) + ' خلصت · ' + arNum(pts) + ' نقطة</div></div>' +
      '<div class="points-pill">' + arNum(Math.round(doneCount / Math.max(items.length, 1) * 100)) + '%</div></div>' +
      '<div class="todo-progress" style="margin-top:10px"><i style="width:' + Math.round(doneCount / Math.max(items.length, 1) * 100) + '%"></i></div></div>';

    const F = S.todoFilter || "all";
    const chips = [["all", "الكل"], ["todo", "المتبقي"], ["done", "المنجز"]].concat(
      Tracker.TODO_GROUPS.filter(function (g) { return g.id !== "kursi"; }).map(function (g) { return [g.id, g.title]; }));
    html += '<div class="filters" style="display:flex;flex-wrap:wrap;gap:8px;margin:12px 0">' + chips.map(function (c) {
      return '<button class="btn small ' + (F === c[0] ? "primary" : "ghost") + '" data-action="todo-filter" data-f="' + c[0] + '">' + esc(c[1]) + '</button>';
    }).join("") + '</div>';
    function show(it) {
      const dn = Tracker.isDone(d, it.id);
      if (F === "all") return true;
      if (F === "done") return dn;
      if (F === "todo") return !dn;
      return it.group === F;
    }
    html += '<div class="todo-card">';
    Tracker.TODO_GROUPS.forEach(function (g) {
      if (g.id === "kursi") return; // آية الكرسي بقت عمود جوه كل صلاة
      const list = items.filter(function (it) { return it.group === g.id && it.id !== "dua_yaseen" && show(it); });
      if (!list.length) return;
      const all = items.filter(function (it) { return it.group === g.id; });
      const doneG = all.filter(function (it) { return Tracker.isDone(d, it.id); }).length;
      html += '<div class="todo-group-head"><span>' + esc(g.title) + '</span><span>' + arNum(doneG) + '/' + arNum(all.length) + '</span></div>';
      html += list.map(function (it) {
        const done = Tracker.isDone(d, it.id);
        if (it.type === "prayer") {
          const v = (d.tasks || {})[it.id], k = "kursi_" + it.id;
          const b = function (act, id, v2, on, txt) {
            return '<button class="btn small ' + (on ? "primary" : "ghost") + '" data-action="' + act + '" data-id="' + id + '" data-v="' + v2 + '" data-t="' + id + '">' + txt + '</button>';
          };
          return '<div class="todo-item ' + (done ? "done" : "") + '" style="flex-wrap:wrap;gap:8px"><span class="t-txt"><span class="t-title">' + esc(it.label) + '</span></span>' +
            '<span style="display:flex;gap:6px;flex-wrap:wrap">' +
            b("todo-prayer", it.id, "ontime", v === "ontime", "صليت في الوقت") +
            b("todo-prayer", it.id, "late", v === "late", "قضيتها") +
            b("toggle-task", k, "t", !!(d.tasks || {})[k], "آية الكرسي بعدها") + '</span></div>';
        }
        const sub = it.sub || (done ? "تم" : "دوس عشان تعملها");
        const manual = !it.derived && it.id !== "sunna_revive"; // دول بيتحسبوا من صفحتهم
        return '<div class="todo-item ' + (done ? "done" : "") + '">' +
          '<button type="button" class="tick" aria-label="' + esc(it.label) + '" data-action="' + (manual ? "toggle-task" : "todo-go") + '" data-t="' + it.id + '" data-id="' + it.id + '"></button>' +
          '<button type="button" class="todo-body" data-action="todo-go" data-id="' + it.id + '">' +
          '<span class="t-txt"><span class="t-title">' + esc(it.label) + '</span>' +
          '<span class="t-sub">' + esc(sub) + '</span></span><span class="t-pts">+' + arNum(it.points) + '</span>' +
          '<span class="t-go">' + chev("left", 15) + '</span></button></div>';
      }).join("");
    });
    html += '</div>';
    if (F === "all" || F === "extra" || F === "todo" || F === "done") {
      const dd = Tracker.isDone(d, "dua_yaseen");
      html += '<div class="card" style="text-align:center;line-height:2"><h3 style="margin-top:0">دعاء</h3>' +
        'اللهم اغفر لياسين محمود وارحمه، وعافه واعف عنه، وأكرم نزله ووسّع مدخله، واغسله بالماء والثلج والبرد، ' +
        'ونقّه من الخطايا كما ينقّى الثوب الأبيض من الدنس، وأبدله دارًا خيرًا من داره، ونوّر له في قبره. رحمه الله.' +
        '<button class="btn ' + (dd ? "primary" : "ghost") + ' block" style="margin-top:12px" data-action="toggle-task" data-t="dua_yaseen">' + (dd ? "دعيت له" : "دعيت له؟") + '</button></div>';
    }
    $("#view-todo").innerHTML = html;
  }

  function todoGo(id) {
    const it = Tracker.ITEMS[id];
    if (!it) return;
    const g = it.go || {};
    if (g.action === "pick-sunnah") return pickSunnah();
    if (g.page === "adhkar") { S.adhkarSection = g.section || "morning"; return go("adhkar", { focus: g.focus }); }
    if (g.page === "quran") {
      if (g.surah) { S.wirdMode = null; return openSurah(g.surah); }
      return go("quran", { mode: g.mode });
    }
    if (g.page === "salah") return go("salah", { focus: g.focus });
    return go("home");
  }

  /* ---------------- الصلوات ---------------- */
  function prayerWindowEnd(st, k) {
    switch (k) {
      case "fajr": return st.times.sunrise;
      case "dhuhr": return st.times.asr;
      case "asr": return st.times.maghrib;
      case "maghrib": return st.times.isha;
      case "isha": return st.next && st.next.key === "fajr" ? st.next.at : null;
    }
    return null;
  }

  function renderSalah() {
    const st = Prayer.state();
    const d = S.days[todayKey()] || { tasks: {} };
    const t = d.tasks || {};
    const now = new Date();
    let html = '<div class="card"><div class="card-head"><h2>صلوات النهاردة</h2><span class="sub">' + esc(S.settings.city) + '</span></div>';

    PRAYERS.forEach(function (k) {
      const at = st.times[k];
      const end = prayerWindowEnd(st, k);
      const started = now >= at;
      const ended = end ? now > end : false;
      const mark = t[k];
      const state = mark === "ontime" ? "في وقتها" : mark === "late" ? "متأخرة" : (started ? (ended ? "الوقت خلص — تقدر تسجلها متأخرة" : "وقتها شغال") : "لسه مجاش");
      html += '<div class="prayer-row ' + (mark ? "done" : "") + '">' +
        '<div class="prayer-top"><div class="p-name">' + Prayer.NAMES[k] + '<small>' + state + '</small></div>' +
        '<div class="p-time">' + Prayer.fmt(at) + '</div></div>' +
        '<div class="chips">' +
          '<button class="chip ' + (mark === "ontime" ? "on" : "") + '" data-action="mark-prayer" data-p="' + k + '" data-v="ontime"' + (started ? "" : " disabled") + '>صليتها في وقتها +' + Tracker.PTS.ontime + '</button>' +
          '<button class="chip late ' + (mark === "late" ? "on" : "") + '" data-action="mark-prayer" data-p="' + k + '" data-v="late"' + (started ? "" : " disabled") + '>متأخرة +' + Tracker.PTS.late + '</button>' +
          (mark ? '<button class="chip small" data-action="mark-prayer" data-p="' + k + '" data-v="">مسح</button>' : "") +
        '</div>';
      if (Tracker.SUNNAH[k] && Tracker.SUNNAH[k].length) {
        html += '<div class="chips">' + Tracker.SUNNAH[k].map(function (s) {
          return '<button class="chip small ' + (t[s.id] ? "on" : "") + '" data-action="toggle-task" data-t="' + s.id + '">' + esc(s.label) + ' +' + s.pts + '</button>';
        }).join("") + '</div>';
      }
      html += '<div class="chips">' +
        '<button class="chip small ' + (t["kursi_" + k] ? "on" : "") + '" data-action="toggle-task" data-t="kursi_' + k + '">آية الكرسي بعدها +' + Tracker.PTS.kursi + '</button>' +
        '</div>';
      html += '</div>';
    });

    html += '<div class="prayer-row"><div class="prayer-top"><div class="p-name">الشروق<small>نهاية وقت الفجر — مش صلاة</small></div>' +
      '<div class="p-time">' + Prayer.fmt(st.times.sunrise) + '</div></div></div>';
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h2>النوافل</h2><span class="sub">+٤ لكل واحدة</span></div><div class="chips">' +
      ["duha", "witr", "qiyam"].map(function (id) {
        return '<button class="chip ' + (t[id] ? "on" : "") + '" data-action="toggle-task" data-t="' + id + '">' + esc(Tracker.label(id)) + ' +' + Tracker.PTS[id] + '</button>';
      }).join("") + '</div>' +
      '<p class="tiny muted" style="margin:10px 0 0">الضحى بعد الشروق لحد قبل الظهر. الوتر بعد العشاء لحد الفجر. القيام آخر الليل ولو ركعتين.</p></div>';

    // الليل والنهي (من المصلي)
    const tomorrow = Prayer.forDate(new Date(Date.now() + 86400000));
    const maghrib = st.times.maghrib, fajrNext = tomorrow.fajr;
    const nightMs = fajrNext - maghrib;
    const midnight = new Date(maghrib.getTime() + nightMs / 2);
    const lastThird = new Date(maghrib.getTime() + (nightMs * 2) / 3);
    html += '<div class="card"><div class="card-head"><h2>الليل وأوقات النهي</h2></div>' +
      '<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>منتصف الليل الشرعي</span><b class="num">' + Prayer.fmt(midnight) + '</b></div>' +
      '<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>الثلث الأخير من الليل</span><b class="num" style="color:var(--green)">' + Prayer.fmt(lastThird) + '</b></div>' +
      '<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)"><span>الشروق</span><b class="num">' + Prayer.fmt(st.times.sunrise) + '</b></div>' +
      '<div class="row" style="padding:8px 0"><span>الغروب (المغرب)</span><b class="num">' + Prayer.fmt(st.times.maghrib) + '</b></div>' +
      '<p class="tiny muted" style="margin:12px 0 0">أوقات النهي: بعد صلاة الفجر لحد الشروق، ووقت الشروق، ووقت الزوال، وبعد صلاة العصر لحد المغرب. ' +
      'الثلث الأخير بيتحسب من المغرب لحد فجر اليوم اللي بعده.</p>' +
      '<a class="btn ghost block" style="margin-top:12px;text-align:center" target="_blank" rel="noopener" ' +
      'href="https://www.google.com/maps/search/' + encodeURIComponent("مسجد قريب") + '/@' + S.settings.lat + ',' + S.settings.lon + ',15z">أقرب مسجد على الخريطة</a></div>';

    $("#view-salah").innerHTML = html;
  }

  async function markPrayer(p, v) {
    const st = Prayer.state();
    let value = v || null;
    if (value === "ontime") {
      const end = prayerWindowEnd(st, p);
      if (end && new Date() > end) {
        value = "late";
        toast("وقت " + Prayer.NAMES[p] + " خلص — سجلناها متأخرة", true);
      }
    }
    const r = await mutate(todayKey(), p, value);
    if (r && r.delta > 0) toast("+" + r.delta + " نقطة");
    render();
  }

  async function toggleTask(id, value) {
    const day = await dayFor(todayKey());
    const next = (typeof value === "boolean") ? value : !Tracker.isDone(day, id);
    const r = await mutate(todayKey(), id, next ? true : null);
    if (r && r.delta > 0) toast("+" + r.delta + " نقطة");
    render();
  }

  /* الضغط على دايرة في الشبكة */
  async function cellTap(key, id) {
    if (new Date(key) > new Date(todayKey())) return toast("مش ينفع تسجل يوم لسه مجاش", true);
    const day = await dayFor(key);
    const it = Tracker.ITEMS[id];
    const done = Tracker.isDone(day, id);
    if (it && it.type === "prayer") {
      let value = null;
      if (!done) {
        if (key === todayKey()) {
          const st = Prayer.state();
          const end = prayerWindowEnd(st, id);
          value = (end && new Date() > end) ? "late" : "ontime";
        } else {
          value = "late"; // يوم فايت: بنسجله كقضاء
        }
      }
      const r = await mutate(key, id, value);
      if (r && r.delta > 0) toast("+" + r.delta + " نقطة");
      render();
      return;
    }
    // الأذكار والورد والنوافل: الضغطة بتوديه يعملها
    if (!done && it && it.go) {
      return todoGo(id);
    }
    const r2 = await mutate(key, id, done ? null : true);
    if (r2 && r2.delta > 0) toast("+" + r2.delta + " نقطة");
    render();
  }

  /* ---------------- ورقة إحياء سنة ---------------- */
  function openSheet(html) {
    $("#sheet").innerHTML = html;
    $("#sheet-wrap").classList.remove("hidden");
  }
  function closeSheet() { $("#sheet-wrap").classList.add("hidden"); }

  /* بوب أب الضيف: أي حاجة محتاجة حساب */
  function guestPopup() {
    openSheet('<h3 style="margin-top:0">سجّل الآن</h3>' +
      '<p class="muted">الميزة دي محتاجة حساب عشان نحفظ صلاتك ونقاطك.</p>' +
      '<button class="btn primary block" data-action="guest-register">سجل الآن</button>' +
      '<button class="btn ghost block" style="margin-top:8px" data-action="close-sheet">لاحقاً</button>');
  }

  async function pickSunnah() {
    const d = S.days[todayKey()] || { tasks: {} };
    const idx = (d.tasks.sunna_pick || 0) % SUNNAH_IDEAS.length;
    openSheet('<h3>إحياء سنة مهجورة</h3>' +
      '<div class="sh-sub">اختار سنة تعملها النهاردة — النقاط بتوصل أول ما تختار.</div>' +
      SUNNAH_IDEAS.map(function (s, i) {
        return '<button class="sheet-item" data-action="do-sunnah" data-i="' + i + '">• ' + esc(s) + '</button>';
      }).join("") +
      (d.tasks.sunna_revive ? '<button class="btn danger block" style="margin-top:14px" data-action="undo-sunnah">شيل تسجيل النهاردة</button>' : "") +
      '<p class="tiny muted" style="margin-top:12px">الاقتراح اللي في النص: ' + esc(SUNNAH_IDEAS[idx]) + '</p>');
  }

  async function doSunnah(i) {
    const key = todayKey();
    const day = await dayFor(key);
    const before = Tracker.pointsForDay(day, allTasks());
    const updated = await Store.setTask(key, "sunna_revive", SUNNAH_IDEAS[i]);
    updated.tasks = Tracker.migrate(updated.tasks);
    S.days[key] = updated;
    const delta = Tracker.pointsForDay(updated, allTasks()) - before;
    if (delta) await Store.addPoints(delta);
    closeSheet();
    toast("+" + delta + " نقطة — " + SUNNAH_IDEAS[i]);
    render();
  }

  /* ---------------- الإشعارات ---------------- */
  /* تفعيل الإشعارات: بيطلب الإذن، بيسجّل اشتراك Push حقيقي على السيرفر،
     وبيخلّي تذكيرات التطبيق (وهو مفتوح) شغالة كمان. */
  async function askNotifPermission() {
    if (!window.Push) { toast("الإشعارات مش محمّلة", true); return false; }
    const st = Push.state();
    if (st.code === "on") { saveSettings({ notif: true }); toast("الإشعارات شغالة خلاص"); return true; }
    if (!st.canEnable) { toast(st.title + " — " + st.detail, true); return false; }
    const r = await Push.enable();
    await Push.refresh();
    if (r.ok) {
      saveSettings({ notif: true });
      toast("تمام — هتوصلك حتى لو التطبيق مقفول");
      return true;
    }
    if (r.reason === "denied") toast("الإشعارات مرفوضة من المتصفح — افتحها من إعدادات الموقع", true);
    else if (r.reason === "dismissed") toast("من غير إذن مفيش إشعارات", true);
    else toast("مش قادر أسجّل الإشعارات: " + (r.error || r.reason || ""), true);
    return false;
  }

  async function showNotif(title, body, tag) {
    if (!S.settings.notif) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opts = { body: body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: tag, dir: "rtl", lang: "ar" };
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) reg.showNotification(title, opts);
      else new Notification(title, opts);
    } catch (e) {
      try { new Notification(title, opts); } catch (e2) {}
    }
  }
  function randomLine() { return MOTIVATION[Math.floor(Math.random() * MOTIVATION.length)]; }

  function minsOf(hhmm) {
    const p = String(hhmm || "00:00").split(":");
    return (+p[0] || 0) * 60 + (+p[1] || 0);
  }

  function checkReminders(st) {
    if (!S.settings.notif) return;
    if (S.settings.excused) return; // وضع العذر
    const now = new Date();
    const day = S.days[todayKey()] || { tasks: {} };
    const t = day.tasks || {};
    const key = todayKey();

    // وقت الصلاة + كل ربع ساعة
    PRAYERS.forEach(function (k) {
      const at = st.times[k];
      if (!at || now < at) return;
      if (t[k]) return;
      const mins = (now - at) / 60000;
      if (mins > 150) return;
      if (!S.notified[k + ":start:" + key]) {
        S.notified[k + ":start:" + key] = true;
        showNotif("وقت صلاة " + Prayer.NAMES[k], "قوم صلّي — " + randomLine(), "prayer-" + k);
        return;
      }
      const slot = Math.floor(mins / 15);
      if (slot >= 1 && slot <= 9 && !S.notified[k + ":r" + slot + ":" + key]) {
        S.notified[k + ":r" + slot + ":" + key] = true;
        showNotif("لسه مصليتش " + Prayer.NAMES[k] + "؟", randomLine(), "rem-" + k + "-" + slot);
      }
    });

    // تذكير الورد وأذكار الصباح والمساء
    const rm = S.settings.reminders || {};
    const nowMin = now.getHours() * 60 + now.getMinutes();
    [
      { id: "wird", task: "wird_read", title: "ورد القرآن", body: "لسه وردك النهاردة — افتح المصحف واقرا صفحة على الأقل." },
      { id: "morning", task: "adhkar_morning", title: "أذكار الصباح", body: "أذكار الصباح مستنياك — دقيقتين وتبقى خلصتها." },
      { id: "evening", task: "adhkar_evening", title: "أذكار المساء", body: "أذكار المساء مستنياك — دقيقتين وتبقى خلصتها." }
    ].forEach(function (r) {
      const cfgR = rm[r.id];
      if (!cfgR || !cfgR.on) return;
      if (nowMin < minsOf(cfgR.time)) return;
      if (Tracker.isDone(day, r.task)) return;
      if (S.notified[r.id + ":" + key]) return;
      S.notified[r.id + ":" + key] = true;
      showNotif("تذكير: " + r.title, r.body, "rem-" + r.id);
    });

    // آية الكرسي بعد كل صلاة
    if (rm.kursi && rm.kursi.on) {
      PRAYERS.forEach(function (k) {
        const at = st.times[k];
        if (!at) return;
        const after = at.getTime() + 5 * 60000;
        if (now.getTime() < after) return;
        if (Tracker.isDone(day, "kursi_" + k)) return;
        if (S.notified["kursi:" + k + ":" + key]) return;
        S.notified["kursi:" + k + ":" + key] = true;
        showNotif("آية الكرسي بعد " + Prayer.NAMES[k], "متنساش آية الكرسي بعد الصلاة — «من قرأها حين يأوي إلى فراشه…».", "kursi-" + k);
      });
    }
  }

  /* ---------------- التشغيل ---------------- */
  function tick() {
    const st = Prayer.state();
    const cd = $("#cd");
    if (cd && st.next) cd.textContent = Prayer.countdown(st.next.at - new Date());
    checkReminders(st);
    const now = Date.now();
    if (now - (S.timers.lastRender || 0) > 60000) {
      S.timers.lastRender = now;
      if (S.page === "home" && $("#view-home").classList.contains("active")) renderHome();
    }
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener("click", async function (ev) {
    const navBtn = ev.target.closest("[data-go]");
    if (navBtn) { ev.preventDefault(); go(navBtn.dataset.go); return; }
    const el = ev.target.closest("[data-action]");
    if (!el) return;
    const a = el.dataset.action;

    if (a === "open-sidebar") return openSidebar();
    if (a === "close-sidebar") return closeSidebar();
    if (a === "toggle-theme") return toggleTheme();
    if (a === "close-sheet") return closeSheet();
    if (a === "view-mode") { S.viewMode = el.dataset.v; return render(); }
    if (a === "week-prev") { S.weekOffset -= 1; await loadWeek(); return render(); }
    if (a === "week-next") { if (S.weekOffset < 0) { S.weekOffset += 1; await loadWeek(); render(); } return; }
    if (a === "cell") { ev.preventDefault(); return cellTap(el.dataset.key, el.dataset.id); }
    if (a === "todo-go") return todoGo(el.dataset.id);
    if (a === "mark-prayer") return markPrayer(el.dataset.p, el.dataset.v);
    if (a === "guest-register") { closeSheet(); S.booted = false; return Store.signOut(); }
    if (a === "todo-filter") { S.todoFilter = el.dataset.f; return renderTodo(); }
    if (a === "todo-prayer") {
      const day = await dayFor(todayKey());
      const cur = (day.tasks || {})[el.dataset.id];
      return markPrayer(el.dataset.id, cur === el.dataset.v ? null : el.dataset.v);
    }
    if (a === "toggle-task") return toggleTask(el.dataset.t);
    if (a === "save-day") return useSave(el.dataset.day);
    if (a === "pick-sunnah") return pickSunnah();
    if (a === "do-sunnah") return doSunnah(+el.dataset.i);
    if (a === "undo-sunnah") { await mutate(todayKey(), "sunna_revive", null); closeSheet(); return render(); }
    if (a === "open-surah") { ev.preventDefault(); return openSurah(+el.dataset.n); }
    if (a === "push-enable") { await askNotifPermission(); return render(); }
    if (a === "push-hide") { Push.hideCard(); return render(); }

    // صفحات تانية
    if (typeof pages2Action === "function") {
      const handled = await pages2Action(a, el, ev);
      if (handled !== false) return;
    }
    if (typeof pagesAction === "function") await pagesAction(a, el, ev);
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeSheet(); closeSidebar(); }
  });

  /* ---------------- الدخول ---------------- */
  function wireAuth() {
    const btn = $("#auth-go");
    if (!btn) return;
    btn.addEventListener("click", async function () {
      const phone = ($("#auth-phone").value || "").trim();
      const pin = ($("#auth-pin").value || "").trim();
      const msg = $("#auth-msg");
      msg.textContent = "";
      if (!phone || phone.replace(/\D/g, "").length < 8) { msg.textContent = "اكتب رقم موبايل صح"; return; }
      if (CFG.authMode === "sms" && Store.mode === "cloud" && !pin) {
        try { await Store.sendSmsCode(phone, "recaptcha-container"); $("#code-field").classList.remove("hidden"); msg.textContent = "الكود وصل؟ اكتبه"; }
        catch (e) { msg.textContent = "مش قادر أبعت الكود: " + (e.message || ""); }
        return;
      }
      if (pin.length < 6) { msg.textContent = "الرقم السري ٦ أرقام على الأقل"; return; }
      btn.disabled = true; msg.textContent = "لحظة…";
      try { await Store.signUpOrIn(phone, pin); }
      catch (e) { msg.textContent = e.message || "مش قادر أدخل"; }
      btn.disabled = false;
    });
    const gbtn = $("#auth-guest");
    if (gbtn) gbtn.addEventListener("click", function () { Store.enterGuest(); });
    const code = $("#auth-code");
    if (code) code.addEventListener("keydown", async function (e) {
      if (e.key !== "Enter") return;
      try { await Store.confirmSmsCode(code.value.trim()); } catch (err) { $("#auth-msg").textContent = "الكود غلط"; }
    });
  }

  async function boot() {
    loadSettings();
    wireAuth();
    if (CFG.authMode === "sms") { const pf = $("#pin-field"); if (pf) pf.classList.add("hidden"); }
    await Store.init();
    Store.onAuth(async function (profile) {
      if (!profile) {
        $("#screen-auth").classList.remove("hidden");
        $("#app").classList.add("hidden");
        S.booted = false;
        return;
      }
      S.profile = profile;
      $("#screen-auth").classList.add("hidden");
      $("#app").classList.remove("hidden");
      if (S.booted) { updateChrome(); return; }
      S.booted = true;
      S.dateKey = todayKey();
      await dayFor(S.dateKey);
      await loadWeek();
      loadCounters();
      try {
        S.groups = await Store.myGroups();
        if (S.groups.length) { S.group = S.groups[0].id; S.groupData = S.groups[0]; }
      } catch (e) {}
      go("home");
      if (!S.settings.gps && !localStorage.getItem("aslehni.askedGeo")) {
        localStorage.setItem("aslehni.askedGeo", "1");
        setTimeout(function () { locate(); }, 1200);
      }
    });
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      try { await navigator.serviceWorker.register("sw.js"); } catch (e) {}
      // الضغط على الإشعار بيفتح الصفحة اللي تخصه
      navigator.serviceWorker.addEventListener("message", function (ev) {
        const d = ev.data || {};
        if (d.type !== "push-click" || !d.slot) return;
        if (d.slot === "morning" || d.slot === "evening") go("adhkar");
        else if (d.slot === "wird") go("quran");
        else go("salah");
      });
    }
    // حالة الإشعارات + مزامنة صامتة للاشتراك (لو الإذن متسجل)
    if (window.Push) {
      Push.refresh().then(function () {
        if (S.booted && S.page === "home") render();
        Push.sync();
      });
    }
    setInterval(tick, 1000);
    tick();
  }

  /* ---------------- GPS ---------------- */
  async function locate() {
    if (!navigator.geolocation) { toast("جهازك/المتصفح مش بيدعم تحديد الموقع", true); return; }
    toast("بجيب موقعك…");
    navigator.geolocation.getCurrentPosition(async function (pos) {
      const lat = +pos.coords.latitude.toFixed(5);
      const lon = +pos.coords.longitude.toFixed(5);
      let city = "موقعك الحالي", best = null, bestD = 1e9;
      CITIES.forEach(function (c) {
        const d = Math.abs(c.lat - lat) + Math.abs(c.lon - lon);
        if (d < bestD) { bestD = d; best = c; }
      });
      if (best && bestD < 0.35) city = best.name;
      saveSettings({ lat: lat, lon: lon, city: city, gps: true });
      if (Store.mode === "cloud") { try { await Store.saveProfile({ lat: lat, lon: lon, city: city }); } catch (e) {} }
      toast("تم، المواقيت اتحسبت على موقعك");
      render();
    }, function (err) {
      toast(err.code === 1 ? "رفضت إذن الموقع — هنستخدم المدينة المختارة" : "معرفتش أجيب موقعك، استخدم المدينة", true);
      saveSettings({ gps: false });
      render();
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 600000 });
  }

  const CITIES = [
    { name: "الإسكندرية", lat: 31.2001, lon: 29.9187 }, { name: "القاهرة", lat: 30.0444, lon: 31.2357 },
    { name: "الجيزة", lat: 30.0131, lon: 31.2089 }, { name: "المنصورة", lat: 31.0409, lon: 31.3785 },
    { name: "طنطا", lat: 30.7865, lon: 31.0004 }, { name: "الزقازيق", lat: 30.5877, lon: 31.5020 },
    { name: "دمنهور", lat: 31.0341, lon: 30.4682 }, { name: "كفر الشيخ", lat: 31.1117, lon: 30.9395 },
    { name: "دمياط", lat: 31.4165, lon: 31.8133 }, { name: "بورسعيد", lat: 31.2653, lon: 32.3019 },
    { name: "الإسماعيلية", lat: 30.6043, lon: 32.2715 }, { name: "السويس", lat: 29.9668, lon: 32.5498 },
    { name: "الفيوم", lat: 29.3084, lon: 30.8428 }, { name: "بني سويف", lat: 29.0661, lon: 31.0994 },
    { name: "المنيا", lat: 28.1099, lon: 30.7503 }, { name: "أسيوط", lat: 27.1809, lon: 31.1837 },
    { name: "سوهاج", lat: 26.5591, lon: 31.6957 }, { name: "الأقصر", lat: 25.6872, lon: 32.6396 },
    { name: "أسوان", lat: 24.0889, lon: 32.8998 }, { name: "مرسى مطروح", lat: 31.3543, lon: 27.2373 },
    { name: "الغردقة", lat: 27.2579, lon: 33.8116 }, { name: "شرم الشيخ", lat: 27.9158, lon: 34.3300 },
    { name: "العريش", lat: 31.1316, lon: 33.7984 }
  ];
  const METHODS = [
    { v: "Egyptian", label: "الهيئة المصرية العامة للمساحة" },
    { v: "MuslimWorldLeague", label: "رابطة العالم الإسلامي" },
    { v: "UmmAlQura", label: "أم القرى (السعودية)" },
    { v: "Karachi", label: "جامعة العلوم الإسلامية كراتشي" },
    { v: "NorthAmerica", label: "ISNA (أمريكا الشمالية)" },
    { v: "Dubai", label: "دبي" }, { v: "Kuwait", label: "الكويت" }, { v: "Qatar", label: "قطر" }, { v: "Turkey", label: "تركيا" }
  ];

  /* ---------------- عدادات الأذكار (تتحفظ) ---------------- */
  function loadCounters() {
    try {
      const all = JSON.parse(localStorage.getItem("aslehni.counters") || "{}");
      S.counters = all[todayKey()] || {};
    } catch (e) { S.counters = {}; }
  }
  function saveCounters() {
    try {
      let all = {};
      try { all = JSON.parse(localStorage.getItem("aslehni.counters") || "{}"); } catch (e) {}
      all[todayKey()] = S.counters;
      const keys = Object.keys(all).sort().slice(-14);
      const trimmed = {};
      keys.forEach(function (k) { trimmed[k] = all[k]; });
      localStorage.setItem("aslehni.counters", JSON.stringify(trimmed));
    } catch (e) {}
  }

  /* ---------------- تصدير للصفحات ---------------- */
  window.App = {
    S: S, $: $, $$: $$, esc: esc, arNum: arNum, toast: toast, go: go, render: render,
    dayFor: dayFor, loadWeek: loadWeek, mutate: mutate, toggleTask: toggleTask, markPrayer: markPrayer,
    todoGo: todoGo, openSheet: openSheet, closeSheet: closeSheet, saveSettings: saveSettings,
    applyTheme: applyTheme, locate: locate, askNotifPermission: askNotifPermission,
    showNotif: showNotif, randomLine: randomLine, groupTasks: groupTasks, allTasks: allTasks,
    buzz: buzz, HAPTIC: HAPTIC,
    todayKey: todayKey, shiftDay: shiftDay, streakCount: streakCount, savesInfo: savesInfo,
    useSave: useSave, loadCounters: loadCounters, saveCounters: saveCounters,
    CITIES: CITIES, METHODS: METHODS, PRAYERS: PRAYERS, DEFAULT_REMINDERS: DEFAULT_REMINDERS,
    openSurah: function (n) { go("quran"); return openSurah(n); },
    isFriday: isFriday, prayerWindowEnd: prayerWindowEnd, updateChrome: updateChrome
  };

  document.addEventListener("DOMContentLoaded", boot);
})();
