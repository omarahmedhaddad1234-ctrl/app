/* =========================================================
   نور — الوصلة بالموديل (اختياري)
   ---------------------------------------------------------
   المفتاح مش هنا. التطبيق بيكلم بروكسي صغير (Cloudflare Worker)
   وهو اللي بيكلم Gemini. لو مفيش بروكسي متظبط، أو مفيش نت،
   التطبيق بيرجع للإجابات المحلية عادي ومبيقعش.
   ========================================================= */
(function () {
  "use strict";

  function cfg() { return (window.ASLEHNI_CONFIG || {}); }

  function configured() {
    const u = cfg().aiProxyUrl;
    return !!(u && /^https?:\/\//i.test(String(u)));
  }

  const MESSAGES = {
    not_configured: "الموديل مش متظبط في التطبيق ده، فالإجابة اللي فوق هي اللي عندي.",
    offline: "مفيش نت دلوقتي، فمش قادر أوصل للموديل. جرّب لما النت يرجع.",
    timeout: "الموديل اتأخر في الرد. جرّب تسأل تاني بعد شوية.",
    network: "مش قادر أوصل للموديل دلوقتي. جرّب تاني بعد شوية.",
    rate_limited: "الموديل وصل حده اليومي (٥٠٠ سؤال في اليوم على الحساب المجاني). هيرجع يشتغل بعد نص الليل بتوقيت كاليفورنيا.",
    too_long: "السؤال طويل أوي. اختصره شوية وجرّب تاني.",
    blocked: "الموديل مردّش على السؤال ده. جرّب تصيغه بطريقة تانية، أو اسأل دار الإفتاء.",
    no_key: "المفتاح مش متظبط على البروكسي. صاحب التطبيق لازم يحطه في إعدادات Cloudflare.",
    upstream: "الموديل مش راضي يرد دلوقتي. جرّب تاني بعد شوية.",
    bad_request: "حصلت مشكلة في السؤال. جرّب تاني."
  };

  async function ask(question) {
    if (!configured()) return { ok: false, error: "not_configured" };
    if (navigator.onLine === false) return { ok: false, error: "offline" };

    const ctrl = (typeof AbortController !== "undefined") ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 18000) : null;
    try {
      const headers = { "Content-Type": "application/json" };
      if (cfg().aiProxyToken) headers["x-aslehni"] = String(cfg().aiProxyToken);
      const res = await fetch(cfg().aiProxyUrl, {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ question: String(question).slice(0, 400) }),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!data) return { ok: false, error: res.status === 429 ? "rate_limited" : "upstream" };
      if (data.ok === false) return { ok: false, error: data.error || "upstream" };
      if (!data.answer) return { ok: false, error: "blocked" };
      return {
        ok: true,
        answer: String(data.answer),
        source: data.source ? String(data.source) : "",
        confident: data.confident !== false,
        model: data.model ? String(data.model) : ""
      };
    } catch (e) {
      if (timer) clearTimeout(timer);
      return { ok: false, error: (e && e.name === "AbortError") ? "timeout" : "network" };
    }
  }

  window.NoorAI = {
    configured: configured,
    ask: ask,
    message: function (code) { return MESSAGES[code] || MESSAGES.upstream; }
  };
})();
