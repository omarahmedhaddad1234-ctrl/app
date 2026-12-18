/* =========================================================
   نموذج المتتبع — مصدر واحد للحقيقة
   ---------------------------------------------------------
   كل حاجة بتتسجّل في يوم (tasks). كل عنصر (item) له:
   id، عنوان، مجموعة، نقاط، ومكان يوديه عشان يعمله.
   الشبكة الأسبوعية والتودو ليست والصفحات كلها بتقرأ من هنا.
   ========================================================= */
const Tracker = (function () {

  /* ---------------- النقاط ---------------- */
  const PTS = {
    ontime: 10, late: 5, sunnah: 4,
    adhkar_morning: 5, adhkar_evening: 5, adhkar_all: 8,
    adhkar_sleep: 5, adhkar_after_prayer: 3,
    wird_read: 10, wird_listen: 5, wird_tadabbur: 5,
    duha: 4, witr: 4, qiyam: 4,
    bak: 2, sunna_revive: 5, kursi: 2, fast: 10,
    kahf: 10, dua_yaseen: 5
  };

  /* السنن الرواتب — بتظهر جوه صفحة الصلاة */
  const SUNNAH = {
    fajr:    [{ id: "sunnah_fajr", label: "سنة الفجر (ركعتين قبل)", pts: 4 }],
    dhuhr:   [{ id: "sunnah_dhuhr_pre", label: "سنة الظهر (ركعتين قبل)", pts: 4 },
              { id: "sunnah_dhuhr_post", label: "سنة الظهر (ركعتين بعد)", pts: 4 }],
    asr:     [],
    maghrib: [{ id: "sunnah_maghrib", label: "سنة المغرب (ركعتين بعد)", pts: 4 }],
    isha:    [{ id: "sunnah_isha", label: "سنة العشاء (ركعتين بعد)", pts: 4 }]
  };

  /* ---------------- الباقيات الصالحات (من adhkar.js) ---------------- */
  const BAKIYAT = ADHKAR.bakiyat.items;

  /* ---------------- العناصر ---------------- */
  const ITEMS = {};
  function def(id, label, group, points, go, extra) {
    ITEMS[id] = Object.assign({ id: id, label: label, group: group, points: points, go: go }, extra || {});
    return ITEMS[id];
  }

  ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) {
    def(k, { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" }[k],
      "fard", PTS.ontime, { page: "salah", focus: k }, { type: "prayer" });
  });

  def("adhkar_morning", "أذكار الصباح", "adhkar", PTS.adhkar_morning, { page: "adhkar", section: "morning" });
  def("adhkar_evening", "أذكار المساء", "adhkar", PTS.adhkar_evening, { page: "adhkar", section: "evening" });
  def("adhkar_all", "الأذكار (الباقي)", "adhkar", PTS.adhkar_all, { page: "adhkar", section: "afterPrayer" },
    { derived: true, sub: "بعد الصلاة + النوم + الباقيات" });

  def("wird_read", "قراءة الورد", "wird", PTS.wird_read, { page: "quran", mode: "read" });
  def("wird_listen", "استماع", "wird", PTS.wird_listen, { page: "quran", mode: "listen" });
  def("wird_tadabbur", "تدبر", "wird", PTS.wird_tadabbur, { page: "quran", mode: "tadabbur" });

  def("duha", "صلاة الضحى", "nawafil", PTS.duha, { page: "salah", focus: "duha" });
  def("witr", "الوتر", "nawafil", PTS.witr, { page: "salah", focus: "witr" });
  def("qiyam", "قيام الليل", "nawafil", PTS.qiyam, { page: "salah", focus: "qiyam" });

  BAKIYAT.forEach(function (b) { def(b.key, b.text, "bakiyat", PTS.bak, { page: "adhkar", section: "bakiyat", focus: b.key }, { adhkarItem: true }); });

  def("adhkar_sleep", "أذكار النوم", "adhkar_rest", PTS.adhkar_sleep, { page: "adhkar", section: "sleep" });
  def("adhkar_after_prayer", "أذكار بعد الصلاة", "adhkar_rest", PTS.adhkar_after_prayer, { page: "adhkar", section: "afterPrayer" });

  def("sunna_revive", "إحياء سنة مهجورة", "sunnah", PTS.sunna_revive, { action: "pick-sunnah" });

  ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) {
    def("kursi_" + k, "آية الكرسي بعد " + { fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" }[k],
      "kursi", PTS.kursi, { page: "salah", focus: k }, { type: "kursi", prayer: k });
  });

  def("kahf", "سورة الكهف (الجمعة)", "extra", PTS.kahf, { page: "quran", surah: 18 }, { fridayOnly: true });
  def("dua_yaseen", "الدعاء لياسين محمود رحمه الله", "extra", PTS.dua_yaseen, { page: "todo" });

  /* ---------------- المهام الأساسية (ثابتة في كل مجموعة) ----------------
     دي نفس المهام اليومية اللي في التودو ليست. بتتكتب في المجموعة وقت
     إنشائها (core) ومحدش — لا العضو ولا صاحب المجموعة — يقدر يمسحها
     أو يعدّلها، لا من الشاشة ولا بكتابة مباشرة في فايرستور
     (شوف firestore.rules). الأعضاء بيضيفوا مهامهم في tasks لوحدها.
     مستثنيين: الكهف (جمعة بس) والدعاء الشخصي (extra) — دول مش
     مهام يومية تخص المجموعة. */
  const CORE_GROUPS = ["fard", "nawafil", "adhkar", "adhkar_rest", "wird", "bakiyat", "kursi", "sunnah"];
  const CORE_IDS = Object.keys(ITEMS).filter(function (id) {
    const it = ITEMS[id];
    return CORE_GROUPS.indexOf(it.group) >= 0 && !it.fridayOnly;
  });
  function isCore(id) { return CORE_IDS.indexOf(id) >= 0; }

  /* ---------------- المجموعات (كروت الشبكة) ----------------
     نفس ترتيب الصورة اللي بعتها: الفوائت، الأذكار، ورد القرآن،
     النوافل، الباقيات الصالحات، إحياء سنة مهجورة. */
  const GROUPS = [
    { id: "fard", title: "الفوائت", sub: "الصلوات الخمس", cols: ["fajr", "dhuhr", "asr", "maghrib", "isha"] },
    { id: "adhkar", title: "الأذكار", sub: "صباح · مساء · الباقي", cols: ["adhkar_morning", "adhkar_evening", "adhkar_all"] },
    { id: "wird", title: "ورد القرآن", sub: "قراءة · استماع · تدبر", cols: ["wird_read", "wird_listen", "wird_tadabbur"] },
    { id: "nawafil", title: "النوافل", sub: "الضحى · الوتر · القيام", cols: ["duha", "witr", "qiyam"] },
    { id: "bakiyat", title: "الباقيات الصالحات", sub: "كل يوم", transposed: true, rows: BAKIYAT.map(function (b) { return b.key; }) },
    { id: "sunnah", title: "إحياء سنة مهجورة", sub: "سنة واحدة كل يوم", cols: ["sunna_revive"] }
  ];

  /* التودو ليست: كله تحت بعضه، بترتيب منطقي */
  const TODO_GROUPS = [
    { id: "fard", title: "الصلوات" },
    { id: "nawafil", title: "النوافل" },
    { id: "adhkar", title: "الأذكار" },
    { id: "adhkar_rest", title: "بقية الأذكار" },
    { id: "wird", title: "ورد القرآن" },
    { id: "bakiyat", title: "الباقيات الصالحات" },
    { id: "kursi", title: "آية الكرسي بعد كل صلاة" },
    { id: "sunnah", title: "إحياء سنة مهجورة" },
    { id: "extra", title: "زيادة" }
  ];

  /* ---------------- قراءة الحالة ---------------- */
  function tasksOf(day) { return (day && day.tasks) || {}; }

  function isDone(day, id) {
    const t = tasksOf(day);
    const v = t[id];
    if (id === "adhkar_all") return !!(t.adhkar_after_prayer && t.adhkar_sleep && allBakiyat(day));
    if (ITEMS[id] && ITEMS[id].type === "prayer") return v === "ontime" || v === "late";
    return !!v;
  }
  function isLate(day, id) {
    const v = tasksOf(day)[id];
    return v === "late";
  }
  function allBakiyat(day) {
    return BAKIYAT.every(function (b) { return !!tasksOf(day)[b.key]; });
  }
  function bakiyatCount(day) {
    return BAKIYAT.filter(function (b) { return !!tasksOf(day)[b.key]; }).length;
  }

  /* النقاط: مجموع كل عنصر مكتمل في اليوم */
  function pointsForDay(day, extraTasks) {
    const t = tasksOf(day);
    let p = 0;
    ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (k) {
      if (t[k] === "ontime") p += PTS.ontime;
      else if (t[k] === "late") p += PTS.late;
    });
    Object.keys(SUNNAH).forEach(function (k) {
      SUNNAH[k].forEach(function (s) { if (t[s.id]) p += s.pts; });
    });
    Object.keys(ITEMS).forEach(function (id) {
      const it = ITEMS[id];
      if (it.type === "prayer") return; // محسوبة فوق
      if (id === "adhkar_all") { if (isDone(day, id)) p += it.points; return; }
      if (it.derived) return;
      if (t[id]) p += it.points;
    });
    if (t.fast === "fast" || t.fast === "ramadan" || t.fast === "qada") p += PTS.fast;
    (extraTasks || []).forEach(function (gt) { if (t[gt.id]) p += (gt.points || 5); });
    return p;
  }

  /* العناصر المستحقة في يوم معيّن (بيوم الجمعة تظهر الكهف) */
  function itemsForDay(dateObj) {
    const dow = (dateObj || new Date()).getDay();
    const out = [];
    Object.keys(ITEMS).forEach(function (id) {
      const it = ITEMS[id];
      if (it.fridayOnly && dow !== 5) return;
      out.push(it);
    });
    return out;
  }

  /* مشتق: الأذكار (الباقي) بيتقفل لوحده لما كل أجزائه تخلص */
  function derivedPatch(day) {
    const want = isDone(day, "adhkar_all");
    const t = tasksOf(day);
    if (want && !t.adhkar_all) return { adhkar_all: true };
    if (!want && t.adhkar_all) return { adhkar_all: null };
    return null;
  }

  /* ترحيل بيانات النسخة القديمة */
  function migrate(tasks) {
    const t = Object.assign({}, tasks || {});
    if (t.wird && !t.wird_read) { t.wird_read = true; }
    delete t.wird;
    delete t.adhkar_after; // اسم قديم
    return t;
  }

  const SHORT = {
    fajr: "الفجر", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
    adhkar_morning: "صباح", adhkar_evening: "مساء", adhkar_all: "الباقي",
    wird_read: "قراءة", wird_listen: "استماع", wird_tadabbur: "تدبر",
    duha: "الضحى", witr: "الوتر", qiyam: "القيام", sunna_revive: "سنة"
  };
  function short(id) {
    if (SHORT[id]) return SHORT[id];
    const b = BAKIYAT.filter(function (x) { return x.key === id; })[0];
    if (b && b.short) return b.short;
    const it = ITEMS[id];
    return it ? it.label : id;
  }

  function label(id) { return (ITEMS[id] && ITEMS[id].label) || id; }
  function points(id) { return (ITEMS[id] && ITEMS[id].points) || 0; }

  /* أيام الأسبوع (الأحد → السبت) لأسبوع معيّن: offset 0 = الأسبوع الحالي */
  function weekDays(offset) {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + (offset * 7));
    const out = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      out.push({ date: d, key: Prayer.dateKey(d), label: Prayer.weekdayAr(d), short: Prayer.weekdayAr(d).replace(/^ال/, "") });
    }
    return out;
  }

  return {
    PTS: PTS, SUNNAH: SUNNAH, ITEMS: ITEMS, GROUPS: GROUPS, TODO_GROUPS: TODO_GROUPS, BAKIYAT: BAKIYAT,
    CORE_IDS: CORE_IDS, CORE_GROUPS: CORE_GROUPS, isCore: isCore,
    isDone: isDone, isLate: isLate, allBakiyat: allBakiyat, bakiyatCount: bakiyatCount,
    pointsForDay: pointsForDay, itemsForDay: itemsForDay, derivedPatch: derivedPatch,
    migrate: migrate, label: label, short: short, points: points, weekDays: weekDays, tasksOf: tasksOf
  };
})();
