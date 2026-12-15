/* =========================================================
   CROPORA — direct call / email
   Phones and tablets: a phone number opens the dialler and an email address opens the
   mail app, as usual (tel: / mailto: links).
   Laptops and desktops usually have no mail app set up, so an email link there would do
   nothing: instead it opens a new Gmail message in a new tab with our address already in "To".
   Loaded on every page. Also used by the enquiry form's "Send by Email" (window.croporaMail).
   ========================================================= */
(function () {
  "use strict";
  // a computer: mouse or trackpad as the main pointer (phones and tablets are touch-first)
  var isComputer = function () {
    return window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  };
  var gmailCompose = function (to, subject, body) {
    return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(to) +
      (subject ? "&su=" + encodeURIComponent(subject) : "") +
      (body ? "&body=" + encodeURIComponent(body) : "");
  };
  // Opens a new email to `to`. Returns "Gmail" or "your email app" (for the form's confirmation text).
  window.croporaMail = function (to, subject, body) {
    if (isComputer()) {
      window.open(gmailCompose(to, subject, body), "_blank", "noopener");
      return "Gmail";
    }
    location.href = "mailto:" + to +
      (subject || body ? "?" + [subject ? "subject=" + encodeURIComponent(subject) : "", body ? "body=" + encodeURIComponent(body) : ""].filter(Boolean).join("&") : "");
    return "your email app";
  };
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="mailto:"]');
    if (!a || !isComputer()) return;
    var href = a.getAttribute("href").slice(7), q = href.indexOf("?");
    var to = decodeURIComponent(q === -1 ? href : href.slice(0, q));
    var params = new URLSearchParams(q === -1 ? "" : href.slice(q + 1));
    e.preventDefault();
    window.open(gmailCompose(to, params.get("subject"), params.get("body")), "_blank", "noopener");
  });
})();
