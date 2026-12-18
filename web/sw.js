/* أصلحني — service worker: أوفلاين + إشعارات Push */
const CACHE = "aslehni-v6";
const SHELL = [
  "./", "./index.html", "./css/app.css", "./manifest.webmanifest",
  "./js/config.js", "./js/prayer.js", "./js/adhkar.js", "./js/tracker.js",
  "./js/noor.js", "./data/quran.js", "./js/store.js", "./js/push.js",
  "./js/app.js", "./js/pages.js", "./vendor/adhan.umd.min.js",
  "./icons/icon-192.png", "./icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return c.add(u).catch(function () {});
    }));
  }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // سيب فايربيز وجوجل والـ Worker على الشبكة
  if (/gstatic|googleapis|firebaseio|cloudfunctions|fonts\.g|workers\.dev/.test(url.hostname)) return;
  if (url.origin !== location.origin) return;

  e.respondWith(caches.match(e.request).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (res) {
      const copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy).catch(function () {}); });
      return res;
    }).catch(function () {
      return caches.match("./index.html");
    });
  }));
});

/* =========================================================
   الإشعارات — ده الجزء اللي بيشتغل والتطبيق مقفول
   ========================================================= */
self.addEventListener("push", function (e) {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    d = { title: "أصلحني", body: e.data ? e.data.text() : "" };
  }
  const title = d.title || "أصلحني";
  const opts = {
    body: d.body || "",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    dir: "rtl",
    lang: "ar",
    tag: d.tag || "aslehni",
    renotify: true,
    requireInteraction: false,
    vibrate: [90, 70, 90],
    data: { url: d.url || "./index.html", slot: d.slot || "" }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./index.html";
  const slot = (e.notification.data && e.notification.data.slot) || "";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.url.indexOf(location.origin) === 0) {
          try { c.postMessage({ type: "push-click", slot: slot }); } catch (err) {}
          return c.focus();
        }
      }
      return clients.openWindow(target);
    })
  );
});

/* تجديد الاشتراك لو المتصفح جدّده لوحده (مش مضمون في كل المتصفحات،
   وده السبب إن التطبيق بيعيد التسجيل كل ما يتفتح كمان). */
function idbGet(key) {
  return new Promise(function (resolve) {
    let req;
    try { req = indexedDB.open("aslehni-push", 1); } catch (e) { return resolve(null); }
    req.onupgradeneeded = function () { try { req.result.createObjectStore("kv"); } catch (e) {} };
    req.onsuccess = function () {
      try {
        const g = req.result.transaction("kv", "readonly").objectStore("kv").get(key);
        g.onsuccess = function () { resolve(g.result || null); };
        g.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    };
    req.onerror = function () { resolve(null); };
  });
}
function idbSet(key, value) {
  return new Promise(function (resolve) {
    let req;
    try { req = indexedDB.open("aslehni-push", 1); } catch (e) { return resolve(); }
    req.onupgradeneeded = function () { try { req.result.createObjectStore("kv"); } catch (e) {} };
    req.onsuccess = function () {
      try {
        const tx = req.result.transaction("kv", "readwrite");
        tx.objectStore("kv").put(value, key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      } catch (e) { resolve(); }
    };
    req.onerror = function () { resolve(); };
  });
}
function b64uToBytes(s) {
  s = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

self.addEventListener("pushsubscriptionchange", function (e) {
  e.waitUntil((async function () {
    try {
      const vapid = await idbGet("vapid");
      const auth = await idbGet("auth");
      const worker = await idbGet("worker");
      const payloadRaw = await idbGet("payload");
      if (!vapid || !worker || !payloadRaw) return;
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64uToBytes(vapid)
      });
      let body;
      try { body = JSON.parse(payloadRaw); } catch (e) { return; }
      body.sub = sub.toJSON();
      body.auth = auth || "";
      const res = await fetch(worker + "/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json().catch(function () { return null; });
      if (data && data.auth) {
        await idbSet("auth", data.auth);
        try { body.auth = data.auth; await idbSet("payload", JSON.stringify(body)); } catch (e) {}
      }
      await idbSet("endpoint", sub.endpoint);
    } catch (err) {}
  })());
});
