/* =========================================================
   CROPORA — call / email backup
   Tapping a phone number or an email address opens the phone or mail app as usual.
   Some browsers can't (links opened inside WhatsApp / Instagram / Facebook apps, phones
   with no mail app set up, computers), so if the page is still in front a moment later,
   a small panel offers ways that always work: copy the number / email, WhatsApp, Gmail.
   Loaded on every page; reads the settings in config.js.
   ========================================================= */
(function () {
  "use strict";
  var CFG = window.CROPORA || {};
  var waNum = String(CFG.whatsapp || "").replace(/\D/g, "");
  var waLink = function (text) { return "https://wa.me/" + waNum + (text ? "?text=" + encodeURIComponent(text) : ""); };
  var style = document.createElement("style");
  style.textContent = "/* Call / email backup panel (shown only when the phone or mail app didn't open) */\n.contact-sheet { position: fixed; left: 50%; bottom: 18px; z-index: 120; width: min(420px, calc(100% - 24px)); padding: 18px 18px 16px; border-radius: 20px;\n  background: #fffdf7; border: 1px solid rgba(15, 77, 28, .14); box-shadow: 0 24px 60px -18px rgba(20, 40, 20, .45); text-align: center;\n  transform: translate(-50%, 140%); opacity: 0; visibility: hidden; transition: transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s, visibility 0s linear .45s; }\n.contact-sheet.open { transform: translate(-50%, 0); opacity: 1; visibility: visible; transition: transform .45s cubic-bezier(.2,.8,.2,1), opacity .3s, visibility 0s; }\n.contact-sheet .cs-msg { margin: 0 24px 2px; font-size: .86rem; color: #5b5b4e; }\n.contact-sheet .cs-val { margin: 0 0 12px; font-weight: 700; font-size: 1.15rem; color: #0F4D1C; word-break: break-all; }\n.contact-sheet .cs-acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }\n.contact-sheet .cs-btn { padding: .75em .6em; border-radius: 999px; border: 1.5px solid #1E5631; background: #fff; color: #1E5631; font-family: inherit; font-weight: 600; font-size: .85rem; cursor: pointer; }\n.contact-sheet .cs-btn.primary { background: #1E5631; color: #fff; }\n.contact-sheet .cs-btn:focus-visible, .contact-sheet .cs-x:focus-visible { outline: 3px solid #F2B33D; outline-offset: 2px; }\n.contact-sheet .cs-x { position: absolute; top: 8px; right: 10px; width: 30px; height: 30px; border: 0; border-radius: 50%; background: transparent; font-size: 1.3rem; line-height: 1; color: #6b6b5e; cursor: pointer; }\n.contact-sheet .cs-x:hover { background: #f1ead8; }\n@media (prefers-reduced-motion: reduce) { .contact-sheet, .contact-sheet.open { transition: none; } }";
  document.head.appendChild(style);
  var sheet = null, hideTimer = 0;
  function copyText(text, btn) {
    var done = function () { var old = btn.textContent; btn.textContent = "Copied \u2713"; setTimeout(function () { btn.textContent = old; }, 1800); };
    var fallback = function () {
      var t = document.createElement("textarea"); t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0;top:0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (e) {}
      document.body.removeChild(t);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
  }
  function closeSheet() { if (sheet) { sheet.classList.remove("open"); clearTimeout(hideTimer); } }
  function openSheet(kind, value) {
    if (!sheet) {
      sheet = document.createElement("div");
      sheet.className = "contact-sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-live", "polite");
      sheet.innerHTML = '<button type="button" class="cs-x" aria-label="Close">&times;</button><p class="cs-msg"></p><p class="cs-val"></p><div class="cs-acts"></div>';
      document.body.appendChild(sheet);
      sheet.querySelector(".cs-x").addEventListener("click", closeSheet);
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
    }
    sheet.setAttribute("aria-label", kind === "tel" ? "Call Cropora" : "Email Cropora");
    sheet.querySelector(".cs-msg").textContent = kind === "tel" ? "Your phone app didn't open? Call us on" : "Your mail app didn't open? Write to us at";
    sheet.querySelector(".cs-val").textContent = value;
    var acts = sheet.querySelector(".cs-acts"); acts.innerHTML = "";
    var addBtn = function (label, primary, fn) {
      var b = document.createElement("button"); b.type = "button"; b.className = "cs-btn" + (primary ? " primary" : ""); b.textContent = label;
      b.addEventListener("click", function () { fn(b); }); acts.appendChild(b);
    };
    if (kind === "tel") {
      addBtn("Copy number", true, function (b) { copyText(value, b); });
      if (waNum) addBtn("Chat on WhatsApp", false, function () { window.open(waLink("Hello Cropora, I'd like to place an order / make an enquiry about your spices."), "_blank", "noopener"); });
    } else {
      addBtn("Copy email", true, function (b) { copyText(value, b); });
      addBtn("Open in Gmail", false, function () { window.open("https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(value), "_blank", "noopener"); });
    }
    sheet.classList.add("open");
    clearTimeout(hideTimer); hideTimer = setTimeout(closeSheet, 15000);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="tel:"], a[href^="mailto:"]');
    if (!a || e.defaultPrevented) return;
    var href = a.getAttribute("href"), kind = href.indexOf("tel:") === 0 ? "tel" : "mail";
    var value = kind === "tel" ? (String(CFG.phone || "").trim() || href.slice(4)) : decodeURIComponent(href.slice(7).split("?")[0]);
    // the app opening hides the page (Android) or takes focus with its own "Call?" prompt (iPhone)
    var left = false, mark = function () { left = true; };
    document.addEventListener("visibilitychange", mark);
    window.addEventListener("blur", mark);
    window.addEventListener("pagehide", mark);
    setTimeout(function () {
      document.removeEventListener("visibilitychange", mark); window.removeEventListener("blur", mark); window.removeEventListener("pagehide", mark);
      if (!left && !document.hidden) openSheet(kind, value);
    }, 1300);
  });
})();
