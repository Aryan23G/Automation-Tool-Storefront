/* engage.js: Assignment 3 features
   1. Live chat widget (simulated, auto-greeting + keyword replies)
   2. Customer reviews on product pages (stored in localStorage)
   3. Recommendations ("Most Popular" and "Related Services")
   4. Analytics (Google Analytics 4, loaded only after consent)
   5. Security hardening (HTTPS enforcement, form throttle + honeypot)
*/
(function () {
  "use strict";

  /* ======================= CONFIG ======================= */
  // GA4 Measurement ID G-SJKNCCQJBC is set in the Google tag in each page's <head>.

  var PRODUCTS = window.AUTOFLOW_PRODUCTS || [];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function store(key, val) {
    try { if (val === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(val)); } catch (e) { return null; }
  }

  /* ======================= 5. SECURITY ======================= */
  // Force HTTPS on real hosts (SSL certificate is provided by the host; this ensures it is used).
  if (location.protocol === "http:" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/\.localhost$/.test(location.hostname)) {
    location.replace("https:" + location.href.substring(location.protocol.length));
    return;
  }

  function hardenForms() {
    Array.prototype.forEach.call(document.querySelectorAll("form"), function (form) {
      if (form.id === "builder-form" || form.id === "checkout-form") return;
      // Honeypot: hidden field humans never fill; bots usually do.
      var hp = document.createElement("div");
      hp.setAttribute("aria-hidden", "true");
      hp.style.cssText = "position:absolute;left:-9999px;height:0;overflow:hidden";
      hp.innerHTML = '<label>Leave this field empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label>';
      form.appendChild(hp);
      // Throttle: max 5 submissions per minute per form (capture phase so it runs before page handlers).
      form.addEventListener("submit", function (e) {
        var key = "af_rate_" + (form.id || "form");
        var now = Date.now();
        var hits = (store(key) || []).filter(function (t) { return now - t < 60000; });
        var trap = form.querySelector('input[name="website_url"]');
        if ((trap && trap.value) || hits.length >= 5) {
          e.preventDefault(); e.stopImmediatePropagation();
          toastMsg(hits.length >= 5 ? "Too many attempts. Please wait a minute and try again." : "Submission blocked.");
          return;
        }
        hits.push(now); store(key, hits);
      }, true);
    });
  }

  function toastMsg(msg) {
    var region = document.querySelector(".toast-region");
    if (!region) return;
    var t = document.createElement("div");
    t.className = "toast"; t.textContent = msg; region.appendChild(t);
    setTimeout(function () { t.remove(); }, 4000);
  }

  /* ======================= 4. ANALYTICS (consent-gated) ======================= */
  // The Google tag itself is in each page's <head> with Consent Mode defaulting to "denied".
  // Accepting the banner upgrades analytics_storage to "granted"; ad storage stays denied.
  function grantAnalytics() {
    if (typeof window.gtag === "function") window.gtag("consent", "update", { analytics_storage: "granted" });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-add-to-cart]");
    if (a && typeof window.gtag === "function") window.gtag("event", "add_to_cart", { items: [{ item_id: a.getAttribute("data-add-to-cart") }] });
  });

  function initConsent() {
    var c = store("af_consent");
    if (c === "yes" || c === "no") return; // already decided; <head> snippet applied it
    var bar = document.createElement("div");
    bar.className = "consent-bar";
    bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Cookie consent");
    bar.innerHTML = "<p>We use anonymous analytics (Google Analytics) to understand how visitors use this site. <a href=\"privacy.html\">Privacy policy</a></p>" +
      '<div><button type="button" class="btn btn-secondary btn-sm" data-c="no">Decline</button> <button type="button" class="btn btn-primary btn-sm" data-c="yes">Accept</button></div>';
    document.body.classList.add("has-consent-bar");
    bar.addEventListener("click", function (e) {
      var v = e.target.getAttribute && e.target.getAttribute("data-c");
      if (!v) return;
      store("af_consent", v); bar.remove(); document.body.classList.remove("has-consent-bar"); if (v === "yes") grantAnalytics();
    });
    document.body.appendChild(bar);
  }

  /* ======================= 1. LIVE CHAT ======================= */
  var REPLIES = [
    [/invoice/, "Invoice Automation ($199) generates and emails invoices automatically. <a href=\"product.html?id=invoice\">View details</a>."],
    [/email/, "Email Automation ($99) sends routine emails for you. <a href=\"product.html?id=email\">View details</a>."],
    [/spreadsheet|excel|sheet/, "Spreadsheet Automation keeps your data organized without manual entry. <a href=\"product.html?id=spreadsheet\">View details</a>."],
    [/follow|review/, "Our Customer Follow-Up System sends timed thank-yous and review requests. <a href=\"product.html?id=followup\">View details</a>."],
    [/custom|quote/, "For bigger needs, try our <a href=\"automation-builder.html\">Automation Builder</a> or request a <a href=\"contact.html?interest=custom\">custom quote</a>."],
    [/pric|cost|how much|fee|\$/, "Our packages start at $99 (Email Automation) and go up to $499+ for Custom Workflows. See all on the <a href=\"services.html\">Services</a> page."],
    [/refund|payment|pay|checkout/, "Checkout runs in PayPal Sandbox test mode, so no real money is charged."],
    [/\b(hi|hello|hey)\b/, "Hi there! Ask me about pricing, services or how automation works."]
  ];

  function initChat() {
    var wrap = document.createElement("div");
    wrap.className = "chat";
    wrap.innerHTML =
      '<button type="button" class="chat-fab" aria-expanded="false" aria-controls="chat-panel" aria-label="Open chat"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span class="chat-badge" hidden>1</span></button>' +
      '<section class="chat-panel" id="chat-panel" role="dialog" aria-label="AutoFlow chat" hidden>' +
        '<header><strong>AutoFlow Assistant</strong><span class="chat-status">Online</span><button type="button" class="chat-close" aria-label="Close chat">&times;</button></header>' +
        '<div class="chat-log" aria-live="polite"></div>' +
        '<div class="chat-chips"><button type="button" data-q="pricing">Pricing</button><button type="button" data-q="services">All services</button><button type="button" data-q="invoice">Invoice automation</button><button type="button" data-q="custom">Custom quote</button><button type="button" data-q="human">Talk to a person</button></div>' +
        '<form class="chat-form"><input type="text" placeholder="Type a message..." aria-label="Message" maxlength="200" autocomplete="off"><button class="btn btn-primary btn-sm" type="submit">Send</button></form>' +
      '</section>';
    document.body.appendChild(wrap);

    var fab = wrap.querySelector(".chat-fab"), panel = wrap.querySelector(".chat-panel"),
        log = wrap.querySelector(".chat-log"), badge = wrap.querySelector(".chat-badge"),
        form = wrap.querySelector(".chat-form"), input = form.querySelector("input");
    var greeted = false;

    function say(who, html) {
      var d = document.createElement("div");
      d.className = "msg " + who; d.innerHTML = html; log.appendChild(d);
      log.scrollTop = log.scrollHeight;
      return d;
    }
    // Fixed answers for the quick-reply buttons, so they never depend on keyword matching.
    var PRESETS = {
      pricing: "Our one-time setup prices: Email Automation $99, Spreadsheet Automation $149, Invoice Automation $199, Customer Follow-Up $249, and Custom Workflows from $499. Compare them on the <a href=\"services.html\">Services</a> page.",
      services: "We offer five services: <a href=\"product.html?id=email\">Email</a>, <a href=\"product.html?id=spreadsheet\">Spreadsheet</a>, <a href=\"product.html?id=invoice\">Invoice</a>, <a href=\"product.html?id=followup\">Customer Follow-Up</a> and <a href=\"product.html?id=custom\">Custom Workflow</a>. Not sure which fits? Try the <a href=\"automation-builder.html\">Automation Builder</a>.",
      invoice: "Invoice Automation ($199) creates and emails invoices automatically when a sale or job is completed. <a href=\"product.html?id=invoice\">View details</a>.",
      custom: "For bigger or multi-step processes, map it in our <a href=\"automation-builder.html\">Automation Builder</a> or <a href=\"contact.html?interest=custom\">request a custom quote</a>. Custom Workflows start at $499.",
      human: "Happy to connect you with our team! Send us a message through the <a href=\"contact.html\">contact form</a> and we'll reply by email within one business day."
    };
    var FALLBACK = "Thanks for your message! I'm not sure about that one. Try the buttons below, or reach our team via the <a href=\"contact.html\">contact form</a> and we'll reply by email.";
    function answer(out) {
      var ty = say("bot typing", "...");
      setTimeout(function () { ty.remove(); say("bot", out); }, 650);
    }
    function reply(text) {
      var t = text.toLowerCase(), out = FALLBACK;
      for (var i = 0; i < REPLIES.length; i++) if (REPLIES[i][0].test(t)) { out = REPLIES[i][1]; break; }
      answer(out);
    }
    function open(v) {
      panel.hidden = !v; fab.setAttribute("aria-expanded", String(v)); badge.hidden = true;
      if (v) { input.focus(); if (!greeted) { greeted = true; say("bot", "👋 Welcome to AutoFlow! I can help with pricing, services and getting started. What can I do for you?"); } }
    }
    fab.addEventListener("click", function () { open(panel.hidden); });
    wrap.querySelector(".chat-close").addEventListener("click", function () { open(false); fab.focus(); });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { open(false); fab.focus(); } });
    form.addEventListener("submit", function (e) {
      e.preventDefault(); var v = input.value.trim(); if (!v) return;
      say("user", esc(v)); input.value = ""; reply(v);
    });
    wrap.querySelector(".chat-chips").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-q]");
      if (!b) return;
      say("user", esc(b.textContent)); answer(PRESETS[b.getAttribute("data-q")] || FALLBACK);
    });
    // Automated greeting: nudge badge after 4s on key pages, once per session.
    if (!sessionStorage.getItem("af_chat_nudged")) {
      setTimeout(function () { if (panel.hidden) { badge.hidden = false; } sessionStorage.setItem("af_chat_nudged", "1"); }, 4000);
    }
  }

  /* ======================= 2. REVIEWS ======================= */
  var SEED = {
    email:       [{ n: "Priya S.", r: 5, t: "Set up in two days. Order confirmations now go out on their own.", d: "2026-10-14" }, { n: "Marcus T.", r: 4, t: "Great value for the price, saved me hours every week.", d: "2026-10-30" }],
    spreadsheet: [{ n: "Elena R.", r: 5, t: "No more copy and paste. My weekly report builds itself.", d: "2026-10-09" }],
    invoice:     [{ n: "Daniel K.", r: 5, t: "Invoices go out the moment a job is marked complete. Huge time saver.", d: "2026-10-21" }, { n: "Sofia M.", r: 4, t: "Easy to set up, and the support was quick to respond.", d: "2026-11-02" }],
    followup:    [{ n: "Jordan L.", r: 5, t: "Our review requests now go out automatically and ratings went up.", d: "2026-10-18" }],
    custom:      [{ n: "Aisha B.", r: 5, t: "They mapped our whole process and connected all our tools.", d: "2026-11-05" }]
  };
  function stars(n) { var s = ""; for (var i = 1; i <= 5; i++) s += '<span class="' + (i <= n ? "on" : "off") + '" aria-hidden="true">★</span>'; return '<span class="stars" role="img" aria-label="' + n + ' out of 5 stars">' + s + "</span>"; }

  function initReviews() {
    var id = new URLSearchParams(location.search).get("id") || "invoice";
    var host = document.querySelector("[data-product-detail]");
    if (!host || !PRODUCTS.some(function (p) { return p.id === id; })) return;
    var section = document.createElement("section");
    section.className = "reviews container"; section.setAttribute("aria-labelledby", "reviews-title");
    document.querySelector("main").appendChild(section);

    function all() { return (store("af_reviews_" + id) || []).concat(SEED[id] || []); }
    function render() {
      var list = all(), avg = list.length ? (list.reduce(function (s, r) { return s + r.r; }, 0) / list.length) : 0;
      section.innerHTML =
        '<h2 id="reviews-title">Customer reviews</h2>' +
        '<p class="rating-summary">' + stars(Math.round(avg)) + " <strong>" + avg.toFixed(1) + "</strong> from " + list.length + " review" + (list.length === 1 ? "" : "s") + "</p>" +
        '<div class="review-grid"><ul class="review-list">' + list.map(function (r) {
          return "<li><div>" + stars(r.r) + " <strong>" + esc(r.n) + '</strong> <time datetime="' + esc(r.d) + '">' + esc(r.d) + "</time></div><p>" + esc(r.t) + "</p></li>";
        }).join("") + "</ul>" +
        '<form class="card review-form" novalidate><h3>Write a review</h3>' +
          '<div class="field"><label for="rv-name">Name</label><input id="rv-name" type="text" maxlength="40" required></div>' +
          '<fieldset class="rate"><legend>Rating</legend>' + [5, 4, 3, 2, 1].map(function (n) { return '<input type="radio" id="rv-' + n + '" name="rv" value="' + n + '"><label for="rv-' + n + '" title="' + n + ' stars">★<span class="sr-only"> ' + n + " stars</span></label>"; }).join("") + "</fieldset>" +
          '<div class="field"><label for="rv-text">Your review</label><textarea id="rv-text" maxlength="400" required></textarea></div>' +
          '<p class="hint" id="rv-err" role="alert" style="color:var(--danger)" hidden>Please add your name, a rating and a review.</p>' +
          '<button class="btn btn-primary" type="submit">Submit review</button></form></div>';
      section.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        var n = section.querySelector("#rv-name").value.trim(), t = section.querySelector("#rv-text").value.trim(),
            r = section.querySelector('input[name="rv"]:checked');
        if (!n || !t || !r) { section.querySelector("#rv-err").hidden = false; return; }
        var mine = store("af_reviews_" + id) || [];
        mine.unshift({ n: n, r: +r.value, t: t, d: new Date().toISOString().slice(0, 10) });
        store("af_reviews_" + id, mine); render(); toastMsg("Thanks! Your review was posted.");
      });
    }
    render();
  }

  /* ======================= 3. RECOMMENDATIONS ======================= */
  function card(p) {
    return '<a class="card rec-card" href="product.html?id=' + esc(p.id) + '"><strong>' + esc(p.name) + "</strong><span>" + esc(p.short) + '</span><em>' + (p.from ? "From " : "") + "$" + p.price + "</em></a>";
  }
  function initRecs() {
    if (!PRODUCTS.length) return;
    var main = document.querySelector("main"), path = location.pathname.split("/").pop() || "index.html";
    var sec = document.createElement("section");
    sec.className = "recs"; var html;
    if (path === "product.html") {
      var id = new URLSearchParams(location.search).get("id") || "invoice";
      var rel = PRODUCTS.filter(function (p) { return p.id !== id; }).slice(0, 3);
      html = "<h2>Customers also bought</h2><p class=\"lead\">Related services that pair well with this one.</p>" + '<div class="rec-grid">' + rel.map(card).join("") + "</div>";
    } else if (path === "index.html" || path === "" || path === "services.html") {
      var pop = ["invoice", "email", "followup"].map(function (i) { return PRODUCTS.filter(function (p) { return p.id === i; })[0]; }).filter(Boolean);
      html = "<h2>Most popular</h2><p class=\"lead\">What other small businesses choose first.</p>" + '<div class="rec-grid">' + pop.map(card).join("") + "</div>";
    } else return;
    sec.innerHTML = '<div class="container">' + html + "</div>";
    main.appendChild(sec);
  }

  document.addEventListener("DOMContentLoaded", function () {
    hardenForms();
    initChat();
    initReviews();
    initRecs();
    initConsent();
  });
})();
