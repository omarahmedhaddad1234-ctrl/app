/* =========================================================
   طبقة البيانات
   ---------------------------------------------------------
   شغّالة بوضعين:
   • local  : مفيش فايربيز. كل حاجة على الجهاز (localStorage).
   • cloud  : فايربيز (Auth + Firestore) — المجموعات المشتركة
              والنقاط بين الأصحاب بتشتغل هنا.

   الـ API واحد في الوضعين، فباقي التطبيق مش بيفرق.
   ========================================================= */
const Store = (function () {
  const FBV = "13.5.1"; // نسخة Firebase JS SDK
  const LS = {
    profile: "aslehni.profile",
    days: "aslehni.days",
    groups: "aslehni.groups",
    current: "aslehni.currentGroup"
  };

  let mode = "local";
  let uid = null;
  let profile = null;
  let F = null;          // { initializeApp, auth, db, mods... }
  let ready = false;
  let authKnown = false;   // فايربيز رد على حالة الدخول ولا لسه
  let authListeners = [];

  const cfg = window.ASLEHNI_CONFIG;
  const fbConfigured = !!(cfg.firebase && cfg.firebase.apiKey && cfg.firebase.projectId);

  /* ---------------- أدوات محلية ---------------- */
  function lsGet(k, d) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }
    catch (e) { return d; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  /* ---------------- التهيئة ---------------- */
  async function init() {
    if (fbConfigured) {
      try {
        await initFirebase();
        mode = "cloud";
      } catch (e) {
        console.error("Firebase init failed, falling back to local:", e);
        mode = "local";
      }
    }
    ready = true;
    if (mode === "local") {
      profile = lsGet(LS.profile, null);
      authListeners.forEach(function (cb) { cb(profile); });
    }
    return mode;
  }

  async function initFirebase() {
    const base = "https://www.gstatic.com/firebasejs/" + FBV + "/";
    // لو النت بطيء منفضلش مستنيين للأبد
    const [appMod, authMod, fsMod] = await Promise.race([
      Promise.all(["app", "auth", "firestore"].map(function (n) { return import(base + "firebase-" + n + ".js"); })),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error("Firebase timeout")); }, 8000); })
    ]);

    const app = appMod.initializeApp(cfg.firebase);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);

    F = { app: app, auth: auth, db: db, authMod: authMod, fsMod: fsMod, appMod: appMod };
    try { await authMod.setPersistence(auth, authMod.browserLocalPersistence); } catch (e) {}

    authMod.onAuthStateChanged(auth, async function (user) {
      if (!user) { authKnown = true; uid = null; profile = null; authListeners.forEach(function (cb) { cb(null); }); return; }
      uid = user.uid;
      try {
        const snap = await fsMod.getDoc(fsMod.doc(db, "users", uid));
        if (snap.exists()) profile = snap.data();
        else profile = { phone: user.phoneNumber || phoneFromEmail(user.email), name: "", points: 0, groups: [], createdAt: Date.now() };
        profile.uid = uid;
      } catch (e) {
        profile = { uid: uid, phone: user.phoneNumber || "", name: "", points: 0, groups: [] };
      }
      authKnown = true;
      authListeners.forEach(function (cb) { cb(profile); });
    });
  }

  function onAuth(cb) {
    authListeners.push(cb);
    if (ready && (mode === "local" || authKnown)) cb(profile);
  }

  /* ---------------- الدخول ---------------- */
  function phoneFromEmail(email) {
    const m = /^p(\d+)@/.exec(email || "");
    return m ? "+" + m[1] : "";
  }

  function emailFor(phone) {
    return "p" + String(phone).replace(/[^\d]/g, "") + "@aslehni.local";
  }

  async function signUpOrIn(phone, pin) {
    phone = String(phone).trim();
    if (mode === "local") {
      profile = { uid: "local-" + phone, phone: phone, name: lsGet(LS.profile, {}).name || "", points: lsGet("aslehni.points", 0), groups: [], saves: { month: "", used: 0, days: [] } };
      lsSet(LS.profile, profile);
      authListeners.forEach(function (cb) { cb(profile); });
      return profile;
    }
    const A = F.authMod, auth = F.auth;
    try {
      const cred = await A.createUserWithEmailAndPassword(auth, emailFor(phone), pin);
      uid = cred.user.uid;
      profile = { phone: phone, name: "", points: 0, groups: [], saves: { month: "", used: 0, days: [] }, createdAt: Date.now() };
      await F.fsMod.setDoc(F.fsMod.doc(F.db, "users", uid), profile);
      profile.uid = uid;
      authListeners.forEach(function (cb) { cb(profile); });
      return profile;
    } catch (e) {
      if (e.code === "auth/email-already-in-use") {
        const cred = await A.signInWithEmailAndPassword(auth, emailFor(phone), pin);
        uid = cred.user.uid;
        const snap = await F.fsMod.getDoc(F.fsMod.doc(F.db, "users", uid));
        profile = snap.exists() ? snap.data() : { phone: phone, name: "", points: 0, groups: [] };
        profile.uid = uid;
        authListeners.forEach(function (cb) { cb(profile); });
        return profile;
      }
      if (e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") {
        throw new Error("الرقم السري غلط");
      }
      if (e.code === "auth/weak-password") throw new Error("الرقم السري قصير، خليه ٦ أرقام على الأقل");
      if (e.code === "auth/operation-not-allowed") throw new Error("لازم تفعّل Email/Password في Firebase Console");
      throw e;
    }
  }

  /* وضع SMS (اختياري) */
  async function sendSmsCode(phone, recaptchaContainer) {
    if (mode !== "cloud") throw new Error("وضع SMS محتاج فايربيز");
    const A = F.authMod;
    if (!F.recaptcha) {
      F.recaptcha = new A.RecaptchaVerifier(F.auth, recaptchaContainer || "recaptcha-container", { size: "invisible" });
    }
    F.confirmResult = await A.signInWithPhoneNumber(F.auth, phone, F.recaptcha);
  }
  async function confirmSmsCode(code) {
    const cred = await F.confirmResult.confirm(code);
    uid = cred.user.uid;
    const snap = await F.fsMod.getDoc(F.fsMod.doc(F.db, "users", uid));
    profile = snap.exists() ? snap.data() : { phone: cred.user.phoneNumber, name: "", points: 0, groups: [] };
    profile.uid = uid;
    authListeners.forEach(function (cb) { cb(profile); });
    return profile;
  }

  async function signOut() {
    if (mode === "cloud") await F.authMod.signOut(F.auth);
    profile = null; uid = null;
    authListeners.forEach(function (cb) { cb(null); });
  }

  /* ---------------- البروفايل والنقاط ---------------- */
  function getProfile() { return profile; }

  /* وضع الضيف: بيشوف كل حاجة، ومفيش أي كتابة. */
  function enterGuest() {
    profile = { uid: "guest", guest: true, name: "ضيف", phone: "", points: 0, groups: [] };
    authListeners.forEach(function (cb) { cb(profile); });
    return profile;
  }
  function isGuest() { return !!(profile && profile.guest); }

  async function saveProfile(patch) {
    profile = Object.assign({}, profile, patch);
    if (mode === "local") { lsSet(LS.profile, profile); return profile; }
    await F.fsMod.setDoc(F.fsMod.doc(F.db, "users", uid), patch, { merge: true });
    return profile;
  }

  async function addPoints(delta) {
    if (!delta) return;
    if (mode === "local") {
      profile.points = (profile.points || 0) + delta;
      lsSet(LS.profile, profile);
      return;
    }
    const fs = F.fsMod;
    await fs.updateDoc(fs.doc(F.db, "users", uid), { points: fs.increment(delta) });
    profile.points = (profile.points || 0) + delta;
    // نحدّث نسخة النقاط في كل مجموعة (عشان الترتيب يبان للأصحاب)
    const gids = profile.groups || [];
    await Promise.all(gids.map(function (gid) {
      return fs.setDoc(fs.doc(F.db, "groups", gid, "members", uid), { points: fs.increment(delta) }, { merge: true }).catch(function () {});
    }));
  }

  /* ---------------- الأيام (التشكيل) ---------------- */
  async function getDay(dateKey) {
    if (isGuest()) return { tasks: {}, saved: false };
    if (mode === "local") {
      const days = lsGet(LS.days, {});
      return days[dateKey] || { tasks: {}, saved: false };
    }
    const snap = await F.fsMod.getDoc(F.fsMod.doc(F.db, "users", uid, "days", dateKey));
    return snap.exists() ? snap.data() : { tasks: {}, saved: false };
  }

  async function getDays(keys) {
    const out = {};
    for (const k of keys) out[k] = await getDay(k);
    return out;
  }

  async function setTask(dateKey, taskId, value) {
    if (mode === "local") {
      const days = lsGet(LS.days, {});
      const d = days[dateKey] || { tasks: {}, saved: false };
      d.tasks = d.tasks || {};
      if (value === null || value === undefined || value === false) delete d.tasks[taskId];
      else d.tasks[taskId] = value;
      days[dateKey] = d;
      lsSet(LS.days, days);
      return d;
    }
    const fs = F.fsMod;
    const ref = fs.doc(F.db, "users", uid, "days", dateKey);
    // setDoc مبيفهمش "tasks.id" كمسار، لازم كائن متداخل
    const patch = { tasks: {} };
    patch.tasks[taskId] = (value === null || value === undefined || value === false) ? fs.deleteField() : value;
    await fs.setDoc(ref, patch, { merge: true });
    return getDay(dateKey);
  }

  async function markSaved(dateKey) {
    if (mode === "local") {
      const days = lsGet(LS.days, {});
      const d = days[dateKey] || { tasks: {}, saved: false };
      d.saved = true;
      days[dateKey] = d;
      lsSet(LS.days, days);
      return d;
    }
    await F.fsMod.setDoc(F.fsMod.doc(F.db, "users", uid, "days", dateKey), { saved: true }, { merge: true });
    return getDay(dateKey);
  }

  /* ---------------- المجموعات ---------------- */
  function randomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  // المهام الأساسية (الصلوات والسنن والأذكار والورد والدعاء) موجودة في التطبيق نفسه،
  // فالمجموعة بتبدأ من غير مهام زيادة، وصاحبها يضيف اللي يحبه.
  // core = قايمة المهام اليومية المثبتة: بتتكتب مرة واحدة وقت الإنشاء
  // ومحدش يقدر يغيّرها بعد كده (القواعد في firestore.rules بتمنع ده).
  const DEFAULT_GROUP_TASKS = [];
  const CORE_TASK_IDS = (typeof Tracker !== "undefined" && Tracker.CORE_IDS) ? Tracker.CORE_IDS.slice() : [];

  /* مهمة زيادة جديدة: id مش بيتصادم مع المهام الأساسية */
  function newExtraTask(label, points) {
    return { id: "g_" + Date.now() + "_" + Math.floor(Math.random() * 1000), label: label, points: points || 5 };
  }

  async function createGroup(name) {
    const code = randomCode();
    if (mode === "local") {
      const groups = lsGet(LS.groups, []);
      const g = {
        id: "g-" + code, name: name, code: code, ownerUid: profile.uid,
        core: CORE_TASK_IDS.slice(),
        tasks: DEFAULT_GROUP_TASKS.slice(),
        members: [{ uid: profile.uid, name: profile.name || "أنا", phone: profile.phone, points: profile.points || 0 }]
      };
      groups.push(g); lsSet(LS.groups, groups);
      return g;
    }
    const fs = F.fsMod;
    const ref = await fs.addDoc(fs.collection(F.db, "groups"), {
      name: name, code: code, ownerUid: uid, ownerPhone: profile.phone || "",
      core: CORE_TASK_IDS.slice(),
      tasks: DEFAULT_GROUP_TASKS.slice(), createdAt: Date.now()
    });
    await fs.setDoc(fs.doc(F.db, "groups", ref.id, "members", uid), {
      name: profile.name || "", phone: profile.phone || "", points: profile.points || 0, joinedAt: Date.now()
    });
    await fs.updateDoc(fs.doc(F.db, "users", uid), { groups: fs.arrayUnion(ref.id) });
    profile.groups = (profile.groups || []).concat([ref.id]);
    return { id: ref.id, name: name, code: code, ownerUid: uid, core: CORE_TASK_IDS.slice(), tasks: DEFAULT_GROUP_TASKS.slice() };
  }

  async function joinGroup(code) {
    code = String(code).toUpperCase().trim();
    if (mode === "local") {
      const groups = lsGet(LS.groups, []);
      const g = groups.find(function (x) { return x.code === code; });
      if (!g) throw new Error("مفيش مجموعة بالكود ده على الجهاز. المجموعات المشتركة محتاجة فايربيز (شوف README).");
      return g;
    }
    const fs = F.fsMod;
    const q = fs.query(fs.collection(F.db, "groups"), fs.where("code", "==", code));
    const res = await fs.getDocs(q);
    if (res.empty) throw new Error("مفيش مجموعة بالكود ده");
    const docSnap = res.docs[0];
    await fs.setDoc(fs.doc(F.db, "groups", docSnap.id, "members", uid), {
      name: profile.name || "", phone: profile.phone || "", points: profile.points || 0, joinedAt: Date.now()
    }, { merge: true });
    await fs.updateDoc(fs.doc(F.db, "users", uid), { groups: fs.arrayUnion(docSnap.id) });
    profile.groups = (profile.groups || []).concat([docSnap.id]);
    return Object.assign({ id: docSnap.id }, docSnap.data());
  }

  async function getGroup(gid) {
    if (mode === "local") {
      const groups = lsGet(LS.groups, []);
      const g = groups.find(function (x) { return x.id === gid; });
      return g || null;
    }
    const fs = F.fsMod;
    const snap = await fs.getDoc(fs.doc(F.db, "groups", gid));
    if (!snap.exists()) return null;
    const membersSnap = await fs.getDocs(fs.collection(F.db, "groups", gid, "members"));
    const members = membersSnap.docs.map(function (d) { return Object.assign({ uid: d.id }, d.data()); });
    return Object.assign({ id: gid }, snap.data(), { members: members });
  }

  async function addGroupTask(gid, label, points) {
    const task = newExtraTask(label, points);
    if (mode === "local") {
      const groups = lsGet(LS.groups, []);
      const g = groups.find(function (x) { return x.id === gid; });
      if (g) {
        // core مابتتلمسش: المهام الأساسية بتفضل زي ما هي
        g.tasks = (g.tasks || []).concat([task]);
        lsSet(LS.groups, groups);
      }
      return g;
    }
    const fs = F.fsMod;
    // arrayUnion بتضيف عنصر واحد بس، ومش بتلمس core
    await fs.updateDoc(fs.doc(F.db, "groups", gid), { tasks: fs.arrayUnion(task) });
    return getGroup(gid);
  }

  async function myGroups() {
    if (isGuest()) return [];
    if (mode === "local") return lsGet(LS.groups, []);
    const gids = (profile && profile.groups) || [];
    const out = [];
    for (const gid of gids) {
      try { const g = await getGroup(gid); if (g) out.push(g); } catch (e) {}
    }
    return out;
  }

  return {
    init: init, onAuth: onAuth, getProfile: getProfile, enterGuest: enterGuest, isGuest: isGuest, saveProfile: saveProfile,
    signUpOrIn: signUpOrIn, sendSmsCode: sendSmsCode, confirmSmsCode: confirmSmsCode, signOut: signOut,
    getDay: getDay, getDays: getDays, setTask: setTask, markSaved: markSaved,
    addPoints: addPoints, createGroup: createGroup, joinGroup: joinGroup, getGroup: getGroup,
    addGroupTask: addGroupTask, myGroups: myGroups,
    get mode() { return mode; },
    get configured() { return fbConfigured; },
    get fb() { return F; },
    CORE_TASK_IDS: CORE_TASK_IDS,
    DEFAULT_GROUP_TASKS: DEFAULT_GROUP_TASKS
  };
})();
