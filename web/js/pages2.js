/* =========================================================
   أصلحني — صفحات إضافية
   القبلة · السبحة · تقويم الشهر · الصيام
   (مجمّعة من المصلي و Five Prayers)
   ========================================================= */
(function () {
  "use strict";

  const A = window.App;
  const S = A.S;
  const $ = A.$, $$ = A.$$, esc = A.esc, arNum = A.arNum, toast = A.toast, chev = window.chev;
  const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  const PN = { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };

  /* =========================================================
     القبلة
     ========================================================= */
  const Q = { heading: null, listening: false, supported: null };

  function compassSVG(bearing, heading) {
    const rot = heading == null ? 0 : -heading;
    const marks = [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
      const rad = (a - 90) * Math.PI / 180;
      const r1 = 92, r2 = a % 90 === 0 ? 78 : 85;
      const x1 = 110 + r1 * Math.cos(rad), y1 = 110 + r1 * Math.sin(rad);
      const x2 = 110 + r2 * Math.cos(rad), y2 = 110 + r2 * Math.sin(rad);
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--line-2)" stroke-width="2"/>';
    }).join("");
    const labels = [["ش", 0], ["ق", 90], ["ج", 180], ["غ", 270]].map(function (p) {
      const rad = (p[1] - 90) * Math.PI / 180;
      const x = 110 + 62 * Math.cos(rad), y = 110 + 62 * Math.sin(rad) + 5;
      return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">' + p[0] + '</text>';
    }).join("");
    return '<svg viewBox="0 0 220 236" width="100%" style="max-width:260px;display:block;margin:0 auto" aria-label="بوصلة القبلة">' +
      '<circle cx="110" cy="110" r="100" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.5"/>' +
      '<g transform="rotate(' + rot + ' 110 110)">' + marks + labels +
        '<line x1="110" y1="18" x2="110" y2="34" stroke="var(--red)" stroke-width="3"/>' +
      '</g>' +
      '<g transform="rotate(' + bearing + ' 110 110)">' +
        '<path d="M110 30 L122 74 L110 66 L98 74 Z" fill="var(--green)"/>' +
        '<line x1="110" y1="66" x2="110" y2="150" stroke="var(--green)" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="110" cy="110" r="7" fill="var(--surface)" stroke="var(--green)" stroke-width="3"/>' +
      '</g>' +
      '<text x="110" y="230" text-anchor="middle" font-size="12" fill="var(--muted)">' +
        (heading == null ? "الشمال في أعلى الشاشة" : "الشمال اتظبط على " + Math.round(heading) + "°") +
      '</text></svg>';
  }

  function renderQibla() {
    const st = Prayer.state();
    const bearing = Math.round(st.qibla);
    let html = '<div class="card">' +
      '<div class="card-head"><h2>اتجاه القبلة</h2><span class="sub">' + esc(S.settings.city) + '</span></div>' +
      compassSVG(bearing, Q.heading) +
      '<div class="center" style="margin-top:10px"><b style="font-size:19px">' + arNum(bearing) + '°</b>' +
      '<div class="tiny muted">من الشمال باتجاه عقارب الساعة</div></div>' +
      '<div class="gap8" style="justify-content:center;margin-top:12px">' +
      (Q.listening
        ? '<button class="btn small ghost" data-action="qibla-stop">اقفل البوصلة</button>'
        : '<button class="btn small primary" data-action="qibla-start">فعّل بوصلة الجهاز</button>') +
      '</div>' +
      '<p class="tiny muted" style="margin-top:12px">' +
      (Q.heading == null
        ? 'لو البوصلة مش شغالة: وجّه أعلى الموبايل ناحية الشمال (استخدم بوصلة، أو الشمس)، وبعدين الاتجاه الأخضر هو القبلة.'
        : 'حرّك الموبايل بالراحة لحد ما السهم الأخضر يقف قصادك — ساعتها انت في اتجاه القبلة.') +
      '</p></div>';

    html += '<div class="card"><div class="card-head"><h2>لو البوصلة مش متاحة</h2></div>' +
      '<p class="tiny muted" style="margin-top:0">طريقة عملية: القبلة في مصر تقريباً ناحية الجنوب الشرقي. ' +
      'حط الموبايل على الأرض، ولفه لحد ما السهم الأخضر يبقى في نفس اتجاه ظهرك وأنت بتصلي.</p>' +
      '<a class="btn ghost block" style="margin-top:10px;text-align:center" target="_blank" rel="noopener" ' +
      'href="https://www.google.com/maps/search/' + encodeURIComponent("مسجد قريب") + '/@' + S.settings.lat + ',' + S.settings.lon + ',15z">' +
      'أقرب مسجد على الخريطة</a></div>';
    $("#view-qibla").innerHTML = html;
  }

  function onOrient(e) {
    let h = null;
    if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;
    else if (typeof e.alpha === "number") h = 360 - e.alpha;
    if (h == null) return;
    Q.heading = (h + 360) % 360;
    const box = $("#qibla-dial");
    if (box) {
      const st = Prayer.state();
      box.innerHTML = compassSVG(Math.round(st.qibla), Q.heading);
    }
  }

  async function qiblaStart() {
    if (!window.DeviceOrientationEvent) {
      toast("جهازك/المتصفح مش بيبعت اتجاه — استخدم الطريقة التانية", true);
      return;
    }
    try {
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        const p = await DeviceOrientationEvent.requestPermission();
        if (p !== "granted") { toast("لازم توافق على إذن الحركة عشان البوصلة تشتغل", true); return; }
      }
      window.addEventListener("deviceorientationabsolute", onOrient, true);
      window.addEventListener("deviceorientation", onOrient, true);
      Q.listening = true;
      toast("البوصلة شغالة — حرّك الموبايل");
      setTimeout(function () {
        if (Q.heading == null) toast("مفيش قراءة من الحساس — استخدم الطريقة التانية", true);
      }, 2500);
    } catch (e) {
      toast("مش قادر أفتح البوصلة على الجهاز ده", true);
    }
    renderQibla();
  }

  function qiblaStop() {
    window.removeEventListener("deviceorientationabsolute", onOrient, true);
    window.removeEventListener("deviceorientation", onOrient, true);
    Q.listening = false;
    Q.heading = null;
    renderQibla();
  }

  /* =========================================================
     السبحة
     ========================================================= */
  function tasbihState() {
    let t = { count: 0, total: 0, target: 33, phrase: 0 };
    try { t = Object.assign(t, JSON.parse(localStorage.getItem("aslehni.tasbih") || "{}")); } catch (e) {}
    return t;
  }
  function saveTasbih(t) { try { localStorage.setItem("aslehni.tasbih", JSON.stringify(t)); } catch (e) {} }

  const TASBIH_PHRASES = [
    "سُبْحَانَ اللَّهِ",
    "الْحَمْدُ لِلَّهِ",
    "لَا إِلَهَ إِلَّا اللَّهُ",
    "اللَّهُ أَكْبَرُ",
    "أَسْتَغْفِرُ اللَّهَ",
    "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ"
  ];

  function renderTasbih() {
    const t = tasbihState();
    const pct = Math.min(100, Math.round(t.count / Math.max(t.target, 1) * 100));
    const html = '<div class="card" style="text-align:center">' +
      '<div class="tiny muted">' + esc(TASBIH_PHRASES[t.phrase] || TASBIH_PHRASES[0]) + '</div>' +
      '<button class="tasbih-btn" data-action="tasbih-count" aria-label="سبّح">' +
        '<svg viewBox="0 0 120 120" width="100%" style="max-width:210px"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--line)" stroke-width="9"/>' +
        '<circle cx="60" cy="60" r="52" fill="none" stroke="var(--green)" stroke-width="9" stroke-linecap="round" ' +
        'stroke-dasharray="' + (2 * Math.PI * 52).toFixed(1) + '" stroke-dashoffset="' + (2 * Math.PI * 52 * (1 - pct / 100)).toFixed(1) + '" ' +
        'transform="rotate(-90 60 60)"/></svg>' +
        '<span class="tasbih-num">' + arNum(t.count) + '</span>' +
      '</button>' +
      '<div class="tiny muted">من ' + arNum(t.target) + ' · دوس في أي مكان في الدايرة</div>' +
      '<div class="gap8" style="justify-content:center;margin-top:14px">' +
        [33, 99, 100].map(function (n) {
          return '<button class="chip small ' + (t.target === n ? "on" : "") + '" data-action="tasbih-target" data-n="' + n + '">' + arNum(n) + '</button>';
        }).join("") +
        '<button class="chip small" data-action="tasbih-reset">تصفير</button>' +
      '</div>' +
      '<div class="divider"></div>' +
      '<div class="row"><span class="tiny muted">إجمالي التسبيح على الجهاز</span><b>' + arNum(t.total) + '</b></div>' +
      '</div>' +
      '<div class="card"><div class="card-head"><h2>الذكر</h2></div><div class="chips">' +
      TASBIH_PHRASES.map(function (p, i) {
        return '<button class="chip small ' + (t.phrase === i ? "on" : "") + '" data-action="tasbih-phrase" data-i="' + i + '">' + esc(p) + '</button>';
      }).join("") + '</div></div>';
    $("#view-tasbih").innerHTML = html;
  }

  function tasbihCount() {
    const t = tasbihState();
    t.count += 1;
    t.total += 1;
    saveTasbih(t);
    A.buzz(t.count === t.target ? "done" : "tap");
    if (t.count === t.target) toast("خلصت " + arNum(t.target) + " — تقبّل الله");
    renderTasbih();
  }

  /* =========================================================
     تقويم الشهر
     ========================================================= */
  const CAL = { y: null, m: null };
  function renderCalendar() {
    const now = new Date();
    if (CAL.y == null) { CAL.y = now.getFullYear(); CAL.m = now.getMonth(); }
    const first = new Date(CAL.y, CAL.m, 1);
    const daysInMonth = new Date(CAL.y, CAL.m + 1, 0).getDate();
    const monthName = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" }).format(first);
    const tk = A.todayKey();

    let rows = "";
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(CAL.y, CAL.m, d);
      const key = Prayer.dateKey(date);
      const t = Prayer.forDate(date);
      const hij = Prayer.hijriParts(date);
      const isToday = key === tk;
      rows += '<tr class="' + (isToday ? "cal-today" : "") + '">' +
        '<td class="cal-day">' + arNum(d) + '<span>' + esc(Prayer.weekdayAr(date).replace(/^ال/, "")) + '</span></td>' +
        '<td class="hj">' + (hij ? arNum(hij.day) + "/" + arNum(hij.month) : "") + '</td>' +
        ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(function (k) {
          return '<td class="t">' + Prayer.fmt(t[k]) + '</td>';
        }).join("") +
        '</tr>';
    }

    const html = '<div class="card flush">' +
      '<div class="week-bar" style="margin:0;border:none;border-bottom:1px solid var(--line);border-radius:0">' +
        '<div class="week-nav" style="width:100%;justify-content:space-between">' +
          '<button class="nav-arrow" data-action="cal-prev">' + chev("right", 18) + '</button>' +
          '<b style="font-size:15px">' + esc(monthName) + '</b>' +
          '<button class="nav-arrow" data-action="cal-next">' + chev("left", 18) + '</button>' +
        '</div></div>' +
      '<div class="tk-scroll"><table class="cal">' +
      '<thead><tr><th></th><th>هجري</th><th>الفجر</th><th>الظهر</th><th>العصر</th><th>المغرب</th><th>العشاء</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></div></div>' +
      '<div class="note">المواقيت محسوبة على ' + esc(S.settings.city) + ' بطريقة ' +
      esc((A.METHODS.filter(function (x) { return x.v === S.settings.method; })[0] || {}).label || S.settings.method) +
      '. التاريخ الهجري من تقويم أم القرى في المتصفح، وممكن يفرق يوم عن إعلان دار الإفتاء.</div>';
    $("#view-calendar").innerHTML = html;
  }

  /* =========================================================
     الصيام
     ========================================================= */
  const FAST_TYPES = { fast: "صيام", qada: "قضاء", ramadan: "رمضان" };

  function renderFasting() {
    const now = new Date();
    if (CAL.y == null) { CAL.y = now.getFullYear(); CAL.m = now.getMonth(); }
    const first = new Date(CAL.y, CAL.m, 1);
    const daysInMonth = new Date(CAL.y, CAL.m + 1, 0).getDate();
    const monthName = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" }).format(first);
    const tk = A.todayKey();
    let fastDays = 0, qadaDays = 0;

    let cells = "";
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(CAL.y, CAL.m, d);
      const key = Prayer.dateKey(date);
      const day = S.days[key] || { tasks: {} };
      const v = (day.tasks || {}).fast;
      if (v === "fast" || v === "ramadan") fastDays++;
      if (v === "qada") qadaDays++;
      cells += '<button class="fast-cell ' + (v ? "on " + v : "") + (key === tk ? " today" : "") + '" data-action="fast-day" data-key="' + key + '">' +
        '<span class="fd">' + arNum(d) + '</span>' +
        '<span class="fw">' + esc(Prayer.weekdayAr(date).replace(/^ال/, "").slice(0, 3)) + '</span>' +
        (v ? '<span class="fm">' + esc(FAST_TYPES[v] || "") + '</span>' : "") +
        '</button>';
    }

    const html = '<div class="card tight"><div class="row"><div><h3 style="margin:0">صيام الشهر</h3>' +
      '<div class="tiny muted">' + arNum(fastDays) + ' يوم صيام · ' + arNum(qadaDays) + ' يوم قضاء</div></div>' +
      '<div class="points-pill">' + arNum(fastDays * Tracker.PTS.fast) + ' نقطة</div></div></div>' +
      '<div class="card flush"><div class="week-bar" style="margin:0;border:none;border-bottom:1px solid var(--line);border-radius:0">' +
        '<div class="week-nav" style="width:100%;justify-content:space-between">' +
          '<button class="nav-arrow" data-action="cal-prev">' + chev("right", 18) + '</button>' +
          '<b style="font-size:15px">' + esc(monthName) + '</b>' +
          '<button class="nav-arrow" data-action="cal-next">' + chev("left", 18) + '</button>' +
        '</div></div>' +
      '<div class="fast-grid">' + cells + '</div></div>' +
      '<div class="note">دوس على أي يوم وسجّل: صيام (رمضان أو تطوع)، أو قضاء، أو إنك ما صمتش. ' +
      'كل يوم صيام = +' + Tracker.PTS.fast + ' نقطة. التطبيق مش بيفتي في الأعذار — لو عندك عذر شرعي اسأل دار الإفتاء.</div>';
    $("#view-fasting").innerHTML = html;
  }

  function fastDaySheet(key) {
    const day = S.days[key] || { tasks: {} };
    const cur = (day.tasks || {}).fast;
    A.openSheet('<h3>يوم ' + esc(key) + '</h3><div class="sh-sub">سجّل حالة الصيام</div>' +
      Object.keys(FAST_TYPES).map(function (k) {
        return '<button class="sheet-item" data-action="fast-set" data-key="' + key + '" data-v="' + k + '">' +
          (cur === k ? "✓ " : "") + esc(FAST_TYPES[k]) + '</button>';
      }).join("") +
      '<button class="sheet-item" data-action="fast-set" data-key="' + key + '" data-v="">مش صايم</button>');
  }

  async function fastSet(key, v) {
    const before = Tracker.pointsForDay(await A.dayFor(key), A.allTasks());
    const updated = await Store.setTask(key, "fast", v || null);
    updated.tasks = Tracker.migrate(updated.tasks);
    S.days[key] = updated;
    const delta = Tracker.pointsForDay(updated, A.allTasks()) - before;
    if (delta) await Store.addPoints(delta);
    A.closeSheet();
    if (delta > 0) toast("+" + delta + " نقطة");
    A.render();
  }

  /* =========================================================
     الأحداث
     ========================================================= */
  async function pages2Action(a, el) {
    if (a === "qibla-start") return qiblaStart();
    if (a === "qibla-stop") return qiblaStop();
    if (a === "tasbih-count") return tasbihCount();
    if (a === "tasbih-reset") { const t = tasbihState(); t.count = 0; saveTasbih(t); return renderTasbih(); }
    if (a === "tasbih-target") { const t = tasbihState(); t.target = +el.dataset.n; t.count = 0; saveTasbih(t); return renderTasbih(); }
    if (a === "tasbih-phrase") { const t = tasbihState(); t.phrase = +el.dataset.i; saveTasbih(t); return renderTasbih(); }
    if (a === "cal-prev" || a === "cal-next") {
      const dir = a === "cal-next" ? 1 : -1;
      const d = new Date(CAL.y, CAL.m + dir, 1);
      CAL.y = d.getFullYear(); CAL.m = d.getMonth();
      return A.render();
    }
    if (a === "fast-day") return fastDaySheet(el.dataset.key);
    if (a === "fast-set") return fastSet(el.dataset.key, el.dataset.v);
    if (a === "export-data") return exportData();
    if (a === "import-data") return importData();
    if (a === "excused-toggle") return toggleExcused();
    return false;
  }

  /* =========================================================
     تصدير/استيراد بياناتك
     ========================================================= */
  function exportData() {
    const dump = {};
    ["aslehni.profile", "aslehni.days", "aslehni.settings", "aslehni.counters", "aslehni.tasbih", "aslehni.groups"]
      .forEach(function (k) {
        try { dump[k] = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { dump[k] = null; }
      });
    dump.__meta = { app: "aslehni", at: new Date().toISOString(), version: 2 };
    const blob = new Blob([JSON.stringify(dump, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aslehni-backup-" + A.todayKey() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast("نزّل ملف النسخة الاحتياطية");
  }

  function importData() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = function () {
      const f = input.files && input.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = function () {
        try {
          const data = JSON.parse(String(r.result));
          if (!data || data.__meta == null || data.__meta.app !== "aslehni") throw new Error("الملف مش بتاع أصلحني");
          Object.keys(data).forEach(function (k) {
            if (k.indexOf("aslehni.") === 0 && data[k] != null) localStorage.setItem(k, JSON.stringify(data[k]));
          });
          toast("اتظبط — التطبيق هيفتح من جديد");
          setTimeout(function () { location.reload(); }, 900);
        } catch (e) { toast("الملف مش مقروء: " + e.message, true); }
      };
      r.readAsText(f);
    };
    input.click();
  }

  /* =========================================================
     وضع العذر (من Five Prayers)
     ========================================================= */
  async function toggleExcused() {
    const on = !S.settings.excused;
    A.saveSettings({ excused: on });
    if (on) {
      // السلسلة تتحفظ من غير ما تتزوّد
      const s = Object.assign({ count: 0, last: null }, S.profile.streak || {});
      s.last = A.todayKey();
      await Store.saveProfile({ streak: s });
      S.profile.streak = s;
      toast("وضع العذر شغال — التنبيهات اتوقفت والسلسلة اتحفظت");
    } else {
      toast("رجعنا عادي");
    }
    A.render();
  }

  window.pages2Action = pages2Action;
  window.renderQibla = renderQibla;
  window.renderTasbih = renderTasbih;
  window.renderCalendar = renderCalendar;
  window.renderFasting = renderFasting;
})();
