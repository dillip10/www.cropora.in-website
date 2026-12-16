/* =====================================================================
   CROPORA STORY — scroll engine
   Needs GSAP 3 + ScrollTrigger on window (CDN or npm). Without them, or for
   visitors who prefer reduced motion, the story shows as still pictures
   with soft fades.

   Use:  CroporaStory.init(element)  → returns a cleanup function.
   It starts by itself on [data-cropora-story] unless that element also has
   data-cs-manual (handy in React, where you call init yourself).

   Each scene's animation looks for class names inside the scene
   (.cs-seed, .cs-stem, .cs-van …). If you replace a scene's SVG with your
   own picture, those parts are simply skipped.
   ===================================================================== */
(function () {
  "use strict";

  // EDIT: the message that opens in WhatsApp
  var WA_TEXT = "Hello Cropora, I'd like to place an order / make an enquiry about your spices.";
  // …and the one used after the visitor picks a spice in the Pack chapter ({spice} = its name)
  var WA_TEXT_PICKED = "Hello Cropora, I'd like to order {spice}. Please share the price for 100 g / 50 g packs.";
  // …and after they pick a dish in the Kitchen chapter ({dish}, {spices})
  var WA_TEXT_DISH = "Hello Cropora, I'm making {dish}. I'd like to order {spices}. Please share the price for 100 g / 50 g packs.";

  // EDIT: the spices visitors can pick. img = pack front; seed = colour of the falling seeds.
  var SPICES = {
    cumin:     { name: "Cumin Seeds",     img: "assets/img/packs/cumin-100g.jpg",     seed: "#8a6a3a" },
    mustard:   { name: "Mustard Seeds",   img: "assets/img/packs/mustard-100g.jpg",   seed: "#4a2a22" },
    fennel:    { name: "Fennel Seeds",    img: "assets/img/packs/fennel-100g.jpg",    seed: "#9bab5a" },
    fenugreek: { name: "Fenugreek Seeds", img: "assets/img/packs/fenugreek-100g.jpg", seed: "#c9902e" },
    coriander: { name: "Coriander Seeds", img: "assets/img/packs/coriander-100g.jpg", seed: "#b99a5e" },
    pepper:    { name: "Black Pepper",    img: "assets/img/packs/pepper-100g.jpg",    seed: "#2b2622" }
  };

  function init(root) {
    root = root || document.querySelector("[data-cropora-story]");
    if (!root) return function () {};
    if (root.__csCleanup) return root.__csCleanup;

    var doc = root.ownerDocument;
    var $ = function (sel, ctx) { return (ctx || root).querySelector(sel); };
    var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || root).querySelectorAll(sel)); };
    var offs = [];
    var on = function (el, ev, fn, opt) { el.addEventListener(ev, fn, opt); offs.push(function () { el.removeEventListener(ev, fn, opt); }); };

    var CFG = window.CROPORA || {};
    var header = doc.querySelector(".cs-header");
    var scenes = $$(".cs-scene");
    var hasGsap = !!(window.gsap && window.ScrollTrigger);
    var reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    var motion = false;

    /* ---------- 1. Site settings (config.js) ---------- */
    $$("[data-cs-mail]").forEach(function (a) {
      var v = CFG[a.getAttribute("data-cs-mail")];
      if (typeof v === "string" && v) { a.href = "mailto:" + v; a.textContent = v; }
    });
    if (typeof CFG.phone === "string") {
      var phoneItem = $("[data-cs-phone-item]"), phoneLink = $("[data-cs-phone]");
      if (!CFG.phone) { if (phoneItem) phoneItem.hidden = true; }
      else if (phoneLink) { phoneLink.href = "tel:" + CFG.phone.replace(/[^\d+]/g, ""); phoneLink.textContent = CFG.phone; }
    }
    if (typeof CFG.address === "string") {
      var addr = $("[data-cs-address]");
      if (addr) { if (CFG.address) addr.textContent = CFG.address; else addr.hidden = true; }
    }
    $$("[data-cs-year]").forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
    var socialBox = $("[data-cs-socials]");
    if (socialBox) {
      var links = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"]].filter(function (s) { return CFG[s[0]]; });
      if (links.length) {
        $("ul", socialBox).innerHTML = "";
        links.forEach(function (s) {
          var li = doc.createElement("li"), a = doc.createElement("a");
          a.href = CFG[s[0]]; a.target = "_blank"; a.rel = "noopener"; a.textContent = s[1];
          li.appendChild(a); $("ul", socialBox).appendChild(li);
        });
        socialBox.hidden = false;
      }
    }

    /* ---------- 2. WhatsApp: the number is never written into a link ---------- */
    var waNum = String(CFG.whatsapp || "").replace(/\D/g, "");
    $$("[data-wa]", doc).forEach(function (a) {
      on(a, "click", function (e) {
        if (!waNum) return;                       // no number set: follow the normal link
        e.preventDefault();
        var text = dish.name ? WA_TEXT_DISH.replace("{dish}", dish.name).replace("{spices}", listNames(dish.keys))
                 : pick.chosen ? WA_TEXT_PICKED.replace("{spice}", SPICES[pick.key].name) : WA_TEXT;
        window.open("https://wa.me/" + waNum + "?text=" + encodeURIComponent(text), "_blank", "noopener");
      });
    });

    /* ---------- 3. Background layers + chapter buttons, built from the scenes ---------- */
    var bg = $(".cs-bg");
    if (bg) {
      bg.innerHTML = "";
      scenes.forEach(function (s) { var i = doc.createElement("i"); i.setAttribute("data-stage", s.getAttribute("data-stage")); bg.appendChild(i); });
    }
    var layers = bg ? $$("i", bg) : [];

    var list = $(".cs-progress ol"), buttons = [];
    if (list) {
      list.innerHTML = "";
      scenes.forEach(function (s, i) {
        var label = s.getAttribute("data-label") || ("Chapter " + (i + 1));
        var li = doc.createElement("li"), b = doc.createElement("button");
        b.type = "button";
        b.setAttribute("aria-label", "Go to chapter " + (i + 1) + ": " + label);
        b.innerHTML = "<span aria-hidden=\"true\">" + label + "</span>";
        on(b, "click", function () { goTo(s); });
        li.appendChild(b); list.appendChild(li); buttons.push(b);
      });
    }
    // Chapter dots: jump to just before the chapter's animation starts, then glide through it,
    // so the visitor sees the plant grow, the pack fill, the van drive… instead of landing on
    // a scene that hasn't started (or has already finished). Any wheel, touch or key stops the glide.
    var glide = null;
    function stopGlide() { if (glide) { glide.kill(); glide = null; } }
    ["wheel", "touchstart", "keydown", "mousedown"].forEach(function (ev) { on(window, ev, stopGlide, { passive: true }); });
    offs.push(stopGlide);
    function goTo(scene) {
      var top = scene.getBoundingClientRect().top + window.pageYOffset;
      var gsap = window.gsap, ST = window.ScrollTrigger;
      stopGlide();
      if (motion && gsap && ST && !reduceMQ.matches) {
        var sts = ST.getAll().filter(function (t) { return t.trigger === scene; });
        var pin = sts.filter(function (t) { return t.pin; })[0];
        var to = pin ? pin.end - 2 : top;
        var from = sts.length ? Math.min.apply(null, sts.map(function (t) { return t.start; })) : top - window.innerHeight * .6;
        from = Math.max(0, Math.min(from, to - 1));
        window.scrollTo({ top: from, behavior: "instant" });
        ST.update();
        var pos = { y: from };
        glide = gsap.to(pos, { y: to, duration: Math.min(2.8, Math.max(1, (to - from) / 650)), ease: "power1.inOut",
          onUpdate: function () { window.scrollTo({ top: pos.y, behavior: "instant" }); },
          onComplete: function () { glide = null; } });
      } else {
        window.scrollTo({ top: top, behavior: reduceMQ.matches ? "auto" : "smooth" });
      }
      var h = $("h1, h2", scene);
      if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    }
    var activeIdx = -1;
    function setActive(idx) {
      if (idx !== activeIdx) { activeIdx = idx; guideSay(scenes[idx]); }
      buttons.forEach(function (b, i) {
        if (i === idx) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
        b.classList.toggle("is-past", i < idx);
      });
    }

    /* ---------- 4. Observers: active chapter, and loops only on screen ---------- */
    var activeIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) setActive(scenes.indexOf(e.target)); });
    }, { rootMargin: "-50% 0px -50% 0px" });
    var liveIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("cs-live", e.isIntersecting); });
    }, { rootMargin: "20% 0px 20% 0px" });
    scenes.forEach(function (s) { activeIO.observe(s); liveIO.observe(s); });
    offs.push(function () { activeIO.disconnect(); liveIO.disconnect(); });

    /* ---------- 4b. Story guide: a Cropora family member who talks you through it ---------- */
    var store = (function () { try { return window.sessionStorage; } catch (e) { return null; } })();
    var guide = $(".cs-guide"), bubble = guide && $(".cs-bubble", guide), sayEl = guide && $("[data-cs-say]", guide),
        guyBtn = guide && $(".cs-guy-btn", guide), mobileMQ = window.matchMedia("(max-width: 767px)"),
        tuckMQ = window.matchMedia("(max-width: 1000px)");   // phones and tablets: no room beside the text for the guide
    var sayTimer = 0, waveTimer = 0, lastLine = "", speaker = "young";
    var guys = guide ? $$(".cs-guy", guide) : [];
    function setSpeaker(who) {
      if (!guide || !who || who === speaker) return;
      speaker = who;
      guide.classList.toggle("is-family", who === "family");
      guys.forEach(function (g) {
        var on = who === "family" || g.getAttribute("data-who") === who;
        g.classList.remove("is-on");
        if (on && who !== "family") { void g.getBoundingClientRect(); g.classList.add("is-on"); }
      });
    }
    function listNames(keys) {
      var n = keys.map(function (k) { return SPICES[k].name; });
      return n.length > 1 ? n.slice(0, -1).join(", ") + " and " + n[n.length - 1] : n[0];
    }
    // until the visitor picks one, the guides just say "spice" (the pictures show the default packs)
    function spiceName() { return pick.chosen && SPICES[pick.key] ? SPICES[pick.key].name : "spice"; }
    function openBubble(open) {
      if (!bubble) return;
      bubble.classList.toggle("is-closed", !open);
      guyBtn.setAttribute("aria-expanded", String(open));
      clearTimeout(sayTimer);
      if (open) sayTimer = setTimeout(function () { openBubble(false); }, mobileMQ.matches ? 6500 : 8500);  // tuck away after a moment; tap the character to see it again
      openedAt = open ? Date.now() : 0; openedY = window.scrollY;
    }
    // on phones and tablets the bubble sits over the text, so it also tucks away once the reader scrolls on
    // (laptops and desktops give the guide its own lane beside the content, see story.css)
    var openedAt = 0, openedY = 0;
    function onScrollTuck() {
      if (openedAt && tuckMQ.matches && Date.now() - openedAt > 1500 && Math.abs(window.scrollY - openedY) > 140) openBubble(false);
    }
    window.addEventListener("scroll", onScrollTuck, { passive: true });
    offs.push(function () { window.removeEventListener("scroll", onScrollTuck); });
    function wave() {
      if (!guide) return;
      guide.classList.remove("is-waving"); void guide.offsetWidth; guide.classList.add("is-waving");
      clearTimeout(waveTimer); waveTimer = setTimeout(function () { guide.classList.remove("is-waving"); }, 2000);
    }
    function say(text, doWave, who) {
      if (!guide || !text) return;
      setSpeaker(who);
      text = text.replace(/\{spice\}/g, spiceName());
      if (text === lastLine) return;
      lastLine = text;
      sayEl.textContent = text;
      bubble.classList.remove("is-new"); void bubble.offsetWidth; bubble.classList.add("is-new");
      openBubble(true);
      if (doWave) wave();
    }
    function guideSay(scene) {
      if (!scene) return;
      var st = scene.getAttribute("data-stage");
      var who = scene.getAttribute("data-speaker") || "young";
      if (st === "check" && hunt.found) return say("You found it! That's how every batch is checked before it's packed.", false, who);
      say(scene.getAttribute("data-say"), st === "sun" || st === "soil" || who !== speaker, who);
    }
    if (guide && !(store && store.getItem("cs-guide-off"))) {
      guide.hidden = false;
      on(guyBtn, "click", function () { openBubble(bubble.classList.contains("is-closed")); });
      on($(".cs-guide-x", guide), "click", function () {
        guide.hidden = true;
        if (store) store.setItem("cs-guide-off", "1");
        // keep keyboard focus in the story: move it to the chapter being read
        var h = $("h1, h2", scenes[Math.max(0, activeIdx)]);
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      });
      offs.push(function () { guide.hidden = true; });
    }
    offs.push(function () { clearTimeout(sayTimer); clearTimeout(waveTimer); });

    // the closing scene: all three take a bow together (copies of the corner characters)
    (function () {
      var fam = $("[data-cs-family]"), note = $("[data-cs-family-note]"), soil = $(".cs-soil");
      if (!fam || !guys.length) return;
      var html = guys.map(function (g) {
        return g.outerHTML.replace(/id="(cs-[a-z]+)"/g, 'id="$1-end"').replace(/url\(#(cs-[a-z]+)\)/g, "url(#$1-end)");
      }).join("");
      fam.innerHTML = html;
      $$(".cs-guy", fam).forEach(function (g) { g.classList.add("is-on"); });
      if (note && soil) { note.textContent = (soil.getAttribute("data-say") || "").replace(/\{spice\}/g, "spice"); note.hidden = !note.textContent; }
      var famIO = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          fam.classList.remove("is-waving"); void fam.offsetWidth; fam.classList.add("is-waving");
        });
      }, { threshold: .6 });
      famIO.observe(fam);
      offs.push(function () { famIO.disconnect(); fam.innerHTML = ""; });
    })();

    /* ---------- 4c. Stone hunt: move the magnifier over the tray to find the stone ---------- */
    var hunt = { found: false };
    (function () {
      var svg = $(".cs-hunt"), user = svg && $(".cs-lens-user", svg), lens = svg && $(".cs-lens", svg);
      var scene = svg && svg.closest(".cs-scene"), hint = $("[data-cs-hunt-hint]"), msg = $("[data-cs-hunt-msg]");
      if (!svg || !user) return;
      var LENS = { x: 490, y: 150 }, STONE = { x: 320, y: 238 }, BEAM = 100;   // the lens shines 100 units below its centre
      var cur = { x: 0, y: 0 }, raf = 0, back = 0;
      if (hint) hint.hidden = false;
      function baseX() { return LENS.x + (window.gsap && lens ? (+window.gsap.getProperty(lens, "x") || 0) : 0); }
      function place(x, y) { cur.x = x; cur.y = y; user.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ")"); }
      function found() {
        if (hunt.found) return;
        hunt.found = true;
        scene.classList.add("cs-found");
        if (msg) msg.textContent = "You found it! Anything that doesn't meet the standard is taken out.";
        var showBtn = $("[data-cs-hunt-show]");
        if (showBtn) {
          var hadFocus = doc.activeElement === showBtn;
          showBtn.hidden = true;
          if (hadFocus && msg) msg.focus({ preventScroll: true });   // the button disappears, so focus moves to the message
        }
        say("You found it! That's how every batch is checked before it's packed.", true, "maa");
      }
      function aimAt(px, py) {                       // px/py in SVG units: where the beam should land
        var tx = px - baseX(), ty = Math.max(-120, Math.min(60, py - BEAM - LENS.y));
        place(tx, ty);
        if (Math.abs(px - STONE.x) < 26 && py > 200 && py < 290) found();
      }
      function toSvg(e) {
        var m = svg.getScreenCTM(); if (!m) return null;
        var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        return pt.matrixTransform(m.inverse());
      }
      function glideTo(tx, ty, ms, done) {           // small tween without GSAP, so it also works in still mode
        cancelAnimationFrame(raf);
        var fx = cur.x, fy = cur.y, t0 = performance.now();
        (function step(now) {
          var k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          place(fx + (tx - fx) * e, fy + (ty - fy) * e);
          if (k < 1) raf = requestAnimationFrame(step); else if (done) done();
        })(t0);
      }
      on(svg, "pointermove", function (e) {
        if (e.pointerType === "touch" && !e.isPrimary) return;
        var p = toSvg(e); if (!p) return;
        cancelAnimationFrame(raf); clearTimeout(back);
        aimAt(p.x, p.y);
      });
      on(svg, "pointerdown", function (e) { var p = toSvg(e); if (p) { cancelAnimationFrame(raf); aimAt(p.x, p.y); } });
      on(svg, "pointerleave", function () { clearTimeout(back); back = setTimeout(function () { glideTo(0, 0, 500); }, 600); });
      var show = $("[data-cs-hunt-show]");
      if (show) on(show, "click", function () {
        glideTo(STONE.x - baseX(), STONE.y + 10 - BEAM - LENS.y, 700, function () {
          found();
          back = setTimeout(function () { glideTo(0, 0, 600); }, 1400);
        });
      });
      offs.push(function () { cancelAnimationFrame(raf); clearTimeout(back); });
    })();

    /* ---------- 4e. Before / after cleaning slider ---------- */
    (function () {
      var ba = $("[data-cs-ba]"); if (!ba) return;
      var box = $(".cs-ba-box", ba), range = $(".cs-ba-range", ba);
      ba.hidden = false;
      on(range, "input", function () { box.style.setProperty("--p", range.value + "%"); });
      on(range, "pointerdown", function () { openBubble(false); });          // get the guide's bubble out of the way
    })();

    /* ---------- 4f. Tap the cloud: rain, and the sprouts perk up ---------- */
    (function () {
      var cloud = $("[data-cs-cloud]"), btn = $("[data-cs-rain]"), hint = $("[data-cs-rain-hint]"), tag = $("[data-cs-tapme]");
      if (!cloud) return;
      var scene = cloud.closest(".cs-scene"), timer = 0;
      if (hint) hint.hidden = false;
      if (tag) tag.style.display = "";            // (SVG ignores the hidden attribute)
      function rain() {
        if (tag) tag.style.display = "none";
        scene.classList.remove("cs-raining"); void scene.offsetWidth; scene.classList.add("cs-raining");
        clearTimeout(timer); timer = setTimeout(function () { scene.classList.remove("cs-raining"); }, 2400);
        say("Thank you! Feel that? The sprouts love it.", true, "elder");
      }
      on(cloud, "click", rain);
      if (btn) on(btn, "click", rain);
      offs.push(function () { clearTimeout(timer); });
    })();

    /* ---------- 4d. Choose your spice: the pick follows to the kitchen and WhatsApp ---------- */
    var pick = { key: "cumin", chosen: false };
    (function () {
      var box = $("[data-cs-pick]"), chips = box ? $$("[data-cs-spice]", box) : [];
      var packImgs = $$("[data-cs-pack-img]"), kitchenPack = $("[data-cs-kitchen-pack]");
      var kitchenDefault = kitchenPack ? kitchenPack.getAttribute("href") : "";
      function apply(key, chosen, announce) {
        var sp = SPICES[key]; if (!sp) return;
        pick.key = key; pick.chosen = chosen;
        chips.forEach(function (b) { b.setAttribute("aria-pressed", String(chosen && b.getAttribute("data-cs-spice") === key)); });
        packImgs.forEach(function (img) {
          if (img === kitchenPack && !chosen) img.setAttribute("href", kitchenDefault);
          else img.setAttribute("href", sp.img);
        });
        $$(".cs-pdrops, .cs-pour").forEach(function (g) { g.setAttribute("fill", sp.seed); });
        $$("[data-cs-spice-name]").forEach(function (el) { el.textContent = sp.name; });
        var picked = $("[data-cs-picked]"); if (picked) picked.hidden = !chosen;
        $$("[data-cs-seed-img]").forEach(function (img) {
          img.src = "assets/img/seed-" + key + ".jpg";
          if (img.getAttribute("alt")) img.alt = sp.name + " after cleaning";
        });
        var kt = $("[data-cs-kitchen-title]");
        if (kt) kt.textContent = "A Cropora " + (chosen ? sp.name.toLowerCase() : "mustard seeds") + " pack on a kitchen counter pouring seeds into a kadhai of steaming curry, beside a plate of roti and dal";
        if (announce) {
          // a new spice pick replaces an earlier dish choice, so WhatsApp asks for what was chosen last
          if (dish && dish.name) {
            dish.name = ""; dish.keys = [];
            $$("[data-cs-dish-name]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
            var dout = $("[data-cs-dish-out]"); if (dout) dout.textContent = "";
          }
          say("Great choice! My son Dillip will follow your pack of " + sp.name + " all the way to your kitchen.", true, "maa");
        }
      }
      if (!box) return;
      box.hidden = false;
      chips.forEach(function (b) {
        on(b, "click", function () {
          var k = b.getAttribute("data-cs-spice");
          apply(k, true, true);
          if (store) store.setItem("cs-spice", k);
        });
      });
      var saved = store && store.getItem("cs-spice");
      if (saved && SPICES[saved]) apply(saved, true, false);
    })();

    /* ---------- 4g. What are you cooking: a dish picks the spices for the kitchen and WhatsApp ---------- */
    var dish = { name: "", keys: [] };
    (function () {
      var box = $("[data-cs-dish]"); if (!box) return;
      var btns = $$("[data-cs-dish-name]", box), out = $("[data-cs-dish-out]", box), kitchenPack = $("[data-cs-kitchen-pack]");
      box.hidden = false;
      btns.forEach(function (b) {
        on(b, "click", function () {
          var keys = (b.getAttribute("data-spices") || "").split(/\s+/).filter(function (k) { return SPICES[k]; });
          if (!keys.length) return;
          dish.name = b.getAttribute("data-cs-dish-name"); dish.keys = keys;
          btns.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          if (out) {
            out.textContent = "For " + dish.name + " you'll need:";
            keys.forEach(function (k) {
              var i = doc.createElement("i"); i.style.setProperty("--c", SPICES[k].seed); i.setAttribute("aria-hidden", "true");
              out.appendChild(i); out.appendChild(doc.createTextNode(SPICES[k].name));
            });
          }
          if (kitchenPack) kitchenPack.setAttribute("href", SPICES[keys[0]].img);
          var pour = $(".cs-pour"); if (pour) pour.setAttribute("fill", SPICES[keys[0]].seed);
          say(dish.name + "! You'll need " + listNames(keys) + ". Tap Enquire on WhatsApp and we'll send them.", true, "young");
        });
      });
    })();

    /* ---------- 5. The vine ---------- */
    var vine = $(".cs-vine"), vMain = $(".cs-vine-main"), vHi = $(".cs-vine-hi"),
        vLeaves = $(".cs-vine-leaves"), vTip = $(".cs-vine-tip");
    var V = { len: 0, xs: null, ys: null, seg: 1, rootTop: 0, leaves: [] };

    function buildVine() {
      if (!vine || !vMain || !scenes.length) return;
      var W = root.clientWidth, H = root.scrollHeight, y = window.pageYOffset;
      V.rootTop = root.getBoundingClientRect().top + y;
      vine.setAttribute("viewBox", "0 0 " + W + " " + H);
      vine.style.height = H + "px";

      var mobile = mobileMQ.matches;
      var soil = $(".cs-soil") || scenes[scenes.length - 1];
      var y0 = scenes[0].getBoundingClientRect().bottom + y - V.rootTop - (mobile ? 24 : 60);
      var y1 = soil.getBoundingClientRect().top + y - V.rootTop + 30;          // where the roots begin
      var cx = mobile ? 26 : W / 2, amp = mobile ? 7 : 30, step = mobile ? 240 : 320;
      // desktop: run the vine down the gap between picture and text. On laptops the content leaves
      // a lane on the right for the guide, so that gap is left of the page centre (and narrower).
      var inner = !mobile && $(".cs-inner");
      if (inner) {
        var ir = inner.getBoundingClientRect(), ics = getComputedStyle(inner), rl = root.getBoundingClientRect().left;
        var cols = ics.gridTemplateColumns.split(" ").map(parseFloat);
        var left = ir.left - rl + parseFloat(ics.paddingLeft);
        if (cols.length === 3 && cols.every(function (c) { return c > 0; })) {
          cx = left + cols[0] + cols[1] / 2;
          amp = Math.max(6, Math.min(30, cols[1] / 2 - 8));
        }
      }

      var d = "M" + cx + " " + y0, cy = y0, side = 1, tail = y1 - (mobile ? 260 : 200);
      while (cy + step < tail) {
        var n = cy + step;
        d += " C" + (cx + amp * side) + " " + (cy + step * .33) + " " + (cx + amp * side) + " " + (cy + step * .67) + " " + cx + " " + n;
        cy = n; side = -side;
      }
      var span = y1 - cy;                                                    // final curve to the centre of the soil
      d += " C" + cx + " " + (cy + span * .55) + " " + (W / 2) + " " + (y1 - span * .45) + " " + (W / 2) + " " + y1;
      vMain.setAttribute("d", d);
      vHi.setAttribute("d", d);

      // sample the path once so scrolling never has to measure it
      V.len = vMain.getTotalLength();
      var count = Math.max(2, Math.ceil(V.len / 12));
      V.seg = V.len / count;
      V.xs = new Float32Array(count + 1); V.ys = new Float32Array(count + 1);
      for (var i = 0; i <= count; i++) { var p = vMain.getPointAtLength(i * V.seg); V.xs[i] = p.x; V.ys[i] = p.y; }

      // leaves every ~210px, alternating sides
      vLeaves.innerHTML = "";
      V.leaves = [];
      var k = 0;
      for (var L = 140; L < V.len - 120; L += 210, k++) {
        var idx = Math.round(L / V.seg), a = Math.max(0, idx - 2), b = Math.min(count, idx + 2);
        var tan = Math.atan2(V.ys[b] - V.ys[a], V.xs[b] - V.xs[a]) * 180 / Math.PI;
        var ang = tan + 180 + (k % 2 ? -50 : 50), sc = k % 3 === 0 ? 1.25 : 1;
        var g = doc.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("transform", "translate(" + V.xs[idx].toFixed(1) + " " + V.ys[idx].toFixed(1) + ") rotate(" + ang.toFixed(1) + ") scale(" + sc + ")");
        var leaf = doc.createElementNS("http://www.w3.org/2000/svg", "path");
        leaf.setAttribute("class", "cs-vleaf");
        leaf.setAttribute("d", "M0 0C7-10 22-12 30-3C22 4 8 5 0 0Z");
        g.appendChild(leaf); vLeaves.appendChild(g);
        V.leaves.push({ el: leaf, len: L, on: false });
      }

      if (motion) {
        vMain.style.strokeDasharray = vHi.style.strokeDasharray = V.len + " " + V.len;
      } else {
        vMain.style.strokeDasharray = vHi.style.strokeDasharray = "";
        vMain.style.strokeDashoffset = vHi.style.strokeDashoffset = "";
        V.leaves.forEach(function (l) { l.el.classList.add("on"); l.on = true; });
      }
      drawVine();
    }

    function drawVine() {
      if (!motion || !V.len) return;
      var tipY = window.pageYOffset + window.innerHeight * .62 - V.rootTop;
      var lo = 0, hi = V.ys.length - 1;
      if (tipY <= V.ys[0]) hi = 0;
      else if (tipY >= V.ys[hi]) lo = hi;
      else { while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (V.ys[mid] < tipY) lo = mid; else hi = mid; } }
      var i = tipY <= V.ys[0] ? 0 : hi, L = i * V.seg;
      var off = Math.max(0, V.len - L);
      vMain.style.strokeDashoffset = off;
      vHi.style.strokeDashoffset = off;
      if (vTip) {
        vTip.style.transform = "translate(" + V.xs[i] + "px," + V.ys[i] + "px)";
        vTip.style.opacity = L > 4 && L < V.len - 4 ? "1" : "0";
      }
      for (var k = 0; k < V.leaves.length; k++) {
        var lf = V.leaves[k], want = lf.len <= L;
        if (want !== lf.on) { lf.on = want; lf.el.classList.toggle("on", want); }
      }
    }

    /* ---------- 6. Scroll: header, mobile progress bar, vine ---------- */
    var bar = $(".cs-bar"), ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var y = window.pageYOffset, max = doc.documentElement.scrollHeight - window.innerHeight;
        if (header) header.classList.toggle("is-scrolled", y > 20);
        if (bar) bar.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0) + ")";
        if (guide) {
          // the corner guides step aside near the end: in the soil scene all three take their bow on stage
          var famEl = $("[data-cs-family] .cs-guy"), soilEl = $(".cs-soil");
          var onStage = famEl && soilEl && soilEl.getBoundingClientRect().top < window.innerHeight * .72;
          guide.classList.toggle("is-away", !!onStage || y > max - (mobileMQ.matches ? 420 : 260));
        }
        drawVine();
      });
    }
    on(window, "scroll", onScroll, { passive: true });

    /* ---------- 7. Still mode: no motion, just soft fades ---------- */
    var revealIO = null;
    function setStill(flag) {
      root.classList.toggle("cs-static", flag);
      var els = $$(".cs-art, .cs-copy, .cs-range, .cs-gen, .cs-trio, .cs-vision");
      if (flag) {
        revealIO = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("cs-in"); revealIO.unobserve(e.target); } });
        }, { rootMargin: "0px 0px -10% 0px" });
        els.forEach(function (el) { el.classList.add("cs-reveal"); revealIO.observe(el); });
      } else {
        if (revealIO) revealIO.disconnect();
        els.forEach(function (el) { el.classList.remove("cs-reveal", "cs-in"); });
      }
    }

    /* ---------- 8. Motion: scroll-driven scenes ---------- */
    function buildScenes(desktop) {
      var gsap = window.gsap;
      var S = {};
      scenes.forEach(function (s) { S[s.getAttribute("data-stage")] = s; });
      var q = function (scene, sel) { return $$(sel, scene); };
      var resets = [];

      function stl(scene, o) {
        o = o || {};
        var pin = !!o.pin && desktop;
        return gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: scene,
            start: pin ? "top top" : (o.start || "top 78%"),
            end: pin ? "+=" + (o.len || 130) + "%" : (o.end || "center 42%"),
            scrub: 0.6, pin: pin, anticipatePin: pin ? 1 : 0,
            onUpdate: o.onUpdate   // (no invalidateOnRefresh: it would break the from() tweens)
          }
        });
      }
      // text fades in just after the picture starts
      function copyIn(tl, scene, at) {
        var els = q(scene, ".cs-copy > *");
        if (els.length) tl.from(els, { opacity: 0, y: 26, stagger: .05, duration: .25, ease: "power2.out" }, at);
      }
      function nonEmpty(a) { return a && a.length; }

      // Scene 1 · Sunlight — plays once on load, then gentle parallax
      var s = S.sun, tl;
      if (s) {
        tl = gsap.timeline({ delay: .15 });
        if (nonEmpty(q(s, ".cs-sun"))) tl.from(q(s, ".cs-sun"), { y: 150, duration: 1.6, ease: "power2.out" }, 0);
        if (nonEmpty(q(s, ".cs-rays"))) tl.from(q(s, ".cs-rays"), { scale: .5, opacity: 0, transformOrigin: "50% 50%", duration: 1.2, ease: "power2.out" }, .4);
        if (nonEmpty(q(s, ".cs-cloud"))) tl.from(q(s, ".cs-cloud"), { x: function (i) { return i ? 60 : -60; }, opacity: 0, duration: 1.4, stagger: .15, ease: "power2.out" }, .2);
        tl.from(q(s, ".cs-copy > *"), { y: 30, opacity: 0, duration: .8, stagger: .1, ease: "power3.out" }, .5);
        var par = { trigger: s, start: "top top", end: "bottom top", scrub: true };
        if (nonEmpty(q(s, ".cs-sun-wrap"))) gsap.to(q(s, ".cs-sun-wrap"), { y: -60, ease: "none", scrollTrigger: par });
        if (nonEmpty(q(s, ".cs-hills"))) gsap.to(q(s, ".cs-hills"), { y: 24, ease: "none", scrollTrigger: Object.assign({}, par) });
      }

      // Scene 2 · Sowing — each seed falls from the hand and bounces into its furrow
      if ((s = S.sow)) {
        tl = stl(s);
        if (nonEmpty(q(s, ".cs-hand"))) tl.from(q(s, ".cs-hand"), { x: 90, y: -60, opacity: 0, duration: .3, ease: "power2.out" }, 0);
        q(s, ".cs-seed").forEach(function (seed, i) {
          tl.from(seed, { x: +seed.getAttribute("data-dx") || 0, y: +seed.getAttribute("data-dy") || -120, opacity: 0, duration: .32, ease: "bounce.out" }, .22 + i * .07);
        });
        copyIn(tl, s, .3);
      }

      // Scene 3 · Water & sunlight
      if ((s = S.water)) {
        tl = stl(s);
        if (nonEmpty(q(s, ".cs-raincloud"))) tl.from(q(s, ".cs-raincloud"), { x: -90, opacity: 0, duration: .35, ease: "power2.out" }, 0);
        if (nonEmpty(q(s, ".cs-wsun"))) tl.from(q(s, ".cs-wsun"), { y: 40, opacity: 0, duration: .35 }, 0);
        if (nonEmpty(q(s, ".cs-beam"))) tl.from(q(s, ".cs-beam"), { opacity: 0, stagger: .08, duration: .25 }, .25);
        if (nonEmpty(q(s, ".cs-rain"))) tl.from(q(s, ".cs-rain"), { opacity: 0, duration: .2 }, .3);
        if (nonEmpty(q(s, ".cs-wsprout"))) tl.from(q(s, ".cs-wsprout"), { scale: 0, transformOrigin: "50% 100%", stagger: .06, duration: .2, ease: "back.out(2)" }, .45);
        copyIn(tl, s, .3);
      }

      // Scene 4 · Growth (pinned) — seed → sprout → young plant → full crop, reverses on scroll up
      if ((s = S.grow)) {
        var chips = q(s, ".cs-stages li");
        var setStage = function (p) {
          var idx = p < .15 ? 0 : p < .4 ? 1 : p < .68 ? 2 : 3;
          chips.forEach(function (li, i) { li.classList.toggle("is-on", i === idx); li.classList.toggle("is-done", i < idx); });
        };
        resets.push(function () { setStage(1); });
        tl = stl(s, { pin: true, len: 150, onUpdate: function (self) { setStage(self.progress); } });
        setStage(0);
        if (nonEmpty(q(s, ".cs-gseed"))) tl.from(q(s, ".cs-gseed"), { scale: 0, transformOrigin: "50% 50%", duration: .08, ease: "back.out(3)" }, 0);
        var stem = q(s, ".cs-stem")[0];
        if (stem) { var sl = stem.getTotalLength(); tl.fromTo(stem, { strokeDasharray: sl, strokeDashoffset: sl }, { strokeDashoffset: 0, duration: .6 }, .08); }
        q(s, ".cs-leaf").forEach(function (l, i) { tl.from(l, { scale: 0, transformOrigin: "0% 70%", duration: .12, ease: "back.out(2)" }, .16 + i * .1); });
        if (nonEmpty(q(s, ".cs-side"))) tl.from(q(s, ".cs-side"), { scale: 0, transformOrigin: "50% 100%", stagger: .1, duration: .15 }, .3);
        if (nonEmpty(q(s, ".cs-pedicels"))) tl.from(q(s, ".cs-pedicels"), { opacity: 0, duration: .08 }, .68);
        if (nonEmpty(q(s, ".cs-flower"))) tl.from(q(s, ".cs-flower"), { scale: 0, transformOrigin: "50% 50%", stagger: .03, duration: .1, ease: "back.out(3)" }, .72);
        if (nonEmpty(q(s, ".cs-pod"))) tl.from(q(s, ".cs-pod"), { scale: 0, opacity: 0, transformOrigin: "50% 100%", stagger: .03, duration: .08 }, .88);
        copyIn(tl, s, .02);
      }

      // Scene 5 · Cultivating & harvesting
      if ((s = S.harvest)) {
        tl = stl(s);
        if (nonEmpty(q(s, ".cs-farmer"))) tl.from(q(s, ".cs-farmer"), { x: -120, opacity: 0, duration: .3, ease: "power2.out" }, 0);
        if (nonEmpty(q(s, ".cs-stalk"))) tl.to(q(s, ".cs-stalk"), { scaleY: .32, transformOrigin: "50% 100%", stagger: .05, duration: .15 }, .3);
        if (nonEmpty(q(s, ".cs-pile"))) tl.from(q(s, ".cs-pile"), { scaleY: 0, transformOrigin: "50% 100%", duration: .55 }, .32);
        copyIn(tl, s, .2);
      }

      // Scene 6 · Cleaning (pinned) — items ride through the spray; dirt washes off as each passes
      if ((s = S.clean)) {
        tl = stl(s, { pin: true, len: 140 });
        var belt = q(s, ".cs-items")[0];
        if (belt) {
          var spray = +belt.getAttribute("data-spray") || 280, from = +belt.getAttribute("data-from") || -300;
          tl.fromTo(belt, { x: from }, { x: 0, duration: 1 }, 0);
          q(belt, ".cs-item").forEach(function (it) {
            var p = Math.max(0, Math.min(.92, 1 - (+it.getAttribute("data-x") - spray) / -from));
            if (nonEmpty(q(it, ".cs-dirt"))) tl.fromTo(q(it, ".cs-dirt"), { opacity: 1 }, { opacity: 0, duration: .06 }, p);
            if (nonEmpty(q(it, ".cs-shine"))) tl.fromTo(q(it, ".cs-shine"), { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, transformOrigin: "50% 50%", duration: .08, ease: "back.out(3)" }, p + .04);
          });
        }
        copyIn(tl, s, .03);
      }

      // Scene 7 · Quality check — the lens sweeps, ticks pop, the stone is removed
      if ((s = S.check)) {
        tl = stl(s, { end: "bottom 98%" });
        if (nonEmpty(q(s, ".cs-lens"))) tl.fromTo(q(s, ".cs-lens"), { x: -450 }, { x: 0, duration: 1 }, 0);
        q(s, ".cs-check").forEach(function (c) { tl.from(c, { scale: 0, transformOrigin: "50% 50%", duration: .06, ease: "back.out(3)" }, +c.getAttribute("data-t") || .5); });
        var xm = q(s, ".cs-xmark"), rej = q(s, ".cs-reject");
        if (nonEmpty(xm)) tl.from(xm, { scale: 0, transformOrigin: "50% 50%", duration: .05, ease: "back.out(3)" }, .62);
        // (the stone itself is removed by the visitor's hunt, see 4c)
        if (nonEmpty(q(s, ".cs-badges li"))) tl.from(q(s, ".cs-badges li"), { y: 16, opacity: 0, stagger: .05, duration: .1 }, .86);
        copyIn(tl, s, .05);
      }

      // Scene 8 · Hygienic packing — fill, seal, stamp, shield
      if ((s = S.pack)) {
        tl = stl(s);
        if (nonEmpty(q(s, ".cs-funnel"))) tl.from(q(s, ".cs-funnel"), { y: -50, opacity: 0, duration: .15 }, 0);
        var drops = q(s, ".cs-pdrops ellipse");
        if (drops.length) {
          tl.fromTo(drops, { y: -14, opacity: 0 }, { y: 60, opacity: 1, stagger: .03, duration: .22 }, .08);
          tl.to(drops, { opacity: 0, duration: .05 }, .42);
        }
        if (nonEmpty(q(s, ".cs-pfill"))) tl.from(q(s, ".cs-pfill"), { scaleY: 0, transformOrigin: "50% 100%", duration: .35 }, .12);
        // real pack: a cover over the seed window shrinks upward, so the window fills from the bottom
        // (the cover is hidden in the markup, so without motion the pack shows full)
        if (nonEmpty(q(s, ".cs-pcover"))) tl.fromTo(q(s, ".cs-pcover"), { scaleY: 1, opacity: 1 }, { scaleY: 0, opacity: 1, transformOrigin: "50% 0%", duration: .35 }, .12);
        if (nonEmpty(q(s, ".cs-sealline"))) tl.from(q(s, ".cs-sealline"), { scaleX: 0, transformOrigin: "0% 50%", duration: .14 }, .5);
        var stamp = q(s, ".cs-stamp");
        if (stamp.length) {
          tl.from(stamp, { y: -70, opacity: 0, duration: .12, ease: "power2.out" }, .55)
            .to(stamp, { y: 28, duration: .05, ease: "power2.in" }, .68)
            .to(stamp, { y: 0, duration: .08, ease: "power2.out" }, .73);
        }
        if (nonEmpty(q(s, ".cs-sealmark"))) tl.from(q(s, ".cs-sealmark"), { scale: 0, transformOrigin: "50% 50%", duration: .06, ease: "back.out(3)" }, .73);
        if (nonEmpty(q(s, ".cs-shield"))) tl.from(q(s, ".cs-shield"), { scale: 0, transformOrigin: "50% 50%", duration: .1, ease: "back.out(2)" }, .8);
        if (nonEmpty(q(s, ".cs-spark"))) tl.from(q(s, ".cs-spark"), { scale: 0, opacity: 0, transformOrigin: "50% 50%", stagger: .03, duration: .06 }, .86);
        copyIn(tl, s, .1);

        // The range: the six packs start stacked behind the centre and fan out
        var fan = q(s, ".cs-fan")[0];
        if (fan) {
          var ftl = gsap.timeline({ defaults: { ease: "none" },
            scrollTrigger: { trigger: fan, start: "top 92%", scrub: 0.6,
              // finish while the whole fan is still in view, a little above the bottom of the screen,
              // so the packs settle lower down and never under the header (short screens: just below the header)
              end: function () { var h = fan.offsetHeight;
                return h < innerHeight * .45 ? "center 62%"            // small fan on a tall screen (phones, big monitors): long enough to enjoy
                     : h < innerHeight - 160 ? "bottom bottom-=32"     // laptops: the whole fan in view, near the bottom
                     : "top 86px"; } } });                             // very short screens: just below the header
          var fr = q(s, ".cs-range-title, .cs-range-note");
          if (fr.length) ftl.from(fr, { y: 24, opacity: 0, stagger: .06, duration: .25, ease: "power2.out" }, 0);
          q(fan, ".cs-fpack").forEach(function (p) {
            var l = parseFloat(p.style.left), w = parseFloat(p.style.width);
            var dx = (50 - (l + w / 2)) / w * 100;           // distance to the centre, in % of the pack's own width
            var far = Math.abs(dx) / 100;                     // outer packs travel further, so they start later
            ftl.from(p, { xPercent: dx, y: 40, rotation: dx > 0 ? -6 : dx < 0 ? 6 : 0, scale: .9, opacity: 0,
              transformOrigin: "50% 100%", duration: .55, ease: "power2.out" }, .08 + far * .12);
          });
        }
      }

      // Scene 9 · Delivery (pinned) — the van drives from the fields to the city
      if ((s = S.deliver)) {
        tl = stl(s, { pin: true, len: 160 });
        if (nonEmpty(q(s, ".cs-van"))) tl.fromTo(q(s, ".cs-van"), { x: -740 }, { x: 0, duration: 1 }, 0);
        if (nonEmpty(q(s, ".cs-wheel"))) tl.fromTo(q(s, ".cs-wheel"), { rotation: 0 }, { rotation: 2827, transformOrigin: "50% 50%", duration: 1 }, 0);
        if (nonEmpty(q(s, ".cs-city"))) tl.fromTo(q(s, ".cs-city"), { x: 70 }, { x: 0, duration: 1 }, 0);
        if (nonEmpty(q(s, ".cs-dclouds"))) tl.fromTo(q(s, ".cs-dclouds"), { x: -50 }, { x: 30, duration: 1 }, 0);
        copyIn(tl, s, 0);
      }

      // Scene 11 · Our roots — the generation line fills as you read; each card slides in
      if ((s = S.roots)) {
        var gfill = q(s, "[data-cs-gen-fill]");
        if (gfill.length) {
          gsap.fromTo(gfill, { scaleY: 0 }, { scaleY: 1, ease: "none",
            scrollTrigger: { trigger: q(s, "[data-cs-gens]")[0], start: "top 60%", end: "bottom 60%", scrub: 0.6 } });
        }
        q(s, ".cs-jr-head, .cs-gen, .cs-trio, .cs-vision").forEach(function (el) {
          gsap.from(el, { y: 50, opacity: 0, duration: .8, ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none reverse" } });
          var dot = q(el, ".cs-gen-dot");
          if (dot.length) gsap.from(dot, { scale: 0, duration: .5, ease: "back.out(2.4)", delay: .25,
            scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none reverse" } });
        });
      }

      // Scene 10 · Kitchen — the pack lands, opens and pours; the meal appears
      if ((s = S.kitchen)) {
        tl = stl(s);
        var kp = q(s, ".cs-kpack");
        if (kp.length) {
          tl.from(kp, { y: -240, opacity: 0, duration: .3, ease: "bounce.out" }, 0);
          if (nonEmpty(q(s, ".cs-flap"))) tl.to(q(s, ".cs-flap"), { rotation: -50, transformOrigin: "0% 100%", duration: .1 }, .32);
          tl.to(kp, { rotation: 30, transformOrigin: "100% 100%", duration: .12, ease: "power1.inOut" }, .42);
          tl.to(kp, { rotation: 0, duration: .1, ease: "power1.inOut" }, .68);
        }
        var pour = q(s, ".cs-pour ellipse");
        if (pour.length) {
          tl.fromTo(pour, { opacity: 0, y: -6 }, { opacity: 1, y: 4, stagger: .02, duration: .06 }, .5);
          tl.to(pour, { opacity: 0, duration: .05 }, .64);
        }
        if (nonEmpty(q(s, ".cs-curry"))) tl.from(q(s, ".cs-curry"), { opacity: 0, duration: .15 }, .52);
        if (nonEmpty(q(s, ".cs-steamg"))) tl.from(q(s, ".cs-steamg"), { opacity: 0, y: 10, duration: .15 }, .7);
        if (nonEmpty(q(s, ".cs-plate"))) tl.from(q(s, ".cs-plate"), { opacity: 0, y: 24, duration: .15 }, .76);
        copyIn(tl, s, .2);
      }

      // Scene 11 · Soil — the vine becomes roots; seeds glow (the cycle starts again)
      if ((s = S.soil)) {
        tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: s, start: "top 92%", end: "bottom bottom", scrub: .6 } });
        if (nonEmpty(q(s, ".cs-grass"))) tl.from(q(s, ".cs-grass"), { y: 24, duration: .2 }, 0);
        if (nonEmpty(q(s, ".cs-strata"))) tl.from(q(s, ".cs-strata"), { y: 40, duration: 1 }, 0);
        q(s, ".cs-root").forEach(function (r, i) {
          var L = r.getTotalLength();
          tl.fromTo(r, { strokeDasharray: L, strokeDashoffset: L }, { strokeDashoffset: 0, duration: .55 }, i === 0 ? 0 : .1 + (i % 5) * .07);
        });
        if (nonEmpty(q(s, ".cs-gl"))) tl.from(q(s, ".cs-gl"), { scale: 0, transformOrigin: "50% 50%", stagger: .04, duration: .12, ease: "back.out(3)" }, .62);
        if (nonEmpty(q(s, ".cs-close > *"))) tl.from(q(s, ".cs-close > *"), { y: 30, opacity: 0, stagger: .06, duration: .2 }, .25);
      }

      // Background colour: each stage fades in over the one before it
      scenes.forEach(function (sc, i) {
        if (!i || !layers[i]) return;
        gsap.fromTo(layers[i], { opacity: 0 }, { opacity: 1, ease: "none", scrollTrigger: { trigger: sc, start: "top 85%", end: "top 35%", scrub: true } });
      });
      if (window.ScrollTrigger.sort) window.ScrollTrigger.sort();

      return function () { resets.forEach(function (f) { f(); }); };
    }

    /* ---------- 9. Choose the mode ---------- */
    var onRefresh = function () { buildVine(); };
    var resizeTimer = null;
    var onResize = function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(buildVine, 150); };
    offs.push(function () { clearTimeout(resizeTimer); });
    // opening a <details> makes the page taller: re-measure the scroll scenes and the vine
    $$("details", root).forEach(function (d) {
      on(d, "toggle", function () {
        if (motion && window.ScrollTrigger) window.ScrollTrigger.refresh(); else buildVine();
      });
    });

    if (hasGsap) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      var mm = window.gsap.matchMedia();
      var modeId = 0;
      // (GSAP only calls this while at least one condition matches, so "mobile" must be listed too)
      mm.add({ desktop: "(min-width: 768px)", mobile: "(max-width: 767.98px)", reduce: "(prefers-reduced-motion: reduce)" }, function (ctx) {
        var id = ++modeId;
        // a mode's cleanup can run after the next mode has started (e.g. a resize
        // across 768px), so each cleanup only resets things if it is still current
        if (ctx.conditions.reduce) {
          motion = false; root.classList.remove("cs-motion");
          $$(".cs-stages li").forEach(function (li, i, all) { li.classList.toggle("is-on", i === all.length - 1); li.classList.toggle("is-done", i < all.length - 1); });
          setStill(true); buildVine();
          return function () { if (id === modeId) setStill(false); };
        }
        setStill(false);
        motion = true;
        root.classList.add("cs-motion");
        var undo = buildScenes(ctx.conditions.desktop);
        buildVine();
        return function () {
          if (id !== modeId) return;
          undo();
          motion = false;
          root.classList.remove("cs-motion");
          if (vTip) vTip.style.transform = "";
        };
      });
      window.ScrollTrigger.addEventListener("refresh", onRefresh);
      offs.push(function () { window.ScrollTrigger.removeEventListener("refresh", onRefresh); mm.revert(); });
      if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { if (root.__csCleanup) window.ScrollTrigger.refresh(); });
    } else {
      setStill(true);
      buildVine();
      on(window, "resize", onResize);
      on(window, "load", buildVine);
    }
    onScroll();

    var cleanup = function () {
      offs.forEach(function (f) { f(); });
      if (revealIO) revealIO.disconnect();
      root.classList.remove("cs-motion", "cs-static");
      root.__csCleanup = null;
    };
    root.__csCleanup = cleanup;
    return cleanup;
  }

  window.CroporaStory = { init: init };

  var auto = document.querySelector("[data-cropora-story]");
  if (auto && !auto.hasAttribute("data-cs-manual")) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { init(auto); });
    else init(auto);
  }
})();

/* Header "More" drop-down (same behaviour as the other pages) */
(function () {
  var more = document.querySelector(".cs-more"), btn = more && more.querySelector(".cs-more-btn");
  if (!btn) return;
  var hoverable = window.matchMedia("(hover: hover) and (min-width: 768px)"), shut;
  var items = function () { return Array.prototype.slice.call(more.querySelectorAll(".cs-more-list a")); };
  var set = function (open) { clearTimeout(shut); more.classList.toggle("open", open); btn.setAttribute("aria-expanded", String(open)); };
  btn.addEventListener("click", function (e) {
    if (hoverable.matches && e.detail > 0) { set(true); return; }   // mouse: already open from hovering, keep it open
    set(!more.classList.contains("open"));
  });
  more.addEventListener("mouseenter", function () { if (hoverable.matches) set(true); });
  more.addEventListener("mouseleave", function () { if (hoverable.matches) shut = setTimeout(function () { set(false); }, 220); });
  more.addEventListener("keydown", function (e) {
    var list = items(), i = list.indexOf(document.activeElement);
    if (e.key === "Escape" && more.classList.contains("open")) { e.preventDefault(); set(false); btn.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); set(true); (list[i + 1] || list[0]).focus(); }
    else if (e.key === "ArrowUp" && i > -1) { e.preventDefault(); (list[i - 1] || btn).focus(); }
  });
  more.addEventListener("focusout", function (e) { if (!more.contains(e.relatedTarget)) set(false); });
  document.addEventListener("click", function (e) { if (!more.contains(e.target)) set(false); });
})();

/* Floating WhatsApp button: shown once the visitor has scrolled past most of the first screen */
(function () {
  var wa = document.querySelector(".cs-wa-float");
  if (!wa) return;
  var tick = function () { wa.classList.toggle("show", window.scrollY > window.innerHeight * 0.6); };
  window.addEventListener("scroll", tick, { passive: true });
  tick();
})();
