/* =========================================================
   إعدادات أصلحني — عدّل هنا بس
   ========================================================= */
var __ASLEHNI_ROOT = (typeof window !== "undefined") ? window : self;
__ASLEHNI_ROOT.ASLEHNI_CONFIG = {

  /* ---------- ١) فايربيز ----------
     لو سبت القيم فاضية، التطبيق يشتغل "محلي" على الجهاز بس
     (كل حاجة شغالة ما عدا المجموعات المشتركة).
     لما تحط القيم بتاعتك من Firebase Console > Project settings،
     المجموعات والنقاط بين الأصحاب تشتغل. */
  firebase: {
    apiKey:            "AIzaSyDzpPxwWIeVbYHLptZc2971Z0GKA482NgA",
    authDomain:        "aslehny.firebaseapp.com",
    projectId:         "aslehny",
    storageBucket:     "aslehny.firebasestorage.app",
    messagingSenderId: "1068646847232",
    appId:             "1:1068646847232:web:5388a515e70e28f9ce99e5"
  },

  /* ---------- ٢) طريقة الدخول ----------
     "pin" : رقم الموبايل + رقم سري بسيط. مجاني تماماً على خطة Spark.
     "sms" : كود SMS من فايربيز. محتاج خطة Blaze (بطاقة) — شوف README. */
  authMode: "pin",

  /* ---------- ٣) المكان ----------
     الإسكندرية. لو حد في مكان تاني، بيقدر يغيّره من الإعدادات
     وبيتحفظ على جهازه. */
  location: { lat: 31.2001, lon: 29.9187, city: "الإسكندرية" },

  /* طريقة الحساب: Egyptian = الهيئة المصرية العامة للمساحة (الفجر ١٩.٥، العشاء ١٧.٥) */
  method: "Egyptian",

  /* ---------- ٤) الإشعارات وانت قافل التطبيق (Push حقيقي) ----------
     الاتنين دول مش أسرار: رابط الـ Worker والمفتاح العام (public).
     المفتاح الخاص بيتحفظ في الـ Worker نفسه ومش بيوصل للمتصفح أبداً.
     الخطوات كاملة في worker/README-push-ar.md — من غيرهم الإشعارات
     وهي قافل مش هتشتغل (والتطبيق بيفضل شغال عادي). */
  push: {
    workerUrl: "",        // مثال: "https://aslehni-push.YOUR-NAME.workers.dev"
    vapidPublicKey: ""    // المفتاح العام من worker/vapid-keygen.html
  },

  /* ---------- ٥) مساعد الأسئلة (اختياري) ----------
     لو حطيت رابط Cloud Function بترد على الأسئلة بموديل، التطبيق
     هيستخدمه. لو فاضي، التطبيق بيجاوب من قاعدة أسئلة محلية + لينكات
     لمصادر معروفة. شوف optional/functions. */
  aiProxyUrl: ""
};
