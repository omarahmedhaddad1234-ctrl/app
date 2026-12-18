/* =========================================================
   أصلحني — الصفحات: الأذكار، المصحف، نور، المجموعات، الإعدادات
   ========================================================= */
(function () {
  "use strict";

  const A = window.App;
  const S = A.S;
  const $ = A.$, $$ = A.$$, esc = A.esc, arNum = A.arNum, toast = A.toast, chev = window.chev;

  /* =========================================================
     الأذكار — عدّاد لكل ذكر، والنقاط على طول
     ========================================================= */
  function countersFor(sec) {
    if (!S.counters[sec] || typeof S.counters[sec] !== "object") S.counters[sec] = {};
    return S.counters[sec];
  }
  function targetFor(sec, item) {
    if (sec === "bakiyat") {
      const t = (S.settings.targets || {})[item.key];
      return t || item.n;
    }
    return item.n;
  }
  function sectionDoneCount(secKey) {
    const sec = ADHKAR[secKey];
    const c = countersFor(secKey);
    return sec.items.filter(function (it, i) { return (c[i] || 0) >= targetFor(secKey, it); }).length;
  }

  /* ---------------- عدّاد السبحة الدائري ----------------
     حلقة خرزات حوالين دايرة كبيرة: كل خرزة = مرة واحدة، والحلقة
     بتكمل بالظبط على آخر مرة. لو الهدف أكبر من اللي بيتّسع له
     (١٢٠ خرزة) بنقلّل عدد الخرزات والنسبة تفضل مظبوطة، وآخر
     خرزة بتتملي برضه على آخر مرة بالظبط. */
  const RING_MAX_BEADS = 120;
  const RING_C = 120;        // مركز الدايرة جوه الـ viewBox (٢٤٠×٢٤٠)
  const RING_R = 97;         // نصف قطر الحلقة
  const RING_DISC = 64;      // نصف قطر القرص اللي في النص

  /* عدد الخرزات: ذكر طويل العدّ (١٨+) = خرزة لكل مرة.
     الأذكار القصيرة (١–١٧) بتاخد حلقة أكبر مضاعفة عشان تفضل شكل حلقة،
     وكل دوسة بتحرّك نفس عدد الخرزات، والحلقة بتقفل بالظبط على آخر مرة. */
  function ringBeads(target) {
    if (target >= 18) return Math.min(target, RING_MAX_BEADS);
    return Math.min(RING_MAX_BEADS, target * Math.ceil(18 / target));
  }
  function ringFilled(count, target, beads) {
    if (count <= 0) return 0;
    if (beads === target) return Math.min(count, beads);
    return Math.min(beads, Math.round(count * beads / target));
  }
  /* مجموع كل الذكر اللي اتعدّ النهاردة — ده رقم "الإجمالي" */
  function sessionTotal() {
    let n = 0;
    Object.keys(S.counters || {}).forEach(function (k) {
      const c = S.counters[k];
      if (!c || typeof c !== "object") return;
      Object.keys(c).forEach(function (i) { n += (+c[i] || 0); });
    });
    return n;
  }

  const RING_ICON = {
    goal: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V4"/><path d="M6 5h11l-1.7 3.5L17 12H6"/></svg>',
    pct: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="M3 17.5l5.5-6.5 4 3 5.5-7.5"/><path d="M21 6.5h-4.5M21 6.5V11"/></svg>',
    total: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h12l-3-3M20 15.5H8l3 3"/></svg>'
  };

  function ringHTML(secKey, i, item, got, target, done, taskDone) {
    const beads = ringBeads(target);
    const filled = ringFilled(got, target, beads);
    const pitch = 2 * Math.PI * RING_R / beads;
    const br = Math.max(2, Math.min(8.4, pitch * 0.42)).toFixed(2);
    const step = 360 / beads;
    let dots = "";
    for (let k = 0; k < beads; k++) {
      const a = (-90 + k * step) * Math.PI / 180;
      const x = (RING_C + RING_R * Math.cos(a)).toFixed(2);
      const y = (RING_C + RING_R * Math.sin(a)).toFixed(2);
      const on = k < filled;
      dots += '<circle class="bead' + (on ? " on" : "") + (on && !done && k === filled - 1 ? " last" : "") +
        '" cx="' + x + '" cy="' + y + '" r="' + br + '"/>';
    }
    const pct = Math.round(got / target * 100);
    const name = item.short || item.text || item.t || "";
    const msg = done ? (taskDone ? "✓ خلصت واتحسبت" : "✓ خلصت الذكر ده") : "";
    return '<button type="button" class="br' + (done ? " done" : "") + '"' +
        ' data-action="zekr-count" data-sec="' + secKey + '" data-i="' + i + '"' +
        (done ? " disabled" : "") +
        ' aria-label="' + esc(name) + " — " + arNum(got) + " من " + arNum(target) + '">' +
        '<svg class="br-svg" viewBox="0 0 240 240" aria-hidden="true" focusable="false">' +
          '<g data-ref="beads">' + dots + '</g>' +
          '<rect class="br-mark" x="116.5" y="5" width="7" height="19" rx="3.5"/>' +
          '<circle class="br-disc" cx="120" cy="120" r="' + RING_DISC + '"/>' +
        '</svg>' +
        '<span class="br-mid" aria-hidden="true">' +
          '<span class="br-num" data-ref="num">' + arNum(got) + '</span>' +
          '<span class="br-of" data-ref="of">/ ' + arNum(target) + '</span>' +
        '</span>' +
      '</button>' +
      '<div class="br-stats">' +
        '<div class="br-st"><span class="br-ico">' + RING_ICON.goal + '</span>' +
          '<b data-ref="goal">' + arNum(target) + '</b><span class="br-l">الهدف</span></div>' +
        '<div class="br-st"><span class="br-ico">' + RING_ICON.pct + '</span>' +
          '<b data-ref="pct">' + arNum(pct) + '%</b><span class="br-l">التقدم</span></div>' +
        '<div class="br-st"><span class="br-ico">' + RING_ICON.total + '</span>' +
          '<b data-ref="tot">' + arNum(sessionTotal()) + '</b><span class="br-l">الإجمالي</span></div>' +
      '</div>' +
      '<div class="br-msg" data-ref="msg">' + msg + '</div>';
  }

  function renderAdhkar() {
    const secKey = S.adhkarSection || "morning";
    const sec = ADHKAR[secKey];
    const c = countersFor(secKey);
    const doneN = sectionDoneCount(secKey);
    const totalN = sec.items.length;
    const day = S.days[A.todayKey()] || { tasks: {} };

    const tabs = ADHKAR_ORDER.map(function (k) {
      return '<button class="adh-tab ' + (k === secKey ? "on" : "") + '" data-action="adhkar-tab" data-k="' + k + '">' +
        esc(ADHKAR[k].title) + '</button>';
    }).join("");

    const pts = sec.perItem ? (Tracker.PTS.bak + " لكل ذكر") : ("+" + (Tracker.PTS[sec.taskId] || 5) + " لما تخلص القسم");
    let html = '<div class="adh-tabs">' + tabs + '</div>';
    html += '<div class="adh-summary"><div><b>' + esc(sec.title) + '</b>' +
      '<div class="tiny muted">' + esc(sec.when) + '</div></div>' +
      '<div style="text-align:end"><div class="pts">' + esc(pts) + '</div>' +
      '<div class="tiny muted" id="adh-done">' + arNum(doneN) + ' / ' + arNum(totalN) + '</div></div></div>';

    if (!sec.perItem) {
      const taskDone = Tracker.isDone(day, sec.taskId);
      if (taskDone) html += '<div class="note" style="margin-bottom:12px">✓ خلصت ' + esc(sec.title) + ' النهاردة واتحسبت نقاطها.</div>';
    }

    html += sec.items.map(function (item, i) {
      const target = targetFor(secKey, item);
      const got = Math.min(c[i] || 0, target);
      const done = got >= target;
      const taskKey = sec.perItem ? item.key : sec.taskId;
      const taskDone = Tracker.isDone(day, taskKey);
      const zid = secKey + ":" + i;
      return '<div class="zekr ' + (done ? "done" : "") + '" data-zekr="' + zid + '">' +
        '<div class="z-txt">' + esc(item.t || item.text).replace(/\n/g, "<br>") + '</div>' +
        '<div class="z-src">' + esc(item.s) + '</div>' +
        '<div class="z-foot">' + ringHTML(secKey, i, item, got, target, done, taskDone) + '</div>' +
        (sec.perItem
          ? '<div class="gap8 br-target"><button class="chip small" data-action="set-target" data-k="' + item.key + '">الهدف: ' + arNum(target) + ' — غيّره</button></div>'
          : '') +
        '</div>';
    }).join("");

    html += '<div class="note">العداد بيتحفظ لو قفلت التطبيق ورجعت. النقاط بتوصل أول ما تخلص، ومرة واحدة بس في اليوم.</div>';
    $("#view-adhkar").innerHTML = html;

    if (S.params && S.params.focus) {
      const el = $('[data-action="zekr-count"][data-i="' + S.params.focus + '"]');
      if (el) el.scrollIntoView({ block: "center" });
      S.params.focus = null;
    }
  }

  async function zekrCount(secKey, i) {
    const sec = ADHKAR[secKey];
    const item = sec.items[i];
    const c = countersFor(secKey);
    const target = targetFor(secKey, item);
    const prev = c[i] || 0;
    if (prev >= target) return;
    c[i] = prev + 1;
    A.saveCounters();

    const now = c[i];
    const done = now >= target;
    const beads = ringBeads(target);
    const filled = ringFilled(now, target, beads);
    const before = ringFilled(prev, target, beads);
    /* الاهتزاز: دوسة محسوسة مع كل خرزة، ونمط أطول لما الذكر يخلص.
       بيتنفذ قبل أي تعديل في الـ DOM، فمفيش re-render بياكله. */
    A.buzz(done ? "done" : "tap");

    const card = $('.zekr[data-zekr="' + secKey + ":" + i + '"]');
    const btn = card && card.querySelector(".br");
    if (card) {
      /* البيدق الجديد بس هو اللي بيتغيّر — مفيش re-render، مفيش قفزة */
      const g = card.querySelector('[data-ref="beads"]');
      if (g && g.children.length) {
        if (g.children[before - 1]) g.children[before - 1].classList.remove("last");
        for (let k = before; k < filled; k++) {
          if (g.children[k]) g.children[k].classList.add("on");
        }
        if (g.children[filled - 1]) g.children[filled - 1].classList.add("last");
      }
      const num = card.querySelector('[data-ref="num"]');
      if (num) {
        num.textContent = arNum(now);
        num.classList.toggle("w3", String(now).length > 2);
      }
      const of = card.querySelector('[data-ref="of"]');
      if (of) of.textContent = "/ " + arNum(target);
      const pctEl = card.querySelector('[data-ref="pct"]');
      if (pctEl) pctEl.textContent = arNum(Math.round(now / target * 100)) + "%";
      const totEl = card.querySelector('[data-ref="tot"]');
      if (totEl) totEl.textContent = arNum(sessionTotal());
      if (btn) {
        btn.setAttribute("aria-label", (item.short || item.text || item.t || "") +
          " — " + arNum(now) + " من " + arNum(target));
      }
    }

    if (!done) return;

    /* خلص: الحلقة اتقفلت. النقاط بتتحسب مرة واحدة (mutate بيمنع التكرار) */
    const msg = card && card.querySelector('[data-ref="msg"]');
    if (card) card.classList.add("done");
    if (btn) { btn.classList.add("done"); btn.disabled = true; }
    const lastDot = card && card.querySelector(".bead.last");
    if (lastDot) lastDot.classList.remove("last");
    if (msg) msg.textContent = "✓ خلصت الذكر ده";

    let r = null;
    if (sec.perItem) {
      r = await A.mutate(A.todayKey(), item.key, true);
      if (r && r.delta > 0) toast("+" + r.delta + " نقطة — " + (item.short || item.text));
    } else {
      const all = sec.items.every(function (it, j) { return (c[j] || 0) >= targetFor(secKey, it); });
      if (all) {
        r = await A.mutate(A.todayKey(), sec.taskId, true);
        if (r && r.delta > 0) toast("خلصت " + sec.title + " +" + r.delta + " نقطة");
      }
    }
    if (r && r.delta > 0 && msg) msg.textContent = "✓ خلصت واتحسبت +" + arNum(r.delta) + " نقطة";
    const dn = $("#adh-done");
    if (dn) dn.textContent = arNum(sectionDoneCount(secKey)) + " / " + arNum(sec.items.length);
    if (A.updateChrome) A.updateChrome();
  }

  function setTargetSheet(key) {
    const item = Tracker.BAKIYAT.filter(function (b) { return b.key === key; })[0];
    const cur = (S.settings.targets || {})[key] || (item ? item.n : 33);
    A.openSheet('<h3>هدف ' + esc(item ? item.short : "") + '</h3>' +
      '<div class="sh-sub">العدد ده اجتهاد شخصي في العدّ، مش عدد واجب شرعاً. الافتراضي مبني على اللي في السنة.</div>' +
      [10, 33, 100, 500].map(function (n) {
        return '<button class="sheet-item" data-action="pick-target" data-k="' + key + '" data-n="' + n + '">' +
          (n === cur ? "✓ " : "") + arNum(n) + ' مرة</button>';
      }).join("") +
      '<button class="sheet-item" data-action="pick-target" data-k="' + key + '" data-n="' + (item ? item.n : 33) + '">↺ رجّع الافتراضي (' + arNum(item ? item.n : 33) + ')</button>');
  }

  function pickTarget(key, n) {
    const targets = Object.assign({}, S.settings.targets || {});
    targets[key] = n;
    A.saveSettings({ targets: targets });
    A.closeSheet();
    // لو العدد الجديد أقل من اللي عدّه، بنعتبره خلص
    const c = countersFor("bakiyat");
    const idx = ADHKAR.bakiyat.items.findIndex(function (b) { return b.key === key; });
    if (idx >= 0 && (c[idx] || 0) >= n) A.mutate(A.todayKey(), key, true);
    A.render();
  }

  /* =========================================================
     المصحف
     ========================================================= */
  function quranData() {
    const d = window.QURAN_DATA;
    if (!d || !d.surahs || !d.surahs.length) return null;
    return d;
  }

  function renderQuran() {
    const view = $("#view-quran");
    const data = quranData();
    if (!data) {
      view.innerHTML = '<div class="card"><h2>المصحف مش متاح</h2>' +
        '<p class="tiny muted">نص القرآن المفروض يتحمّل مع التطبيق نفسه (ملف <code>data/quran.js</code>). ' +
        'لو الصفحة دي فاضية، يعني الملف مش مرفوع مع باقي الملفات. ارفع الفولدر كله زي ما هو وجرّب تاني.</p></div>';
      return;
    }
    if (S.quranSurah) return renderSurah(S.quranSurah, S.quranAyah);

    const day = S.days[A.todayKey()] || { tasks: {} };
    let html = '<div class="card"><div class="card-head"><h2>ورد القرآن</h2><span class="sub">النهاردة</span></div>' +
      '<div class="chips">' +
      ["wird_read", "wird_listen", "wird_tadabbur"].map(function (id) {
        return '<button class="chip ' + (Tracker.isDone(day, id) ? "on" : "") + '" data-action="toggle-task" data-t="' + id + '">' +
          esc(Tracker.label(id)) + ' +' + Tracker.PTS[id] + '</button>';
      }).join("") +
      '</div><p class="tiny muted" style="margin:10px 0 0">اقرا صفحة، اسمع صفحة، أو تدبر آية — أي واحدة تتحسب لوحدها.</p></div>';

    let last = null;
    try { last = JSON.parse(localStorage.getItem("aslehni.quranLast") || "null"); } catch (e) {}
    if (last && last.s && data.surahs[last.s - 1]) {
      html += '<div class="card tight"><div class="row"><div><b>كمّل من حيث وقفت</b>' +
        '<div class="tiny muted">' + esc(data.surahs[last.s - 1].name) + ' — آية ' + arNum(last.a || 1) + '</div></div>' +
        '<button class="btn small primary" data-action="open-surah" data-n="' + last.s + '">افتح</button></div></div>';
    }
    html += '<div class="card tight" style="padding:10px"><input id="surah-search" type="text" placeholder="دور على سورة…" autocomplete="off"></div>';
    html += '<div class="card flush" id="surah-list">' + data.surahs.map(function (s) {
      return '<button class="surah-item" data-action="open-surah" data-n="' + s.n + '" data-name="' + esc(s.name) + '">' +
        '<span class="surah-num">' + arNum(s.n) + '</span>' +
        '<span style="flex:1"><span class="surah-name">' + esc(s.name) + '</span>' +
        '<span class="surah-meta" style="display:block">' + esc(s.type) + ' · ' + arNum(s.ayahs.length) + ' آية</span></span>' +
        '<span class="muted">' + chev("left", 15) + '</span></button>';
    }).join("") + '</div>';
    view.innerHTML = html;

    const search = $("#surah-search");
    if (search) search.addEventListener("input", function () {
      const q = NOOR.normalize(search.value || "");
      $$("#surah-list .surah-item").forEach(function (row) {
        const name = NOOR.normalize(row.dataset.name || "");
        row.style.display = (!q || name.indexOf(q) >= 0) ? "" : "none";
      });
    });
  }

  function openSurah(n, ayah) {
    S.quranSurah = n;
    S.quranAyah = ayah || null;
    A.go("quran");
  }

  function renderSurah(n, ayah) {
    const data = quranData();
    const view = $("#view-quran");
    const s = data.surahs[n - 1];
    if (!s) { S.quranSurah = null; return renderQuran(); }
    const size = S.settings.quranSize || 2;
    const fs = [21, 25, 30][size - 1] || 25;
    view.style.setProperty("--qsize", fs + "px");

    let html = '<button class="back-btn" data-action="quran-back">' + chev("right") + ' كل السور</button>' +
      '<div class="card" style="text-align:center"><h2 style="margin:0">سورة ' + esc(s.name) + '</h2>' +
      '<div class="tiny muted">' + esc(s.type) + ' · ' + arNum(s.ayahs.length) + ' آية</div>' +
      '<div class="gap8" style="justify-content:center;margin-top:10px">' +
      [1, 2, 3].map(function (i) {
        return '<button class="chip small ' + (size === i ? "on" : "") + '" data-action="qsize" data-v="' + i + '">أ</button>';
      }).join("") + '</div></div>';

    if (n !== 1 && n !== 9) html += '<div class="card basmala">' + esc(data.basmala) + '</div>';

    html += '<div class="card quran-text">';
    s.ayahs.forEach(function (t, i) {
      const num = i + 1;
      const hl = (ayah && num === ayah) ? " hl" : "";
      html += '<span class="ayah' + hl + '" data-ayah="' + num + '">' + esc(t) +
        ' <span class="mark">﴿' + arNum(num) + '﴾</span> </span>';
    });
    html += '</div>';

    const day = S.days[A.todayKey()] || { tasks: {} };
    html += '<div class="card"><div class="row"><div><b>خلصت الورد؟</b>' +
      '<div class="tiny muted">لو قريت، سجّلها وخد نقاطها.</div></div>' +
      '<button class="chip ' + (Tracker.isDone(day, "wird_read") ? "on" : "") + '" data-action="toggle-task" data-t="wird_read">قراءة +' + Tracker.PTS.wird_read + '</button></div></div>';

    html += '<div class="gap8" style="margin-bottom:24px">' +
      (n > 1 ? '<button class="btn ghost small" data-action="open-surah" data-n="' + (n - 1) + '">' + chev("right", 14) + ' ' + esc(data.surahs[n - 2].name) + '</button>' : '') +
      (n < 114 ? '<button class="btn ghost small" data-action="open-surah" data-n="' + (n + 1) + '">' + esc(data.surahs[n].name) + ' ' + chev("left", 14) + '</button>' : '') +
      '</div>';

    view.innerHTML = html;
    try { localStorage.setItem("aslehni.quranLast", JSON.stringify({ s: n, a: ayah || 1, at: Date.now() })); } catch (e) {}
    if (ayah) {
      const el = $('[data-ayah="' + ayah + '"]');
      if (el) el.scrollIntoView({ block: "center" });
    } else {
      window.scrollTo(0, 0);
    }
  }

  /* =========================================================
     نور — مساعد الأسئلة
     ========================================================= */
  const SUGGESTIONS = ["الوتر حكمه إيه؟", "اكلت وانا صايم ناسي", "نواقض الوضوء", "ازاي أسجل صلواتي؟"];

  function renderNoor() {
    let html = '<div class="noor-head"><div class="noor-avatar">ن</div>' +
      '<div><div class="n-name">نور</div><div class="n-sub">بيسأل الأول ويفهم، وبعدين يجاوب — ولو مش متأكد بيقولك</div></div></div>';

    if (!S.noorChat.length) {
      html += '<div class="card">' +
        '<p style="margin:0 0 10px;font-size:14.5px;line-height:1.8">اسألني في أي حاجة دينية. أنا بفهم السؤال قبل ما أجاوب: ' +
        'لو مش متأكد إني فهمتك، بقولك «مش متأكد» وأحوّلك لدار الإفتاء — مش بخمّن.</p>' +
        '<div class="tiny muted">الإجابات من قاعدة أسئلة موثّقة جوه التطبيق، ومش فتوى لحالتك.</div>' +
        '</div>' +
        '<div class="sugg">' + SUGGESTIONS.map(function (s) {
          return '<button class="chip small" data-action="noor-sugg" data-q="' + esc(s) + '">' + esc(s) + '</button>';
        }).join("") + '</div>';
    }

    html += '<div class="chat-log" id="chat-log">' + S.noorChat.map(function (m) {
      return '<div class="msg ' + (m.role === "me" ? "me" : "bot " + (m.unsure ? "unsure" : "")) + '">' + m.html + '</div>';
    }).join("") + '</div>';

    html += '<div class="chat-input"><input id="noor-q" type="text" placeholder="اكتب سؤالك لنور…" autocomplete="off">' +
      '<button class="btn primary" data-action="noor-send">اسأل</button></div>';

    $("#view-noor").innerHTML = html;
    const log = $("#chat-log");
    if (log) log.scrollIntoView({ block: "end" });
    const input = $("#noor-q");
    if (input) input.addEventListener("keydown", function (e) { if (e.key === "Enter") askNoor(input.value); });
  }

  function iftaLinks() {
    return '<div class="meta">تليفون دار الإفتاء المصرية: <a href="tel:107">اتصل ١٠٧</a> · ' +
      '<a href="https://www.dar-alifta.org/ar/fatwa/fatwa-request" target="_blank" rel="noopener">اطلب فتوى</a> · ' +
      '<a href="https://www.islamweb.net/ar/" target="_blank" rel="noopener">إسلام ويب</a></div>';
  }

  function noorHTML(question) {
    const r = NOOR.ask(question);
    const notes = [];

    if (r.kind === "greet") {
      return { html: 'وعليكم السلام ورحمة الله. اسأل براحتك، وأنا هقولك مصدر كل حاجة. ولو مش متأكد، هقولك.', unsure: false };
    }
    if (r.kind === "empty") return { html: "اكتب سؤالك الأول.", unsure: false };
    if (r.kind === "offtopic") {
      return {
        html: 'السؤال ده مش في الدين، وأنا متخصص في الأسئلة الدينية بس. ' +
          'لو عندك سؤال ديني أنا معاك، ولو مشكلة في التطبيق قولي وأنا أوصّلك للإعدادات.',
        unsure: true
      };
    }
    if (r.kind === "answer") {
      const t = r.topic;
      let h = '<div class="understood">فهمت إنك بتسأل عن: <b>' + esc(t.q) + '</b> <span class="badge ok">متأكد</span></div>' +
        esc(t.a) +
        '<div class="src-line">المصدر: ' + esc(t.s) + (t.u ? ' — <a href="' + esc(t.u) + '" target="_blank" rel="noopener">المصدر</a>' : '') + '</div>';
      if (r.personal) {
        h += '<div class="meta" style="color:var(--gold-ink)">تنبيه: ده حكم عام. سؤالك فيه تفاصيل/استثناء، ' +
          'والحكم في الحالة الشخصية بيفتاج مفتي — اسأل دار الإفتاء قبل ما تعمل حاجة.</div>';
      }
      h += '<div class="meta">ده ملخص مش فتوى. لو حالتك فيها تفاصيل، اسأل دار الإفتاء: <a href="tel:107">١٠٧</a>.</div>';
      return { html: h, unsure: false };
    }
    if (r.kind === "unsure") {
      const t = r.topic;
      return {
        html: '<div class="understood">مش متأكد إني فهمت سؤالك <span class="badge unsure">مش متأكد</span></div>' +
          'أقرب حاجة عندي هي: <b>' + esc(t.q) + '</b>. لو ده سؤالك، ده اللي عندي عنه:<br><br>' + esc(t.a) +
          '<div class="src-line">المصدر: ' + esc(t.s) + '</div>' +
          '<div class="meta">لو سؤالك مختلف، مش هخمّن. اسأل دار الإفتاء وهي اللي تجاوبك صح.</div>' + iftaLinks(),
        unsure: true
      };
    }
    return {
      html: '<div class="understood">مالقيتش إجابة موثوقة لسؤالك <span class="badge unsure">مش متأكد</span></div>' +
        'مش عارف الإجابة بثقة، ومش هخمّن عشان ما أضلّكش. ' +
        'دار الإفتاء المصرية بتجاوب على الأسئلة دي مجاناً:' + iftaLinks() +
        '<div class="meta">لو السؤال عن التطبيق نفسه (النقاط، الأذكار، المصحف) قولي وأنا أشرحلك.</div>',
      unsure: true
    };
  }

  function aiButton(q) {
    return '<div class="gap8" style="margin-top:10px"><button class="chip small" data-action="noor-ai" data-q="' + esc(q) + '">' +
      'جرّب تسأل الموديل</button></div>';
  }

  function aiHTML(r) {
    const badge = r.confident
      ? '<span class="badge ok">مساعد ذكي</span>'
      : '<span class="badge unsure">مش متأكد</span>';
    let h = '<div class="understood">إجابة من الموديل ' + badge + '</div>' + esc(r.answer);
    if (r.source) h += '<div class="src-line">المصدر: ' + esc(r.source) + '</div>';
    h += '<div class="meta">ده ملخص من موديل ذكي، مش فتوى لحالتك. لو محتاج حكم شرعي: دار الإفتاء ١٠٧.</div>';
    if (!r.confident) h += iftaLinks();
    return h;
  }

  function aiFailHTML(code) {
    const msg = (window.NoorAI && NoorAI.message) ? NoorAI.message(code) : "الموديل مش متاح دلوقتي.";
    return '<div class="understood">الموديل مش متاح <span class="badge unsure">مش متأكد</span></div>' + esc(msg);
  }

  async function askModel(q, replaceIndex) {
    if (!window.NoorAI || !NoorAI.configured()) {
      const html = aiFailHTML("not_configured");
      if (replaceIndex != null) { S.noorChat[replaceIndex] = { role: "bot", html: html, unsure: true }; }
      else S.noorChat.push({ role: "bot", html: html, unsure: true });
      return renderNoor();
    }
    const idx = (replaceIndex != null) ? replaceIndex : S.noorChat.length;
    S.noorChat[idx] = { role: "bot", html: '<div class="typing"><i></i><i></i><i></i></div>', unsure: true };
    renderNoor();
    const r = await NoorAI.ask(q);
    S.noorChat[idx] = r.ok
      ? { role: "bot", html: aiHTML(r), unsure: !r.confident }
      : { role: "bot", html: aiFailHTML(r.error), unsure: true };
    renderNoor();
  }

  async function askNoor(text) {
    const q = String(text || "").trim();
    if (!q) return;
    const input = $("#noor-q");
    if (input) input.value = "";

    const kind = NOOR.ask(q).kind;
    const local = noorHTML(q);
    S.noorChat.push({ role: "me", html: esc(q) });

    if (kind === "answer" || kind === "greet" || kind === "empty") {
      S.noorChat.push({ role: "bot", html: local.html, unsure: local.unsure });
      return renderNoor();
    }

    if (kind === "unsure") {
      S.noorChat.push({ role: "bot", html: local.html + aiButton(q), unsure: true });
      return renderNoor();
    }

    if (!window.NoorAI || !NoorAI.configured()) {
      S.noorChat.push({ role: "bot", html: local.html, unsure: true });
      return renderNoor();
    }
    renderNoor();
    return askModel(q);
  }

  /* =========================================================
     مجموعاتي
     ========================================================= */
  async function renderGroups() {
    if (S.group) return renderGroupDetail();
    let groups = [];
    try { groups = await Store.myGroups(); } catch (e) { groups = []; }
    S.groups = groups;
    let html = "";
    if (!Store.configured) {
      html += '<div class="note" style="margin-bottom:12px"><b>تنبيه: المجموعات المشتركة محتاجة فايربيز.</b> من غير إعداد Firebase، المجموعة هتشتغل على الجهاز ده بس. الخطوات في README.</div>';
    }
    if (groups.length) {
      html += '<div class="card"><div class="card-head"><h2>مجموعاتي</h2><span class="sub">' + arNum(groups.length) + '</span></div>' +
        groups.map(function (g) {
          return '<button class="surah-item" data-action="open-group" data-id="' + g.id + '" style="border-radius:12px">' +
            '<span class="surah-num">' + window.ico("people", 17) + '</span><span style="flex:1"><span class="surah-name">' + esc(g.name) + '</span>' +
            '<span class="surah-meta" style="display:block">كود: ' + esc(g.code) + ' · ' + arNum((g.members || []).length) + ' عضو</span></span>' +
            '<span class="muted">' + chev("left", 15) + '</span></button>';
        }).join("") + '</div>';
    }
    html += '<div class="card"><h2>إنشاء مجموعة</h2>' +
      '<label class="field"><span>اسم المجموعة</span><input id="grp-name" type="text" placeholder="أصحاب المسجد"></label>' +
      '<button class="btn primary block" data-action="create-group">أنشئ وهات الكود</button></div>' +
      '<div class="card"><h2>دخول مجموعة</h2>' +
      '<label class="field"><span>الكود (٦ حروف)</span><input id="grp-code" type="text" placeholder="ABC123" dir="ltr"></label>' +
      '<button class="btn ghost block" data-action="join-group">دخول</button></div>';
    $("#view-groups").innerHTML = html;
  }

  /* المهام الأساسية المثبتة: بتيجي من المجموعة نفسها (core) لو موجودة،
     وإلا من التطبيق — عشان المجموعات القديمة اللي اتعملت قبل التحديث. */
  function coreIdsOf(g) {
    const c = (g && g.core) || [];
    const ids = (Array.isArray(c) && c.length) ? c : Tracker.CORE_IDS;
    return ids.filter(function (id) { return !!Tracker.ITEMS[id]; });
  }

  async function renderGroupDetail() {
    const g = await Store.getGroup(S.group);
    if (!g) { S.group = null; S.groupData = null; return renderGroups(); }
    S.groupData = g;
    const coreIds = coreIdsOf(g);
    const members = (g.members || []).slice().sort(function (a, b) { return (b.points || 0) - (a.points || 0); });
    let html = '<button class="back-btn" data-action="back-groups">' + chev("right") + ' رجوع</button>' +
      '<div class="card"><h2 style="margin-top:6px">' + esc(g.name) + '</h2>' +
      '<div class="code-box"><div><div class="tiny muted">كود الدخول</div><div class="code">' + esc(g.code) + '</div></div>' +
      '<button class="btn small" data-action="copy-code" data-code="' + esc(g.code) + '">انسخ</button></div>' +
      '<p class="tiny muted">ابعت الكود لأصحابك، وهما يدخلوا بيه من «مجموعاتي».</p></div>' +
      '<div class="card"><h2>الترتيب</h2>';
    if (!members.length) html += '<p class="tiny muted">لسه محدش دخل.</p>';
    members.forEach(function (m, i) {
      const me = m.uid === (S.profile && S.profile.uid);
      html += '<div class="leader"><div class="rank ' + (i < 3 ? "r" + (i + 1) : "") + '">' + arNum(i + 1) + '</div>' +
        '<div class="who">' + esc(m.name || maskPhone(m.phone)) + (me ? ' <span class="tiny" style="color:var(--green)">(انت)</span>' : '') + '</div>' +
        '<div class="pts">' + arNum(m.points || 0) + '</div></div>';
    });
    html += '</div>';

    /* ---------- ١) المهام الأساسية: مقفولة على الكل ---------- */
    html += '<div class="card"><h2 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
      'المهام الأساسية <span class="lock-badge">' + window.ico("lock", 12) + ' ثابتة</span></h2>' +
      '<p class="tiny muted" style="margin-top:0">دي مهام كل يوم اللي في التودو ليست، موجودة في كل مجموعة. ' +
      'محدش يقدر يمسحها ولا يعدّلها — لا صاحب المجموعة ولا الأعضاء.</p>' +
      Tracker.TODO_GROUPS.map(function (tg) {
        const list = coreIds.filter(function (id) { return Tracker.ITEMS[id].group === tg.id; });
        if (!list.length) return "";
        return '<div class="core-grp">' + esc(tg.title) + '</div>' +
          '<div class="core-list">' + list.map(function (id) {
            const it = Tracker.ITEMS[id];
            return '<span class="task-locked" title="' + esc(it.label) + ' — مقفولة">' +
              '<span class="lk">' + window.ico("lock", 11) + '</span>' +
              esc(Tracker.short(id)) + '<span class="p">+' + arNum(it.points) + '</span></span>';
          }).join("") + '</div>';
      }).join("") +
      '<p class="tiny muted" style="margin:12px 0 0">المهام دي بتتحسب في نقاط كل عضو زي التودو بالظبط.</p></div>';

    /* ---------- ٢) مهام زيادة من الأعضاء: زي ما كانت ---------- */
    html += '<div class="card"><h2>مهام زيادة من الأعضاء</h2>' +
      '<p class="tiny muted" style="margin-top:0">أي حد في المجموعة يقدر يضيف مهام على المهام الأساسية.</p>';
    (g.tasks || []).forEach(function (t) {
      html += '<div class="task-free"><div>' + esc(t.label) +
        ' <span class="tag">مهمة عضو</span></div>' +
        '<div class="pts tiny">+' + arNum(t.points || 5) + '</div></div>';
    });
    if (!(g.tasks || []).length) html += '<p class="tiny muted">لسه مفيش مهام زيادة.</p>';
    html += '<label class="field" style="margin-top:12px"><span>مهمة جديدة</span>' +
      '<input id="task-label" type="text" placeholder="مثلاً: قراءة صفحة قرآن"></label>' +
      '<button class="btn ghost block" data-action="add-task">ضيف المهمة</button></div>';

    $("#view-groups").innerHTML = html;
  }

  function maskPhone(p) {
    p = String(p || "");
    return p.length > 6 ? p.slice(0, 4) + "****" + p.slice(-3) : (p || "عضو");
  }

  /* =========================================================
     الإعدادات — أول حاجة: الأقسام. وكل قسم صفحة لوحده.
     ========================================================= */
  const SET_SECTIONS = [
    { id: "profile", t: "بياناتك", d: "اسمك ورقمك", ico: "user" },
    { id: "location", t: "المكان", d: "المدينة والـ GPS", ico: "pin" },
    { id: "method", t: "طريقة الحساب", d: "الهيئة المصرية وغيره", ico: "compass" },
    { id: "notif", t: "الإشعارات", d: "إشعارات الصلاة", ico: "bell" },
    { id: "adhan", t: "الأذان", d: "صوت المؤذن وأزرار الإشعار", ico: "bell" },
    { id: "reminders", t: "التذكيرات", d: "الورد · الصباح · المساء · آية الكرسي", ico: "clock" },
    { id: "appearance", t: "المظهر", d: "ليلي/نهاري وحجم المصحف", ico: "palette" },
    { id: "calendar", t: "تذكير في تقويمك", d: "ملف ICS لجوجل كالندر", ico: "calendar" },
    { id: "about", t: "عن التطبيق", d: "المصادر والخروج", ico: "info" }
  ];

  function renderSettings() {
    const view = $("#view-settings");
    if (!S.settingsSection) {
      view.innerHTML = '<div class="card tight"><div class="row"><div><b>الإعدادات</b>' +
        '<div class="tiny muted">اختار القسم اللي عايز تظبطه — كل قسم صفحة لوحده.</div></div></div></div>' +
        '<div class="settings-grid">' + SET_SECTIONS.map(function (s) {
          return '<button class="set-tile" data-action="set-section" data-id="' + s.id + '">' +
            '<span class="ico">' + window.ico(s.ico, 19) + '</span><span class="t">' + esc(s.t) + '</span><span class="d">' + esc(s.d) + '</span></button>';
        }).join("") + '</div>';
      return;
    }
    const sec = SET_SECTIONS.filter(function (x) { return x.id === S.settingsSection; })[0];
    view.innerHTML = '<button class="back-btn" data-action="set-back">' + chev("right") + ' كل الأقسام</button>' +
      '<div class="card"><h2 style="margin-top:4px">' + esc(sec.t) + '</h2>' + settingsBody(sec.id) + '</div>';
  }

  function settingsBody(id) {
    const s = S.settings;
    const p = S.profile || {};
    if (id === "profile") {
      return '<label class="field"><span>اسمك (بيبان في المجموعة)</span><input id="set-name" type="text" value="' + esc(p.name || "") + '" placeholder="اسمك"></label>' +
        '<label class="field"><span>رقمك</span><input type="tel" value="' + esc(p.phone || "") + '" disabled dir="ltr"></label>' +
        '<button class="btn primary block" data-action="save-name">حفظ الاسم</button>' +
        '<p class="tiny muted" style="margin-top:12px">' + (Store.mode === "cloud" ? "متصل بفايربيز — النقاط والمجموعات بتتزامن." : "وضع محلي — البيانات على الجهاز ده بس.") + '</p>';
    }
    if (id === "location") {
      return '<p class="tiny muted" style="margin-top:0">المواقيت بتتحسب من إحداثيات مكانك. GPS أدق، والمدينة بديل لو الإذن مرفوض.</p>' +
        '<div class="set-row"><div><div class="l">' + esc(s.city || "موقعك") + '</div>' +
        '<div class="s" dir="ltr">' + Number(s.lat).toFixed(4) + ', ' + Number(s.lon).toFixed(4) + '</div></div>' +
        '<button class="btn small primary" data-action="locate">موقعي</button></div>' +
        '<label class="field" style="margin-top:14px"><span>أو اختار مدينة</span><select id="set-city">' +
        A.CITIES.map(function (c) { return '<option value="' + c.name + '" ' + (c.name === s.city ? "selected" : "") + '>' + c.name + '</option>'; }).join("") +
        '<option value="__custom">إحداثيات يدوية…</option></select></label>' +
        '<div class="gap8" style="margin-top:8px"><input id="set-lat" type="number" step="0.0001" value="' + s.lat + '" style="flex:1" dir="ltr" placeholder="Latitude">' +
        '<input id="set-lon" type="number" step="0.0001" value="' + s.lon + '" style="flex:1" dir="ltr" placeholder="Longitude"></div>' +
        '<button class="btn ghost block" style="margin-top:10px" data-action="save-loc">حفظ المكان</button>';
    }
    if (id === "method") {
      return '<label class="field"><span>طريقة الحساب</span><select id="set-method">' +
        A.METHODS.map(function (m) { return '<option value="' + m.v + '" ' + (m.v === s.method ? "selected" : "") + '>' + m.label + '</option>'; }).join("") +
        '</select></label>' +
        '<button class="btn ghost block" data-action="save-method">حفظ</button>' +
        '<p class="tiny muted" style="margin-top:12px">الافتراضي: الهيئة المصرية العامة للمساحة (الفجر ١٩.٥°، العشاء ١٧.٥°).</p>';
    }
    if (id === "adhan") return window.Native ? Native.settingsHtml() : "";
    if (id === "notif") {
      const st = window.Push ? Push.state() : { code: "unsupported", title: "الإشعارات مش محمّلة", detail: "", canEnable: false, on: false };
      const pill = st.on ? "شغالة" : (st.canEnable ? "مقفولة" : "—");
      let html = '<div class="set-row"><div><div class="l">' + esc(st.title) + '</div>' +
        '<div class="s">' + esc(st.detail) + '</div></div>' +
        '<span class="points-pill">' + pill + '</span></div>';
      if (st.canEnable) {
        html += '<button class="btn primary block" style="margin-top:12px" data-action="enable-notif">فعّل الإشعارات</button>';
      }
      if (st.on) {
        html += '<div class="gap8" style="margin-top:12px">' +
          '<button class="btn primary small" data-action="push-test">جرّب إشعار دلوقتي</button>' +
          '<button class="btn ghost small" data-action="push-off">اقفل الإشعارات</button></div>';
      }
      html += '<div class="divider"></div>' +
        '<div class="set-row"><div><div class="l">وضع العذر</div><div class="s">' + (s.excused ? "شغال — التنبيهات موقوفة" : "يوقف تنبيهات الصلاة والصيام والسلسلة بتتحفظ") + '</div></div>' +
        '<button class="switch ' + (s.excused ? "on" : "") + '" data-action="excused-toggle"></button></div>' +
        '<p class="tiny muted" style="margin-top:12px">الإشعارات دي بتوصل من السيرفر، فبتشتغل <b>والتطبيق مقفول</b> — على أندرويد بكروم. ' +
        'على الآيفون لازم iOS 16.4 أو أحدث والتطبيق يكون مضاف للشاشة الرئيسية. ' +
        'ولو فاتح التطبيق جوه تليجرام أو فيسبوك، الإشعارات مش هتشتغل — افتحه في المتصفح.</p>' +
        '<p class="tiny muted">التذكيرات جوه التطبيق (وهو مفتوح) بتفضل شغالة برضه. ولو الإشعارات مش عاجباك خالص، ' +
        'فيه «تذكير في تقويمك» — ملف ICS بيوصلك من التقويم نفسه.</p>';
      return html;
    }
    if (id === "reminders") {
      const rm = s.reminders;
      const row = function (key, title, sub, hasTime) {
        return '<div class="set-row"><div><div class="l">' + esc(title) + '</div><div class="s">' + esc(sub) + '</div>' +
          (hasTime ? '<input type="time" data-action="rem-time" data-k="' + key + '" value="' + esc(rm[key].time) + '" style="margin-top:8px;max-width:130px">' : '') +
          '</div><button class="switch ' + (rm[key].on ? "on" : "") + '" data-action="rem-toggle" data-k="' + key + '" aria-label="' + esc(title) + '"></button></div>';
      };
      return '<p class="tiny muted" style="margin-top:0">التذكيرات دي جوه التطبيق. عشان توصلك والتطبيق مقفول، نزّل ملف التقويم من قسم «تذكير في تقويمك».</p>' +
        row("wird", "تذكير الورد", "كل يوم في ميعاد تحدده") +
        row("morning", "أذكار الصباح", "من الفجر لحد الضحى", true) +
        row("evening", "أذكار المساء", "من العصر لحد المغرب", true) +
        row("kursi", "آية الكرسي بعد كل صلاة", "تنبيه بعد ٥ دقايق من الأذان") +
        '<p class="tiny muted" style="margin-top:12px">لما تقفل التذكير، مش هيجيلك تنبيه للقسم ده، لكن التسجيل شغال عادي.</p>';
    }
    if (id === "appearance") {
      const t = s.theme;
      const opt = function (v, label, note) {
        return '<button class="set-tile" style="min-height:auto;' + (t === v ? "border-color:var(--green);background:var(--green-soft)" : "") + '" data-action="set-theme" data-v="' + v + '">' +
          '<span class="t">' + label + '</span><span class="d">' + note + '</span></button>';
      };
      return '<div class="settings-grid" style="margin-bottom:14px">' +
        opt("light", "نهاري", "أبيض وأخضر") +
        opt("dark", "ليلي", "أخضر غامق وليل") +
        opt("auto", "حسب النظام", "يتبع إعداد جهازك") + '</div>' +
        '<div class="set-row"><div><div class="l">حجم خط المصحف</div><div class="s">بيتحفظ على جهازك</div></div>' +
        '<div class="seg">' + [1, 2, 3].map(function (i) {
          return '<button class="' + ((s.quranSize || 2) === i ? "on" : "") + '" data-action="qsize" data-v="' + i + '">أ</button>';
        }).join("") + '</div></div>';
    }
    if (id === "calendar") {
      return '<p class="tiny muted" style="margin-top:0">نزّل ملف تقويم فيه مواقيت الصلاة + تذكير الورد وأذكار الصباح والمساء + آية الكرسي بعد كل صلاة. ' +
        'ضيفه في Google Calendar، وهيوصلك إشعار وانت قافل التطبيق — من غير سيرفر ولا فلوس.</p>' +
        '<div class="gap8">' +
        '<button class="btn ghost small" data-action="ics" data-m="3" data-r="0">٣ شهور</button>' +
        '<button class="btn ghost small" data-action="ics" data-m="12" data-r="0">سنة كاملة</button>' +
        '<button class="btn ghost small" data-action="ics" data-m="3" data-r="1">٣ شهور + تذكير ربع ساعة</button>' +
        '</div>';
    }
    return '<p class="tiny muted" style="margin-top:0">مواقيت الصلاة بتتحسب بمكتبة adhan من إحداثياتك. القرآن نص تنزيل عثماني مدموج في التطبيق. ' +
      'الأذكار على المشهور في حصن المسلم ومصادرها معاها — راجعها قبل النشر. نور بيلخّص من مصادر معروفة ومش بيفتي، وبيحوّل الحالات الشخصية لدار الإفتاء.</p>' +
      '<div class="divider"></div><h3>بياناتك</h3>' +
      '<p class="tiny muted" style="margin-top:0">كل حاجة محفوظة على جهازك. تقدر تنزّل نسخة احتياطية وترجّعها في أي وقت، أو تنقلها لجهاز تاني.</p>' +
      '<div class="gap8"><button class="btn ghost small" data-action="export-data">نزّل نسخة احتياطية</button>' +
      '<button class="btn ghost small" data-action="import-data">رجّع نسخة</button></div>' +
      '<button class="btn danger block" style="margin-top:16px" data-action="signout">خروج</button>';
  }

  /* =========================================================
     تقويم ICS
     ========================================================= */
  function pad(n) { return String(n).padStart(2, "0"); }
  function dtUTC(d) {
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" +
      pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z";
  }
  function dtDate(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function icsText(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function fold(line) {
    const enc = new TextEncoder().encode(line);
    if (enc.length <= 74) return line;
    let out = [], cur = "", curLen = 0;
    for (const ch of line) {
      const l = new TextEncoder().encode(ch).length;
      if (curLen + l > 73) { out.push(cur); cur = " "; curLen = 1; }
      cur += ch; curLen += l;
    }
    out.push(cur);
    return out.join("\r\n");
  }
  function atTime(day, hhmm) {
    const p = String(hhmm).split(":");
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), +p[0] || 0, +p[1] || 0, 0);
    return d;
  }

  function buildICS(months, withReminders) {
    const L = [];
    L.push("BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Aslehni//PrayerTimes//AR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "X-WR-CALNAME:أصلحني — مواقيت وتذكيرات", "X-WR-TIMEZONE:Africa/Cairo");
    const days = months * 30;
    const stamp = dtUTC(new Date());
    const rm = S.settings.reminders || {};

    for (let i = 0; i < days; i++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
      const t = Prayer.forDate(d);

      // مفاتيح الصلوات من prayer.js نفسه (Prayer.PRAYERS) — قبل كده كان بيستخدم
      // PRAYERS اللي معرّفة جوه app.js، وده كان بيرمي ReferenceError هنا.
      Prayer.PRAYERS.forEach(function (k) {
        if (!t[k]) return;
        const start = t[k], end = new Date(start.getTime() + 20 * 60000);
        L.push("BEGIN:VEVENT",
          "UID:aslehni-" + dtDate(d) + "-" + k + "@aslehni",
          "DTSTAMP:" + stamp,
          "DTSTART:" + dtUTC(start),
          "DTEND:" + dtUTC(end),
          "SUMMARY:" + icsText("أذان " + Prayer.NAMES[k]),
          "DESCRIPTION:" + icsText("مواقيت أصلحني — " + S.settings.city),
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText("أذان " + Prayer.NAMES[k]), "TRIGGER:PT0M", "END:VALARM");
        if (withReminders) {
          [15, 30, 45].forEach(function (m) {
            L.push("BEGIN:VALARM", "ACTION:DISPLAY",
              "DESCRIPTION:" + icsText(Prayer.NAMES[k] + " — " + MOTIVATION[m % MOTIVATION.length]),
              "TRIGGER:PT" + m + "M", "END:VALARM");
          });
        }
        L.push("END:VEVENT");

        // آية الكرسي بعد الصلاة
        if (rm.kursi && rm.kursi.on) {
          const ks = new Date(start.getTime() + 5 * 60000);
          L.push("BEGIN:VEVENT",
            "UID:aslehni-" + dtDate(d) + "-kursi-" + k + "@aslehni",
            "DTSTAMP:" + stamp,
            "DTSTART:" + dtUTC(ks),
            "DTEND:" + dtUTC(new Date(ks.getTime() + 10 * 60000)),
            "SUMMARY:" + icsText("آية الكرسي بعد " + Prayer.NAMES[k]),
            "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText("آية الكرسي بعد " + Prayer.NAMES[k]), "TRIGGER:PT0M", "END:VALARM",
            "END:VEVENT");
        }
      });

      [
        { on: rm.morning && rm.morning.on, time: rm.morning && rm.morning.time, title: "أذكار الصباح", body: "أذكار الصباح — دقيقتين وتبقى خلصتها" },
        { on: rm.evening && rm.evening.on, time: rm.evening && rm.evening.time, title: "أذكار المساء", body: "أذكار المساء — دقيقتين وتبقى خلصتها" },
        { on: rm.wird && rm.wird.on, time: rm.wird && rm.wird.time, title: "ورد القرآن", body: "لسه وردك النهاردة" }
      ].forEach(function (r, idx) {
        if (!r.on || !r.time) return;
        const s0 = atTime(d, r.time);
        L.push("BEGIN:VEVENT",
          "UID:aslehni-" + dtDate(d) + "-rem" + idx + "@aslehni",
          "DTSTAMP:" + stamp,
          "DTSTART:" + dtUTC(s0),
          "DTEND:" + dtUTC(new Date(s0.getTime() + 10 * 60000)),
          "SUMMARY:" + icsText("تذكير: " + r.title),
          "DESCRIPTION:" + icsText(r.body),
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText(r.title), "TRIGGER:PT0M", "END:VALARM",
          "END:VEVENT");
      });

      if (d.getDay() === 5) {
        L.push("BEGIN:VEVENT", "UID:aslehni-" + dtDate(d) + "-kahf@aslehni", "DTSTAMP:" + stamp,
          "DTSTART;VALUE=DATE:" + dtDate(d), "DTEND;VALUE=DATE:" + dtDate(new Date(d.getTime() + 86400000)),
          "SUMMARY:" + icsText("سورة الكهف — يوم الجمعة"),
          "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsText("متنساش سورة الكهف"), "TRIGGER:PT9H", "END:VALARM",
          "END:VEVENT");
      }
    }
    L.push("END:VCALENDAR");
    return L.map(fold).join("\r\n");
  }

  function downloadICS(months, withReminders) {
    const text = buildICS(months, withReminders);
    const blob = new Blob(["\ufeff" + text], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "aslehni-" + months + "m" + (withReminders ? "-rem" : "") + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast("نزّل الملف — ضيفه في Google Calendar");
  }

  /* =========================================================
     الأحداث الخاصة بالصفحات
     ========================================================= */
  async function pagesAction(a, el) {
    if (a === "adhkar-tab") { S.adhkarSection = el.dataset.k; return A.render(); }
    if (a === "zekr-count") return zekrCount(el.dataset.sec, +el.dataset.i);
    if (a === "set-target") return setTargetSheet(el.dataset.k);
    if (a === "pick-target") return pickTarget(el.dataset.k, +el.dataset.n);
    if (a === "quran-back") { S.quranSurah = null; S.quranAyah = null; return A.render(); }
    if (a === "qsize") { A.saveSettings({ quranSize: +el.dataset.v }); return A.render(); }
    if (a === "noor-send") return askNoor(($("#noor-q") || {}).value);
    if (a === "noor-sugg") return askNoor(el.dataset.q);
    if (a === "noor-ai") return askModel(el.dataset.q);
    if (a === "set-section") { S.settingsSection = el.dataset.id; return A.render(); }
    if (a === "set-back") { S.settingsSection = null; return A.render(); }
    if (a === "set-theme") { A.saveSettings({ theme: el.dataset.v }); A.applyTheme(); toast("تم"); return A.render(); }
    if (a === "rem-toggle") {
      const rm = JSON.parse(JSON.stringify(S.settings.reminders));
      rm[el.dataset.k].on = !rm[el.dataset.k].on;
      A.saveSettings({ reminders: rm });
      return A.render();
    }
    if (a === "enable-notif") { await A.askNotifPermission(); return A.render(); }
    if (a === "push-test") {
      toast("بيبعت…");
      const r = await Push.test();
      if (r.ok) toast("اتبعت — لو مجالكش، بص في إعدادات إشعارات المتصفح");
      else if (r.reason === "not_subscribed") toast("الإشعارات مش متسجلة — فعّلها الأول", true);
      else if (r.reason === "forbidden") toast("السيرفر مش عارف الاشتراك ده — اقفل الإشعارات وفعّلها تاني", true);
      else toast("الإرسال فشل: " + (r.reason || "") + (r.status ? " (" + r.status + ")" : ""), true);
      return;
    }
    if (a === "push-off") {
      await Push.disable();
      A.saveSettings({ notif: false });
      toast("اتقفلت — تقدر ترجعها في أي وقت");
      return A.render();
    }
    if (a === "save-name") {
      const name = ($("#set-name") || {}).value || "";
      await Store.saveProfile({ name: name.trim() });
      toast("اتحفظ");
      return A.render();
    }
    if (a === "save-loc") {
      const city = ($("#set-city") || {}).value;
      let lat = parseFloat(($("#set-lat") || {}).value), lon = parseFloat(($("#set-lon") || {}).value);
      if (city && city !== "__custom") {
        const c = A.CITIES.filter(function (x) { return x.name === city; })[0];
        if (c) { lat = c.lat; lon = c.lon; }
      }
      if (!isFinite(lat) || !isFinite(lon)) return toast("الإحداثيات مش صح", true);
      A.saveSettings({ lat: lat, lon: lon, city: (city === "__custom" ? "إحداثيات يدوية" : city), gps: false });
      if (Store.mode === "cloud") { try { await Store.saveProfile({ lat: lat, lon: lon, city: S.settings.city }); } catch (e) {} }
      toast("تم حفظ المكان");
      return A.render();
    }
    if (a === "save-method") {
      A.saveSettings({ method: ($("#set-method") || {}).value });
      toast("تم");
      return A.render();
    }
    if (a === "ics") return downloadICS(+el.dataset.m, el.dataset.r === "1");
    if (a === "signout") { await Store.signOut(); location.reload(); return; }
    if (a === "open-group") { S.group = el.dataset.id; return A.render(); }
    if (a === "back-groups") { S.group = null; S.groupData = null; return A.render(); }
    if (a === "copy-code") {
      try { await navigator.clipboard.writeText(el.dataset.code); toast("الكود اتنسخ"); }
      catch (e) { toast(el.dataset.code); }
      return;
    }
    if (a === "create-group") {
      const name = ($("#grp-name") || {}).value;
      if (!name || !name.trim()) return toast("اكتب اسم المجموعة", true);
      try {
        const g = await Store.createGroup(name.trim());
        S.group = g.id;
        await renderGroupDetail();
        toast("المجموعة اتعملت — كودها " + g.code);
      } catch (e) { toast("مش قادر أنشئ مجموعة: " + (e.message || ""), true); }
      return;
    }
    if (a === "join-group") {
      const code = ($("#grp-code") || {}).value;
      if (!code) return toast("اكتب الكود", true);
      try {
        const g = await Store.joinGroup(code);
        S.group = g.id;
        await renderGroupDetail();
        toast("دخلت المجموعة");
      } catch (e) { toast(e.message || "مش قادر أدخل", true); }
      return;
    }
    if (a === "add-task") {
      const label = ($("#task-label") || {}).value;
      if (!label || !label.trim()) return toast("اكتب اسم المهمة", true);
      await Store.addGroupTask(S.group, label.trim(), 5);
      await renderGroupDetail();
      toast("المهمة اتضافت");
      return;
    }
  }

  /* تغيير وقت التذكير */
  document.addEventListener("change", function (ev) {
    const el = ev.target.closest('[data-action="rem-time"]');
    if (!el) return;
    const rm = JSON.parse(JSON.stringify(S.settings.reminders));
    rm[el.dataset.k].time = el.value || "20:00";
    A.saveSettings({ reminders: rm });
    toast("اتحفظ: " + el.value);
  });

  window.pagesAction = pagesAction;
  window.renderAdhkar = renderAdhkar;
  window.renderQuran = renderQuran;
  window.renderNoor = renderNoor;
  window.renderGroups = renderGroups;
  window.renderSettings = renderSettings;
  window.renderSalah = window.renderSalah || null;
  window.openSurah = openSurah;
})();
