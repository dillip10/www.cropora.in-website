/* Cropora Spice Journal
   Posts live in content/blog.json and are written from the editor at /admin/.
   Each post has a theme; the journal page re-colours itself for the selected theme. */
(function () {
  "use strict";

  var THEMES = {
    all:       { label: "All stories",      icon: "leaf", title: "Everyday food, <em>healthier habits.</em>",
                 tag: "Small, science-minded changes to how we cook, eat and live, built around the spices already in your kitchen." },
    spices:    { label: "Spices & Health",  icon: "wheat", title: "Spices <em>&amp; Health</em>",
                 tag: "What the everyday spice box brings to your plate, explained simply and honestly." },
    nutrition: { label: "Nutrition Basics", icon: "salad", title: "Nutrition <em>Basics</em>",
                 tag: "Labels, portions and balanced plates: evidence-minded food facts without the jargon." },
    lifestyle: { label: "Daily Lifestyle",  icon: "sun", title: "Daily <em>Lifestyle</em>",
                 tag: "Small habits for long workdays, busy homes and better routines." },
    recipes:   { label: "Kitchen Recipes",  icon: "cooking-pot", title: "Kitchen <em>Recipes</em>",
                 tag: "Home cooking with whole spices, Odia classics included." },
    mind:      { label: "Sleep & Stress",   icon: "moon", title: "Sleep <em>&amp; Stress</em>",
                 tag: "Rest, calm and mindful eating for a steadier everyday life." }
  };
  var ORDER = ["all", "spices", "nutrition", "lifestyle", "recipes", "mind"];

  // Shown when a theme has no posts yet.
  var UPCOMING = {
    spices:    ["Your spice box, decoded", "Jeera, methi and saunf water: tradition vs evidence"],
    nutrition: ["Read a food label in 60 seconds", "Building a balanced Odia thali"],
    lifestyle: ["Desk job? 5 small food habits that add up", "Hydration habits for hot Odisha summers"],
    recipes:   ["A lighter dalma, step by step", "Pepper rasam for rainy days"],
    mind:      ["Sleep, stress and late-night snacking", "Mindful eating for busy families"]
  };

  var homeBox = document.getElementById("homePosts");
  var listBox = document.getElementById("blogPosts");
  var postBox = document.getElementById("postView");
  if (!homeBox && !listBox) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function themeOf(key) { return THEMES[key] ? key : "spices"; }
  function fmtDate(s) {
    var d = s ? new Date(String(s).slice(0, 10) + "T00:00:00") : null;
    return d && !isNaN(d) ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
  }
  function readMins(body) { return Math.max(1, Math.round(String(body || "").split(/\s+/).length / 200)); }
  function safeSrc(src) {
    src = String(src || "").trim();
    return /^(https:\/\/|\/|assets\/)/.test(src) ? src : "";
  }
  function renderMarkdown(md) {
    if (window.marked && window.DOMPurify) {
      return window.DOMPurify.sanitize(window.marked.parse(String(md || "")));
    }
    // Fallback: plain paragraphs
    return String(md || "").split(/\n{2,}/).map(function (p) {
      var d = el("p", "", p); return d.outerHTML;
    }).join("");
  }
  function reveal(nodes) {
    if (!("IntersectionObserver" in window) || reduce) { nodes.forEach(function (n) { n.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.08 });
    nodes.forEach(function (n) { io.observe(n); if (n.parentNode) groupTilt(n.parentNode); });
  }
  // The row of cards is one 3D scene: a single shared perspective, all cards turn gently toward
  // the pointer, and the card under the pointer turns a little more and lifts forward.
  // Angles are eased every frame, so the motion stays smooth and never jumps.
  function groupTilt(box) {
    if (!canHover || reduce || box.__tilt) return;
    box.__tilt = true;
    box.style.perspective = "1600px";
    var state = [], pointer = null, running = false;
    function cards() { return Array.prototype.slice.call(box.querySelectorAll(".post-card")); }
    function frame() {
      var list = cards(), moving = false;
      var br = box.getBoundingClientRect();
      // shared turn based on where the pointer is across the whole row
      var gx = pointer ? Math.max(-0.5, Math.min(0.5, (pointer.x - br.left) / br.width - 0.5)) : 0;
      var gy = pointer ? Math.max(-0.5, Math.min(0.5, (pointer.y - br.top) / br.height - 0.5)) : 0;
      list.forEach(function (c, i) {
        var s = state[i] || (state[i] = { rx: 0, ry: 0, z: 0 });
        var r = c.getBoundingClientRect();
        var inside = pointer && pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
        var lx = inside ? (pointer.x - r.left) / r.width - 0.5 : 0, ly = inside ? (pointer.y - r.top) / r.height - 0.5 : 0;
        var tRy = gx * 8 + lx * 8, tRx = -gy * 6 - ly * 6, tZ = inside ? 26 : 0;
        s.rx += (tRx - s.rx) * 0.12; s.ry += (tRy - s.ry) * 0.12; s.z += (tZ - s.z) * 0.12;
        if (Math.abs(tRx - s.rx) > 0.02 || Math.abs(tRy - s.ry) > 0.02 || Math.abs(tZ - s.z) > 0.05) moving = true;
        c.style.transition = "box-shadow .4s, opacity 1s";
        c.style.transform = "translateZ(" + s.z.toFixed(2) + "px) rotateX(" + s.rx.toFixed(2) + "deg) rotateY(" + s.ry.toFixed(2) + "deg)";
        c.classList.toggle("lifted", !!inside);
      });
      if (moving || pointer) { requestAnimationFrame(frame); return; }
      // settled back to rest: hand control back to the stylesheet
      list.forEach(function (c) { c.style.transform = ""; c.style.transition = ""; c.classList.remove("lifted"); });
      running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
    box.addEventListener("pointermove", function (e) { pointer = { x: e.clientX, y: e.clientY }; kick(); });
    box.addEventListener("pointerleave", function () { pointer = null; kick(); });
  }

  /* ---------- cards ---------- */
  function card(post, i, opts) {
    opts = opts || {};
    var key = themeOf(post.theme), t = THEMES[key];
    var a = el(post.slug ? "a" : "article", "post-card reveal-3d" + (opts.big ? " big" : ""));
    if (post.slug) a.href = "blog.html?post=" + encodeURIComponent(post.slug);
    a.setAttribute("data-theme", key);
    a.setAttribute("data-tilt", "");
    a.style.transitionDelay = (i % 3) * 0.1 + "s";
    var thumb = el("div", "post-thumb");
    var cover = safeSrc(post.cover);
    if (cover) {
      var img = el("img"); img.src = cover; img.alt = ""; img.loading = "lazy"; thumb.appendChild(img);
    } else if (post.slug) {
      thumb.classList.add("thumb-empty");
      var fi = el("span", "thumb-ico"); fi.setAttribute("aria-hidden", "true"); fi.innerHTML = window.CroporaIcons ? CroporaIcons.svg("image") : ""; thumb.appendChild(fi);
    } else {
      var ti = el("span", "thumb-ico"); ti.setAttribute("aria-hidden", "true"); ti.innerHTML = window.CroporaIcons ? CroporaIcons.svg(t.icon) : ""; thumb.appendChild(ti);
    }
    thumb.appendChild(el("span", "post-chip", t.label));
    a.appendChild(thumb);
    var body = el("div", "post-body");
    body.appendChild(el("time", "", post.slug ? fmtDate(post.date) + " · " + readMins(post.body) + " min read" : "Coming soon"));
    body.appendChild(el("h3", "", post.title));
    if (post.excerpt) body.appendChild(el("p", "", post.excerpt));
    body.appendChild(el("span", "post-more", post.slug ? "Read story" : "In the pipeline"));
    a.appendChild(body);
    return a;
  }
  function comingSoon(key) {
    return (UPCOMING[key] || []).map(function (title) { return { title: title, theme: key, excerpt: "" }; });
  }

  /* ---------- data ---------- */
  function loadPosts() {
    return fetch("content/blog.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        return (data && data.posts || []).filter(function (p) { return p && p.title && p.slug && !p.draft; })
          .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      })
      .catch(function () { return []; });
  }

  /* ---------- home page teaser ---------- */
  function renderHome(posts) {
    var items = posts.slice(0, posts.length >= 4 ? 4 : 2);
    homeBox.classList.toggle("single", items.length === 1);
    var section = homeBox.closest("section");
    if (section) section.hidden = !items.length;
    homeBox.innerHTML = "";
    var nodes = items.map(function (p, i) { return card(p, i); });
    nodes.forEach(function (n) { homeBox.appendChild(n); });
    reveal(nodes);
  }

  /* ---------- journal page: theme switching ---------- */
  var current = "all", allPosts = [];
  function applyTheme(key, animate) {
    current = THEMES[key] ? key : "all";
    var t = THEMES[current];
    document.body.setAttribute("data-theme", current);
    var title = document.getElementById("jhTitle"), tag = document.getElementById("jhTag"), icon = document.getElementById("jhIcon");
    if (title) title.innerHTML = t.title;
    if (tag) tag.textContent = t.tag;
    if (icon) {
      icon.innerHTML = window.CroporaIcons ? CroporaIcons.svg(t.icon) : "";
      if (animate && !reduce) { icon.classList.remove("spin3d"); void icon.offsetWidth; icon.classList.add("spin3d"); }
    }
    var hero = document.getElementById("journalHero");
    if (hero && animate && !reduce) { hero.classList.remove("swap"); void hero.offsetWidth; hero.classList.add("swap"); }
    Array.prototype.forEach.call(document.querySelectorAll("#themeTabs button"), function (b) {
      var on = b.getAttribute("data-key") === current;
      b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on));
    });
  }
  function renderList() {
    var list = current === "all" ? allPosts : allPosts.filter(function (p) { return themeOf(p.theme) === current; });
    var featured = document.getElementById("featured");
    listBox.innerHTML = "";
    if (featured) featured.innerHTML = "";
    var rest = list.slice();
    var feat = list.filter(function (p) { return p.featured; })[0] || (current === "all" ? null : list[0]);
    if (feat && featured) {
      rest = list.filter(function (p) { return p !== feat; });
      var big = card(feat, 0, { big: true });
      featured.appendChild(big); reveal([big]);
    }
    if (!list.length) {
      var keys = current === "all" ? ORDER.slice(1) : [current];
      keys.forEach(function (k) { rest = rest.concat(comingSoon(k)); });
    }
    var nodes = rest.map(function (p, i) { return card(p, i); });
    nodes.forEach(function (n) { listBox.appendChild(n); });
    reveal(nodes);
    var empty = document.getElementById("themeEmpty");
    if (empty) empty.hidden = !!list.length;
  }
  function buildTabs() {
    var bar = document.getElementById("themeTabs");
    if (!bar) return;
    bar.innerHTML = "";
    ORDER.forEach(function (k) {
      var count = k === "all" ? allPosts.length : allPosts.filter(function (p) { return themeOf(p.theme) === k; }).length;
      var b = el("button");
      b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("data-key", k); b.setAttribute("data-theme", k);
      var tic = el("span", "tab-ico"); tic.setAttribute("aria-hidden", "true"); tic.innerHTML = window.CroporaIcons ? CroporaIcons.svg(THEMES[k].icon) : ""; b.appendChild(tic);
      b.appendChild(document.createTextNode(THEMES[k].label));
      b.appendChild(el("small", "", String(count)));
      b.addEventListener("click", function () {
        applyTheme(k, true); renderList();
        var url = new URL(location.href);
        if (k === "all") url.searchParams.delete("theme"); else url.searchParams.set("theme", k);
        history.replaceState(null, "", url);
      });
      bar.appendChild(b);
    });
  }

  /* ---------- single post view ---------- */
  function renderPost(post) {
    var key = themeOf(post.theme), t = THEMES[key];
    document.getElementById("journalList").hidden = true;
    postBox.hidden = false;
    applyTheme(key, false);
    document.title = post.title + " | Cropora Spice Journal";
    var tl = document.getElementById("jhTitle"), tg = document.getElementById("jhTag");
    var crumbs = document.getElementById("jhCrumb");
    if (crumbs) { crumbs.hidden = false; crumbs.querySelector("a.theme-link").textContent = t.label; crumbs.querySelector("a.theme-link").href = "blog.html?theme=" + key; }
    if (tl) tl.textContent = post.title;
    if (tg) tg.textContent = fmtDate(post.date) + " · " + readMins(post.body) + " min read · " + (post.author || "Cropora");

    var art = document.getElementById("postArticle");
    art.innerHTML = "";
    var cover = safeSrc(post.cover);
    if (cover) { var fig = el("figure", "post-cover reveal-3d"); var img = el("img"); img.src = cover; img.alt = ""; fig.appendChild(img); art.appendChild(fig); }
    var body = el("div", "prose reveal");
    body.innerHTML = renderMarkdown(post.body);
    art.appendChild(body);

    var share = document.getElementById("postShare");
    if (share) share.href = "https://wa.me/?text=" + encodeURIComponent(post.title + " — " + location.href);

    var more = allPosts.filter(function (p) { return p !== post && themeOf(p.theme) === key; }).slice(0, 3);
    if (more.length < 3) more = more.concat(allPosts.filter(function (p) { return p !== post && more.indexOf(p) < 0; }).slice(0, 3 - more.length));
    var moreBox = document.getElementById("postMore");
    moreBox.innerHTML = "";
    var nodes = more.map(function (p, i) { return card(p, i); });
    nodes.forEach(function (n) { moreBox.appendChild(n); });
    document.getElementById("postMoreWrap").hidden = !nodes.length;
    reveal([art.firstChild, body].concat(nodes).filter(Boolean));
  }

  /* ---------- boot ---------- */
  loadPosts().then(function (posts) {
    allPosts = posts;
    if (homeBox) renderHome(posts);
    if (!listBox) return;
    var params = new URLSearchParams(location.search);
    var slug = params.get("post");
    if (slug) {
      var post = posts.filter(function (p) { return p.slug === slug; })[0];
      if (post) { renderPost(post); return; }
    }
    buildTabs();
    applyTheme(params.get("theme") || "all", false);
    renderList();
  });
})();
