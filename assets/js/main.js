/* Cropora — interactions, 3D motion and animations */
(function () {
  "use strict";
  var CFG = window.CROPORA || {};
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Product data ---------- */
  var PRODUCTS = [
    { id: "cumin", name: "Cumin Seeds", od: "ଜିରା", hi: "जीरा", roman: "Jeera", packRoman: "Whole Jeera", color: "#185925", ink: "#1B4D1B",
      tag: "Tempering hero", uses: ["Tadka for dal, dalma and curries", "Jeera rice, raita and chaas", "Dry-roast and grind for masalas"] },
    { id: "mustard", name: "Mustard Seeds", od: "ସୋରିଷ", hi: "सरसों", roman: "Sorisha", packRoman: "Sorisha", color: "#6b1a1a",
      tag: "Bold & pungent", uses: ["Pancha phutana and tempering", "Pickles and mustard pastes", "Fish curries and vegetable dishes"] },
    { id: "fennel", name: "Fennel Seeds", od: "ପାନମଧୁରୀ", hi: "सौंफ", roman: "Pana Madhuri", packRoman: "Pana Madhuri", color: "#4e9a2a",
      tag: "Sweet & cooling", uses: ["After-meal mouth freshener", "Pancha phutana and pickles", "Sweets, chai and baked goods"] },
    { id: "fenugreek", name: "Fenugreek Seeds", od: "ମେଥି", hi: "मेथी", roman: "Methi", color: "#c07f12",
      tag: "Earthy & warm", uses: ["Pancha phutana tempering", "Pickles and sambar", "Soaked or sprouted in home recipes"] },
    { id: "coriander", name: "Coriander Seeds", od: "ଧନିଆ", hi: "धनिया", roman: "Dhaniya", color: "#6f7f22",
      tag: "Citrusy aroma", uses: ["Roast and grind for curry powder", "Rasam, sambar and chutneys", "Pickles and spice blends"] },
    { id: "pepper", name: "Black Pepper", od: "ଗୋଲମରିଚ", hi: "काली मिर्च", roman: "Golamaricha", color: "#262626",
      tag: "King of spices", uses: ["Freshly cracked on eggs and soups", "Rasam, pepper chicken and garam masala", "Winter teas and kadha"] }
  ];
  // Absolute URL: a relative url() inside a CSS variable would resolve against the stylesheet folder.
  var seedUrl = function (p) { return new URL("assets/img/seed-" + p.id + ".jpg", document.baseURI).href; };

  /* ---------- Loader ---------- */
  function finishLoading() {
    var l = $(".loader");
    if (l) l.classList.add("done");
    document.body.classList.add("is-loaded");
  }
  // Don't wait for every photo: lift the curtain shortly after the page is parsed.
  window.addEventListener("load", function () { setTimeout(finishLoading, 200); });
  setTimeout(finishLoading, 1200);

  /* ---------- Header, progress bar, back-to-top ---------- */
  var header = $(".site-header"), bar = $(".scroll-progress"), toTop = $(".to-top"), ttBar = $(".tt-bar");
  var waFloat = $(".wa-float"), heroEl = $(".hero");
  // past 500px, and never while most of the hero is still on screen
  function waShowAt() { return Math.max(500, heroEl ? heroEl.offsetHeight * 0.8 : 0); }
  function onScroll() {
    var y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
    var p = max > 0 ? y / max : 0;
    if (header) header.classList.toggle("scrolled", y > 30);
    if (bar) bar.style.transform = "scaleX(" + p + ")";
    if (toTop) toTop.classList.toggle("show", y > 600);
    if (waFloat) waFloat.classList.toggle("show", y > waShowAt());
    if (ttBar) ttBar.style.strokeDashoffset = String(113 - 113 * p);
    drawJourney();
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  if (toTop) toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }); });

  /* ---------- Mobile menu ---------- */
  var toggle = $(".menu-toggle"), nav = $(".main-nav");
  if (toggle && nav) {
    var menuLinks = $$("a", nav);
    var setMenu = function (open, returnFocus) {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.body.style.overflow = open ? "hidden" : "";
      if (open && menuLinks[0]) setTimeout(function () { menuLinks[0].focus(); }, 60);
      if (!open && returnFocus) toggle.focus();
    };
    toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("open"), true); });
    menuLinks.forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (!nav.classList.contains("open")) return;
      if (e.key === "Escape") { e.preventDefault(); setMenu(false, true); return; }
      if (e.key !== "Tab") return;
      // keep keyboard focus inside the open menu: the close button plus the menu links
      var items = [toggle].concat(menuLinks), i = items.indexOf(document.activeElement);
      if (i === -1) { e.preventDefault(); items[0].focus(); }
      else if (e.shiftKey && i === 0) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
    });
    // resized back to the desktop layout while open: don't leave the page scroll-locked
    window.addEventListener("resize", function () { if (innerWidth > 1000 && nav.classList.contains("open")) setMenu(false); });
  }

  /* ---------- "More" drop-down in the header (computers) ---------- */
  var more = $(".nav-more"), moreBtn = $(".nav-more-btn");
  if (more && moreBtn) {
    var hoverable = window.matchMedia("(hover: hover) and (min-width: 1001px)"), shutTimer;
    var setMore = function (open) {
      clearTimeout(shutTimer);
      more.classList.toggle("open", open);
      moreBtn.setAttribute("aria-expanded", String(open));
    };
    moreBtn.addEventListener("click", function (e) {
      // with a mouse the menu is already open from hovering, so a click keeps it open;
      // touch screens and the keyboard (Enter / Space) toggle it
      if (hoverable.matches && e.detail > 0) { setMore(true); return; }
      setMore(!more.classList.contains("open"));
    });
    more.addEventListener("mouseenter", function () { if (hoverable.matches) setMore(true); });
    more.addEventListener("mouseleave", function () { if (hoverable.matches) shutTimer = setTimeout(function () { setMore(false); }, 220); });
    more.addEventListener("keydown", function (e) {
      var items = $$(".nav-more-list a", more), i = items.indexOf(document.activeElement);
      if (e.key === "Escape" && more.classList.contains("open")) { e.preventDefault(); setMore(false); moreBtn.focus(); }
      else if (e.key === "ArrowDown") { e.preventDefault(); setMore(true); (items[i + 1] || items[0]).focus(); }
      else if (e.key === "ArrowUp" && i > -1) { e.preventDefault(); (items[i - 1] || moreBtn).focus(); }
    });
    // close when focus or a click goes anywhere outside it, or after choosing a link
    more.addEventListener("focusout", function (e) { if (!more.contains(e.relatedTarget)) setMore(false); });
    document.addEventListener("click", function (e) { if (!more.contains(e.target)) setMore(false); });
    $$(".nav-more-list a", more).forEach(function (a) { a.addEventListener("click", function () { setMore(false); }); });
  }

  /* ---------- Active nav link ---------- */
  var navLinks = $$('.main-nav a[href^="#"]');
  if (navLinks.length && "IntersectionObserver" in window) {
    var secObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) { a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id); });
        if (moreBtn) moreBtn.classList.toggle("has-current", !!$(".nav-more-list a.active, .nav-more-list a[aria-current]"));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) { var s = $(a.getAttribute("href")); if (s) secObs.observe(s); });
  }

  /* ---------- Section links: land exactly under the header ---------- */
  // The header shrinks once the page scrolls, and photos / blog cards further up can still be
  // loading while the page glides to a section. So every jump aims below the slim header, then
  // checks again when the scroll stops and corrects itself if the page moved underneath it.
  var siteHeader = $(".site-header");
  var slimHeaderH = function () {
    if (!siteHeader) return 0;
    var had = siteHeader.classList.contains("scrolled"), logo = $(".brand img", siteHeader);
    siteHeader.style.transition = "none"; if (logo) logo.style.transition = "none";
    siteHeader.classList.add("scrolled");
    var hh = siteHeader.offsetHeight;
    if (!had) siteHeader.classList.remove("scrolled");
    void siteHeader.offsetHeight;
    siteHeader.style.transition = ""; if (logo) logo.style.transition = "";
    return hh;
  };
  var headerGap = slimHeaderH();
  var syncHeaderGap = function () { headerGap = slimHeaderH(); document.documentElement.style.scrollPaddingTop = headerGap + "px"; };
  syncHeaderGap();
  window.addEventListener("resize", syncHeaderGap);

  var settleTimer = null;
  var stopSettle = function () { if (settleTimer) { clearInterval(settleTimer); settleTimer = null; } };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) {
    window.addEventListener(ev, function (e) { if (ev !== "mousedown" || !e.target.closest("a")) stopSettle(); }, { passive: true });
  });
  var targetY = function (el) {
    var maxY = document.documentElement.scrollHeight - innerHeight;
    var y = el.id === "home" ? 0 : el.getBoundingClientRect().top + window.scrollY - headerGap;
    return Math.max(0, Math.min(Math.round(y), maxY));
  };
  var goToSection = function (el, smooth) {
    stopSettle();
    // a link to something inside a section (e.g. the enquiry form): show the whole section when it fits the screen
    var sec = el.closest("section");
    if (sec && sec !== el && sec.offsetHeight <= innerHeight - headerGap + 2) el = sec;
    var behavior = smooth && !reduceMotion ? "smooth" : "auto";
    window.scrollTo({ top: targetY(el), behavior: behavior });
    var started = Date.now(), lastY = -1, still = 0, fixes = 0;
    settleTimer = setInterval(function () {
      var y = window.scrollY;
      still = Math.abs(y - lastY) < 1 ? still + 1 : 0;
      lastY = y;
      if (still >= 2) {
        var want = targetY(el);
        if (Math.abs(want - y) > 2 && fixes < 8) { fixes++; still = 0; window.scrollTo({ top: want, behavior: "auto" }); }
        else if (Date.now() - started > 2500) stopSettle();
      }
      if (Date.now() - started > 6000) stopSettle();
    }, 120);
  };
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest("a[href*='#']");
    if (!a || a.target === "_blank") return;
    var url = new URL(a.href, location.href);
    if (url.pathname !== location.pathname || url.search !== location.search || !url.hash || url.hash === "#") return;
    var el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    if (history.pushState && location.hash !== url.hash) history.pushState(null, "", url.hash);
    goToSection(el, true);
  });
  // arriving from another page (e.g. blog.html -> index.html#contact): line up again once the page has loaded
  var hashTarget = function () { var id = location.hash.slice(1); return id ? document.getElementById(decodeURIComponent(id)) : null; };
  if (hashTarget()) {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    var lineUp = function () { var el = hashTarget(); if (el) goToSection(el, false); };
    requestAnimationFrame(lineUp);
    window.addEventListener("load", lineUp);
  }
  window.addEventListener("popstate", function () { var el = hashTarget(); if (el) goToSection(el, false); });

  /* ---------- Pack: the real Cropora pouch ---------- */
  // Each pack face is an image made from the real printed pack photo:
  // assets/img/packs/<id>-<weight>.jpg (470 x 684, the 140 x 200 mm flat pack from the refined design).
  // PACK_V changes whenever the pack images are rebuilt, so browsers never show an old cached pack.
  var PACK_V = "5";
  function packSrc(p, weight) { return "assets/img/packs/" + p.id + "-" + weight + ".jpg?v=" + PACK_V; }
  function pouchHTML(p, weight) {
    weight = weight || "100g";
    var img = '<img src="' + packSrc(p, weight) + '" alt="Cropora ' + p.name + ' ' + weight + ' pack" draggable="false">';
    // both faces show the final pack design, so the spinning ring always shows the cup-shaped band
    return '<div class="pouch" style="--c:' + p.color + '">' +
      '<div class="pouch-face pouch-front pouch-photo">' + img + '</div>' +
      '<div class="pouch-face pouch-back pouch-photo">' + img + '</div>' +
    '</div>';
  }
  // Every .ring-stage on the page gets its own spinning, draggable ring of packs.
  $$(".ring-stage").forEach(function (stage) { buildRing(stage, stage.getAttribute("data-weight") || "100g"); });
  function buildRing(stage, weight) {
    var ring = $(".ring", stage), scene = $(".ring-scene", stage);
    var n = PRODUCTS.length, step = 360 / n;
    var big = stage.classList.contains("hero-ring");   // hero packs are 22% larger, so the ring is wider
    // Ring size: the same tight spacing on every screen (radius = 0.95 x pack width: neighbours
    // nearly touch, no big gaps, no pile-ups), then the whole ring shrinks if needed to stay on screen.
    // Measured: at this spacing the ring reaches about scale x 0.95 x pack width either side of its centre.
    var R = 0, Rnow = 0, S = 1;
    function fitRing() {
      var ps = parseFloat(getComputedStyle(stage).getPropertyValue("--ps")) || 1;  // 0.86 while the 50 g packs show
      var base = innerWidth < 640 ? 0.82 : 1, pw = scene.offsetWidth || (big ? 232 : 190);
      var rc = stage.getBoundingClientRect(), cx = rc.width > 50 ? rc.left + rc.width / 2 : innerWidth / 2;
      var avail = Math.min(cx, innerWidth - cx) - 10;
      var r100 = 0.95 * pw;
      S = Math.max(0.5, Math.min(base, avail / (0.97 * pw)));
      R = Math.round(r100 * ps);   // smaller packs sit closer together, so the spacing looks the same
    }
    ring.innerHTML = PRODUCTS.map(function (p, i) {
      return '<div class="pouch-slot" data-i="' + i + '">' + pouchHTML(p, weight) + "</div>";
    }).join("");
    var slots = $$(".pouch-slot", ring);
    function placeSlots() {
      fitRing();
      if (!Rnow) setRadius(R);
    }
    function setRadius(r) {
      Rnow = r;
      slots.forEach(function (s, i) { s.style.transform = "rotateY(" + (i * step) + "deg) translateZ(" + r.toFixed(1) + "px)"; });
    }
    stage.addEventListener("ringresize", placeSlots);   // sent when the 100 g / 50 g switch changes the pack size
    placeSlots();
    window.addEventListener("resize", placeSlots);

    // Auto-spin speed in degrees per 60 Hz frame (0.1 = one full turn in about a minute).
    // The loop below scales by real elapsed time, so 90/120 Hz phones don't spin faster.
    var SPIN_SPEED = 0.1;
    var angle = 0, vel = reduceMotion ? 0 : SPIN_SPEED, auto = reduceMotion ? 0 : SPIN_SPEED, dragging = false, lastX = 0, tiltX = -8, targetTiltX = -8;
    var AUTO = auto, target = null, resumeAt = 0;
    // Arrow buttons beside the ring: turn exactly one pack, then pause the auto-spin for a few seconds
    function go(dir) {
      var base = target !== null ? target : angle;
      target = dir > 0 ? step * Math.floor((base - step * 0.2) / step) : step * Math.ceil((base + step * 0.2) / step);
      vel = 0; auto = 0; resumeAt = Date.now() + 5000;
    }
    var host = stage.parentElement;
    $$(".ring-arrow", host).forEach(function (b) { b.addEventListener("click", function () { go(+b.getAttribute("data-dir")); }); });
    stage.addEventListener("pointerdown", function (e) { dragging = true; target = null; lastX = e.clientX; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener("pointermove", function (e) {
      if (dragging) { var dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.35; angle += dx * 0.35; }
      var rect = stage.getBoundingClientRect();
      targetTiltX = -8 + ((e.clientY - rect.top) / rect.height - 0.5) * -16;
    });
    var endDrag = function () { dragging = false; };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    stage.addEventListener("pointerleave", function () { targetTiltX = -8; });

    var lastT = 0;
    (function spin(t) {
      // f = elapsed time in 60 Hz frames (1 on a normal screen, 0.5 at 120 Hz), capped after tab switches
      var f = lastT && t ? Math.min(3, (t - lastT) / 16.667) : 1; lastT = t || 0;
      if (target !== null) {
        var d = target - angle; angle += d * (reduceMotion ? 1 : 1 - Math.pow(0.88, f));
        if (Math.abs(d) < 0.05) { angle = target; target = null; }
      } else if (!dragging) {
        if (resumeAt && Date.now() > resumeAt) { auto = AUTO; resumeAt = 0; }
        vel += (auto - vel) * (1 - Math.pow(0.97, f)); angle += vel * f;
      }
      tiltX += (targetTiltX - tiltX) * (1 - Math.pow(0.92, f));
      if (Math.abs(R - Rnow) > 0.2) setRadius(reduceMotion ? R : Rnow + (R - Rnow) * (1 - Math.pow(0.93, f)));
      ring.style.transform = "translateZ(-" + Rnow.toFixed(1) + "px) rotateY(" + angle + "deg)";
      scene.style.transform = "rotateX(" + tiltX + "deg) scale(" + S.toFixed(3) + ")";
      requestAnimationFrame(spin);
    })();
  }

  /* ---------- Banner ring: switch between 100 g and 50 g packs ---------- */
  var heroRing = $("#heroRing"), sizeBtns = $$(".size-switch button");
  if (heroRing && sizeBtns.length) {
    var SIZE_SCALE = { "100g": 1, "50g": 0.86 }, SIZES = ["100g", "50g"], sizeIdx = 0, autoSize = true;
    var ringEl = $(".ring", heroRing);
    var setSize = function (w) {
      sizeIdx = SIZES.indexOf(w);
      sizeBtns.forEach(function (b) { var on = b.getAttribute("data-w") === w; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
      heroRing.style.setProperty("--ps", SIZE_SCALE[w]);
      heroRing.dispatchEvent(new Event("ringresize"));
      $$(".pouch-photo img", heroRing).forEach(function (im) { im.src = im.getAttribute("src").replace(/-(100g|50g)\.jpg(\?.*)?$/, "-" + w + ".jpg?v=" + PACK_V); });
      if (!reduceMotion) { ringEl.classList.remove("swap"); void ringEl.offsetWidth; ringEl.classList.add("swap"); }
    };
    sizeBtns.forEach(function (b) { b.addEventListener("click", function () { autoSize = false; setSize(b.getAttribute("data-w")); }); });
    var showcase = heroRing.closest(".hero-visual") || heroRing, holding = false;
    showcase.addEventListener("pointerenter", function () { holding = true; });
    showcase.addEventListener("pointerleave", function () { holding = false; });
    showcase.addEventListener("focusin", function () { holding = true; });
    showcase.addEventListener("focusout", function (e) { if (!showcase.contains(e.relatedTarget)) holding = false; });
    if (!reduceMotion) setInterval(function () { if (autoSize && !holding && !document.hidden) setSize(SIZES[(sizeIdx + 1) % SIZES.length]); }, 4000);
  }

  /* ---------- Hero leaves drift with the pointer (depth parallax) ---------- */
  var heroLeaves = $$(".hero .float-leaf");
  if (heroLeaves.length && canHover && !reduceMotion) {
    var hx = 0, hy = 0, tx = 0, ty = 0;
    $(".hero").addEventListener("pointermove", function (e) { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; });
    (function par() {
      hx += (tx - hx) * 0.06; hy += (ty - hy) * 0.06;
      heroLeaves.forEach(function (l, i) { l.style.translate = (hx * (30 + i * 25)) + "px " + (hy * (20 + i * 15)) + "px"; });
      requestAnimationFrame(par);
    })();
  }

  /* ---------- Product range cards (flip for details) ---------- */
  var leafSVG = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 56C8 24 30 6 58 6c0 30-20 50-50 50z"/><path d="M8 56L46 18" class="vein"/></svg>';
  var grid = $("#productGrid");
  if (grid) {
    grid.innerHTML = PRODUCTS.map(function (p, i) {
      return '<article class="flip reveal-3d" style="--c:' + p.color + ';--seed:url(\'' + seedUrl(p) + '\');transition-delay:' + (i % 6) * 0.08 + 's">' +
        '<div class="flip-inner">' +
          '<div class="flip-face flip-front">' +
            '<div class="pc-stage">' +
              '<span class="pc-pile pile-l"></span><span class="pc-pile pile-r"></span>' +
              '<span class="pc-leaf leaf-l">' + leafSVG + '</span><span class="pc-leaf leaf-r">' + leafSVG + '</span>' +
              '<div class="pc-pouch"><div class="mini-scale">' + pouchHTML(p, "100g") + '</div></div>' +
            '</div>' +
            '<div class="pc-body">' +
              '<h3>' + p.name + '</h3>' +
              '<span class="pc-roman"><span class="od">' + p.od + '</span> · <span class="hi">' + p.hi + '</span></span>' +
              '<div class="pc-sizes"><span>50 g</span><span>100 g</span><span data-i18n="pc.bulk">Bulk</span></div>' +
              '<button type="button" class="pc-cue" aria-expanded="false" aria-controls="fb-' + p.id + '" aria-label="' + p.name + ': view kitchen uses"><span data-i18n="pc.view">View uses</span> <span class="arrow" aria-hidden="true">→</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="flip-face flip-back" id="fb-' + p.id + '" inert>' +
            '<button type="button" class="fb-close" aria-label="Back to the ' + p.name + ' card" data-i18n="pc.back">← Back</button>' +
            '<h3>' + p.name + '</h3>' +
            '<p class="fb-sub"><span class="od">' + p.od + '</span> · <span class="hi">' + p.hi + '</span></p>' +
            '<h4 data-i18n="pc.uses">Kitchen uses</h4><ul>' + p.uses.map(function (u, k) { return '<li data-i18n="p.' + p.id + '.u.' + k + '">' + u + "</li>"; }).join("") + '</ul>' +
            '<h4 data-i18n="pc.packs">Packs</h4><ul><li data-i18n="pc.packs1">50 g · 100 g</li><li data-i18n="pc.packs2">Custom size for bulk orders</li></ul>' +
            '<a href="#contact" class="btn" data-enquire="' + p.name + '" data-i18n="pc.enquire">Enquire →</a>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join("");

    $$(".flip", grid).forEach(function (card) {
      var front = $(".flip-front", card), back = $(".flip-back", card), cue = $(".pc-cue", card), close = $(".fb-close", card);
      // the face that is turned away is made inert, so keyboard and screen-reader users only meet the visible side
      var setFlip = function (on, moveFocus) {
        card.classList.toggle("flipped", on);
        cue.setAttribute("aria-expanded", String(on));
        if (on) { front.setAttribute("inert", ""); back.removeAttribute("inert"); }
        else { back.setAttribute("inert", ""); front.removeAttribute("inert"); }
        if (moveFocus) (on ? close : cue).focus({ preventScroll: true });
      };
      cue.addEventListener("click", function (e) { e.stopPropagation(); setFlip(true, true); });
      close.addEventListener("click", function (e) { e.stopPropagation(); setFlip(false, true); });
      // mouse / touch convenience: a click anywhere else on the card turns it too
      card.addEventListener("click", function (e) { if (!e.target.closest("a, button")) setFlip(!card.classList.contains("flipped"), false); });
    });
    $$("[data-enquire]", grid).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var box = $('#enquiryForm input[value="' + btn.getAttribute("data-enquire") + '"]');
        if (box) box.checked = true;
      });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$(".reveal, .reveal-3d");
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- 3D tilt ---------- */
  if (canHover && !reduceMotion) {
    $$("[data-tilt]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.classList.add("tilting");
        el.style.transform = "perspective(900px) rotateX(" + ((0.5 - py) * 12) + "deg) rotateY(" + ((px - 0.5) * 14) + "deg) translateZ(10px)";
        el.style.setProperty("--mx", px * 100 + "%");
        el.style.setProperty("--my", py * 100 + "%");
      });
      el.addEventListener("pointerleave", function () { el.classList.remove("tilting"); el.style.transform = ""; });
    });

    /* Our Story seal: on hover, tilt toward the cursor (up to ±14deg) */
    $$(".stamp-3d").forEach(function (wrap) {
      var seal = $(".story-stamp", wrap);
      wrap.addEventListener("pointermove", function (e) {
        var r = wrap.getBoundingClientRect();
        var px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        wrap.classList.add("is-tilting");
        seal.style.setProperty("--rx", ((0.5 - py) * 28).toFixed(2) + "deg");
        seal.style.setProperty("--ry", ((px - 0.5) * 28).toFixed(2) + "deg");
      });
      wrap.addEventListener("pointerleave", function () {
        wrap.classList.remove("is-tilting");
        seal.style.removeProperty("--rx"); seal.style.removeProperty("--ry");
      });
    });

    /* Pack-size showcase: tilt up to ±6deg (X) / ±8deg (Y) toward the cursor; eases back on leave */
    $$("[data-showcase]").forEach(function (wrap) {
      var card = $(".showcase-card", wrap);
      if (!card) return;
      wrap.addEventListener("pointermove", function (e) {
        var r = wrap.getBoundingClientRect();   // the untransformed container, so the maths isn't skewed by the tilt
        var px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        var py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        wrap.classList.add("is-tilting");
        card.style.setProperty("--rx", ((0.5 - py) * 12).toFixed(2) + "deg");
        card.style.setProperty("--ry", ((px - 0.5) * 16).toFixed(2) + "deg");
        card.style.setProperty("--sx", ((0.5 - px) * 36).toFixed(1) + "px");   // shadow falls away from the raised side
        card.style.setProperty("--sy", ((0.5 - py) * 20).toFixed(1) + "px");
        card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      });
      wrap.addEventListener("pointerleave", function () {
        wrap.classList.remove("is-tilting");
        ["--rx", "--ry", "--sx", "--sy"].forEach(function (k) { card.style.removeProperty(k); });
      });
    });

    $$(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + (e.clientX - r.left - r.width / 2) * 0.18 + "px," + (e.clientY - r.top - r.height / 2) * 0.3 + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- Counters ---------- */
  var counters = $$("[data-count]");
  if (counters.length && "IntersectionObserver" in window) {
    var co = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target, end = +el.getAttribute("data-count"), suf = el.getAttribute("data-suffix") || "", t0 = null;
        co.unobserve(el);
        if (reduceMotion || end === 0) { el.textContent = end + suf; return; }
        (function tick(t) {
          if (!t0) t0 = t;
          var k = Math.min(1, (t - t0) / 1600), v = Math.round(end * (1 - Math.pow(1 - k, 3)));
          el.textContent = v + suf;
          if (k < 1) requestAnimationFrame(tick);
        })(performance.now());
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { co.observe(c); });
  }

  /* ---------- Journey line: passes through the centre of every step circle, draws with scroll ---------- */
  var jPath = $(".journey-line path"), jSvg = $(".journey-line"), jLen = 0;
  function layoutJourney() {
    if (!jPath || !jSvg) return;
    var track = $(".journey-track"), orbs = $$(".journey-steps .step-orb");
    if (!track || orbs.length < 2 || getComputedStyle(jSvg).display === "none") { jLen = 0; return; }
    var W = track.clientWidth, H = track.clientHeight;
    jSvg.setAttribute("viewBox", "0 0 " + W + " " + H);
    // Circle centres relative to the track. Summing offsetLeft/Top up to the track ignores the
    // bobbing and reveal animations, so the line stays put while the circles move.
    var within = function (el) {
      var x = 0, y = 0;
      while (el && el !== track) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
      return { x: x, y: y };
    };
    var pts = orbs.map(function (o) {
      var p = within(o);
      return { x: p.x + o.offsetWidth / 2, y: p.y + o.offsetHeight / 2 };
    });
    var r = orbs[0].offsetWidth / 2, amp = Math.min(46, r * 0.75);
    // short tails in and out, then a gentle S-curve between each pair of circles
    var d = "M" + (pts[0].x - r * 1.6).toFixed(1) + " " + (pts[0].y + amp * 0.6).toFixed(1) +
            " Q" + (pts[0].x - r * 0.7).toFixed(1) + " " + pts[0].y.toFixed(1) + " " + pts[0].x.toFixed(1) + " " + pts[0].y.toFixed(1);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], dx = (b.x - a.x) / 2, s = i % 2 ? 1 : -1;
      d += " C" + (a.x + dx).toFixed(1) + " " + (a.y + amp * s).toFixed(1) + " " + (b.x - dx).toFixed(1) + " " + (b.y + amp * s).toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1);
    }
    var last = pts[pts.length - 1];
    d += " Q" + (last.x + r * 0.7).toFixed(1) + " " + last.y.toFixed(1) + " " + (last.x + r * 1.6).toFixed(1) + " " + (last.y + amp * 0.6).toFixed(1);
    jPath.setAttribute("d", d);
    jLen = jPath.getTotalLength();
    jPath.style.strokeDasharray = jLen;
    drawJourney();
  }
  layoutJourney();
  window.addEventListener("resize", layoutJourney);
  window.addEventListener("load", layoutJourney);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutJourney);
  function drawJourney() {
    if (!jLen) return;
    var r = jPath.closest(".journey").getBoundingClientRect();
    var p = Math.min(1, Math.max(0, (innerHeight - r.top) / (r.height + innerHeight * 0.2)));
    jPath.style.strokeDashoffset = String(jLen * (1 - Math.min(1, p * 1.4)));
  }

  /* ---------- Range tabs ---------- */
  var rTabs = $$(".range-tabs button");
  rTabs.forEach(function (b) {
    b.addEventListener("click", function () {
      rTabs.forEach(function (x) { x.classList.toggle("active", x === b); x.setAttribute("aria-selected", String(x === b)); });
      $$(".range-pane").forEach(function (p) { p.classList.toggle("active", p.id === b.getAttribute("data-range")); });
    });
  });

  /* ---------- Floating seeds canvas (depth parallax): Spice Journal page header ---------- */
  var cvs = $(".seed-canvas");
  if (cvs && cvs.getContext && !reduceMotion) {
    var ctx = cvs.getContext("2d"), seeds = [], W = 0, H = 0, dpr = Math.min(2, window.devicePixelRatio || 1), mx = 0, my = 0;
    var palette = ["#8a4a1f", "#5fb52a", "#f4a321", "#a0703a", "#1f7a2e", "#c07f12", "#3b2a1a"];
    function size() {
      W = cvs.clientWidth; H = cvs.clientHeight;
      cvs.width = W * dpr; cvs.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = Math.round(Math.min(60, W / 22));
      seeds = [];
      for (var i = 0; i < count; i++) {
        seeds.push({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 0.9, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.02,
          vy: 0.15 + Math.random() * 0.35, round: Math.random() < 0.4, c: palette[(Math.random() * palette.length) | 0], spin: Math.random() * Math.PI });
      }
    }
    size();
    window.addEventListener("resize", size);
    window.addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    var visible = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(cvs);
    (function draw() {
      requestAnimationFrame(draw);
      if (!visible) return;
      ctx.clearRect(0, 0, W, H);
      seeds.forEach(function (s) {
        s.y += s.vy * s.z; s.rot += s.vr; s.spin += 0.03 * s.z;
        if (s.y > H + 20) { s.y = -20; s.x = Math.random() * W; }
        var x = s.x + mx * 40 * s.z, y = s.y + my * 30 * s.z, sz = 3 + s.z * 5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(s.rot);
        ctx.globalAlpha = 0.25 + s.z * 0.45;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        // a seed flipping in 3D: squash its width with the spin
        var squash = Math.abs(Math.cos(s.spin)) * 0.7 + 0.3;
        if (s.round) ctx.ellipse(0, 0, sz * 0.7 * squash, sz * 0.7, 0, 0, Math.PI * 2);
        else ctx.ellipse(0, 0, sz * 0.38 * squash, sz * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha *= 0.5; ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.ellipse(-sz * 0.12, -sz * 0.25, sz * 0.1 * squash, sz * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });
    })();
  }

  /* ---------- WhatsApp, emails, footer ---------- */
  var waNum = String(CFG.whatsapp || "").replace(/\D/g, "");
  var waLink = function (text) { return "https://wa.me/" + waNum + (text ? "?text=" + encodeURIComponent(text) : ""); };
  // The WhatsApp number is not written into any link address (so it doesn't show on hover or
  // "copy link"); the chat opens only when someone clicks. It is still readable in config.js:
  // a static site can't keep it secret. The same number is shown on purpose as CFG.phone.
  $$("[data-wa]").forEach(function (a) {
    if (!waNum) {
      if (a.classList.contains("wa-float")) a.style.display = "none";
      else if (a.getAttribute("href") === "#") a.href = "#contact";
      return;
    }
    if (a.getAttribute("href") === "#") a.href = "#contact";
    a.addEventListener("click", function (e) {
      e.preventDefault();
      // a link can carry its own opening message (the Bapu Store page does), and data-wa="bapu"
      // goes to the Bapu Store WhatsApp when one is set in config.js
      var text = a.getAttribute("data-wa-text") || "Hello Cropora, I'd like to place an order / make an enquiry about your spices.";
      var to = a.getAttribute("data-wa") === "bapu" ? String(CFG.bapuWhatsapp || "").replace(/\D/g, "") : "";
      window.open(to ? "https://wa.me/" + to + "?text=" + encodeURIComponent(text) : waLink(text), "_blank", "noopener");
    });
  });
  $$("[data-wa-label]").forEach(function (el) { el.textContent = "Chat with us"; if (!el.hasAttribute("data-i18n")) el.setAttribute("data-i18n", "ct.chat"); });
  $$("[data-mail]").forEach(function (a) {
    var addr = a.getAttribute("data-mail") === "sales" ? CFG.salesEmail : CFG.supportEmail;
    if (!addr) return;
    a.href = "mailto:" + addr;
    var b = $("b, .ft", a);
    if (b) b.textContent = addr;
    else if (!a.children.length) a.textContent = addr;
  });
  var phone = String(CFG.phone || "").trim();
  $$("[data-phone]").forEach(function (a) {
    if (!phone) { var li = a.closest("li"); (li || a).style.display = "none"; return; }
    a.href = "tel:" + phone.replace(/[^\d+]/g, "");
    var lab = $("[data-phone-label]", a); if (lab) lab.textContent = phone;
  });
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  // FSSAI line: shown only when the licence number is set in config.js, never as a bare claim
  var fssai = String(CFG.fssai || "").trim();
  $$("[data-fssai]").forEach(function (li) {
    if (!fssai) { li.hidden = true; return; }
    li.innerHTML = (window.CroporaIcons ? CroporaIcons.svg("check") : "") + "<span></span>";
    li.querySelector("span").textContent = "FSSAI Lic. No. " + fssai;
    li.hidden = false;
  });
  $$("[data-address]").forEach(function (el) {
    if (!CFG.address) { el.textContent = ""; return; }
    el.innerHTML = window.CroporaIcons ? CroporaIcons.box("map-pin") : "";
    var t = document.createElement("span"); t.className = "ft"; t.textContent = CFG.address; el.appendChild(t);
  });
  $$("[data-socials]").forEach(function (box) {
    var links = [["Instagram", CFG.instagram], ["Facebook", CFG.facebook], ["YouTube", CFG.youtube]].filter(function (l) { return l[1]; });
    if (!links.length) { box.style.display = "none"; return; }
    links.forEach(function (l) { var a = document.createElement("a"); a.href = l[1]; a.target = "_blank"; a.rel = "noopener"; a.textContent = l[0]; box.appendChild(a); });
  });

  /* ---------- Enquiry form ---------- */
  var form = $("#enquiryForm");
  // text in the chosen language (i18n.js); English when no translation is set
  var tr = function (k, en) { var v = window.CroporaI18n && window.CroporaI18n.t(k); return v != null ? v : en; };
  if (form) {
    var note = $(".form-note", form), success = $(".form-success", form), via = "wa";
    $$("input[required]", form).forEach(function (inp) {
      inp.addEventListener("input", function () { if (inp.value.trim()) { inp.classList.remove("invalid"); inp.setAttribute("aria-invalid", "false"); } });
    });
    $$("[data-send]", form).forEach(function (b) { b.addEventListener("click", function () { via = b.getAttribute("data-send"); }); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements, name = f.name.value.trim();
      var missing = ["name", "business", "city"].filter(function (k) {
        var bad = !f[k].value.trim();
        f[k].classList.toggle("invalid", bad); f[k].setAttribute("aria-invalid", String(bad));
        return bad;
      });
      success.hidden = true;
      if (missing.length) { note.textContent = tr("f.err", "Please fill in the required fields marked *."); f[missing[0]].focus(); return; }
      note.textContent = "";
      var products = $$('input[name="products"]:checked', form).map(function (c) { return c.value; });
      var lines = [
        "Wholesale enquiry — Cropora",
        "Name: " + name,
        "Business: " + f.business.value.trim(),
        "Type: " + f.type.value,
        "City: " + f.city.value.trim(),
        "Spices: " + (products.length ? products.join(", ") : "Full range"),
        "Pack size: " + f.size.value,
        f.qty.value.trim() ? "Quantity: " + f.qty.value.trim() : "",
        f.message.value.trim() ? "Message: " + f.message.value.trim() : ""
      ].filter(Boolean);
      var text = lines.join("\n");
      var app;
      if (via === "wa" && waNum) {
        window.open(waLink(text), "_blank", "noopener");
        app = "WhatsApp";
      } else {
        var mailTo = CFG.salesEmail || "sales@cropora.in", subject = "Wholesale enquiry from " + name;
        // contact-help.js: a new Gmail message on computers, the mail app on phones
        if (window.croporaMail) app = window.croporaMail(mailTo, subject, text);
        else { location.href = "mailto:" + mailTo + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text); app = "your email app"; }
      }
      // Inline confirmation. The site has no server: the enquiry is handed to WhatsApp / email, where it is sent.
      $(".fs-title", success).textContent = tr("f.thanks", "Thank you, {name}!").replace("{name}", name);
      $(".fs-text", success).textContent = tr("f.ready", "Your enquiry is ready in {app}. Press Send there and our team will reply within one working day.").replace("{app}", app);
      success.hidden = false;
    });
  }

  onScroll();
})();
