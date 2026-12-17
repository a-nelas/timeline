(function () {
  "use strict";

  var data = window.TIMELINE;
  var catById = {};
  data.categories.forEach(function (c) { catById[c.id] = c; });

  function astro(y) { return y < 0 ? y + 1 : y; }

  // Prepare positions (astronomical years with a fractional part).
  data.events.forEach(function (ev) {
    ev.astro = astro(ev.y);
    var frac = ev.m ? ((ev.m - 1) + (ev.d ? (ev.d - 1) / 31 : 0.5)) / 12 : 0.5;
    ev.x0 = ev.astro + frac;
    if (ev.end !== undefined) {
      ev.endAstro = astro(ev.end);
      ev.x1 = ev.endAstro + 0.5;
    }
  });
  data.events.sort(function (a, b) { return a.x0 - b.x0; });
  var eventById = {};
  data.events.forEach(function (ev) { eventById[ev.id] = ev; });

  var $ = function (id) { return document.getElementById(id); };
  var state = { view: "timeline", hidden: {}, query: "", selected: null, matchList: [], matchIndex: -1 };

  /* ---------------------------------------------------------------- */
  /* Timeline                                                          */
  /* ---------------------------------------------------------------- */
  var hashTimer = null;
  var earth = new Earth($("earth"), "img/");
  var lastCenterPx = null;
  var nowEl = $("now");

  function updateNow(center) {
    nowEl.textContent = I18N.formatYear(Math.floor(center));
  }

  var tl = new Timeline($("timeline"), data, {
    onSelect: function (ev) { select(ev ? ev.id : null); },
    onViewChange: function (center, ppy) {
      // Moving through time turns the globe.
      var px = center * ppy;
      if (lastCenterPx !== null && earth.gl) {
        var d = px - lastCenterPx;
        if (Math.abs(d) < 4000) earth.spin(d);
      }
      lastCenterPx = px;
      updateNow(center);
      scheduleHash();
    },
    ariaLabel: function () { return I18N.t("title"); }
  });

  // Keep the lanes clear of the glass panels at the top and bottom.
  function updatePads() {
    var H = window.innerHeight;
    var intro = $("intro").getBoundingClientRect();
    var chips = $("chips").getBoundingClientRect();
    var controls = $("controls").getBoundingClientRect();
    var bottomEdge = Math.min(chips.top, controls.top > H / 2 ? controls.top : H);
    tl.setPads(Math.round(intro.bottom + 12), Math.round(H - bottomEdge + 12));
  }
  window.addEventListener("resize", updatePads);

  /* ---------------------------------------------------------------- */
  /* Language                                                          */
  /* ---------------------------------------------------------------- */
  function applyLang() {
    var lang = I18N.lang;
    document.documentElement.lang = lang;
    document.title = I18N.t("title");
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = I18N.t(el.getAttribute("data-i18n")); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(function (el) { el.placeholder = I18N.t(el.getAttribute("data-i18n-placeholder")); });
    document.querySelectorAll("[data-i18n-title]").forEach(function (el) {
      var t = I18N.t(el.getAttribute("data-i18n-title"));
      el.title = t; el.setAttribute("aria-label", t);
    });
    document.querySelectorAll("[data-i18n-label]").forEach(function (el) { el.setAttribute("aria-label", I18N.t(el.getAttribute("data-i18n-label"))); });
    document.querySelectorAll("[data-lang]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lang") === lang);
      b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang);
    });
    $("about-body").innerHTML = I18N.t("aboutHtml");
    data.events.forEach(function (ev) { ev.shortDate = I18N.formatDate(ev, false); });
    buildChips();
    runSearch();
    tl.relabel();
    updateNow(tl.center());
    updatePads();
    if (state.view === "list") buildList();
    if (state.selected) showDetail(eventById[state.selected]);
  }

  document.querySelectorAll("[data-lang]").forEach(function (b) {
    b.addEventListener("click", function () {
      I18N.set(b.getAttribute("data-lang"));
      applyLang();
      scheduleHash();
    });
  });

  /* ---------------------------------------------------------------- */
  /* Category chips                                                    */
  /* ---------------------------------------------------------------- */
  function buildChips() {
    var nav = $("chips");
    nav.innerHTML = "";
    data.categories.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.style.setProperty("--c", c.color);
      b.setAttribute("aria-pressed", !state.hidden[c.id]);
      var dot = document.createElement("span");
      dot.className = "dot";
      b.appendChild(dot);
      b.appendChild(document.createTextNode(c.name[I18N.lang]));
      b.addEventListener("click", function () {
        var visible = data.categories.filter(function (x) { return !state.hidden[x.id]; });
        if (!state.hidden[c.id] && visible.length === 1) return; // keep at least one lane
        state.hidden[c.id] = !state.hidden[c.id];
        b.setAttribute("aria-pressed", !state.hidden[c.id]);
        tl.setHidden(state.hidden);
        runSearch();
        if (state.view === "list") buildList();
      });
      nav.appendChild(b);
    });
  }

  /* ---------------------------------------------------------------- */
  /* Search                                                            */
  /* ---------------------------------------------------------------- */
  function norm(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function runSearch() {
    var q = norm(state.query.trim());
    var count = $("search-count");
    if (!q) {
      state.matchList = []; state.matchIndex = -1;
      tl.setMatches(null);
      count.textContent = "";
      return;
    }
    var lang = I18N.lang;
    var terms = q.split(/\s+/);
    var list = data.events.filter(function (ev) {
      if (state.hidden[ev.cat]) return false;
      var hay = norm(ev.title[lang] + " " + ev.desc[lang] + " " + ev.shortDate + " " + I18N.translateRef(ev.ref, lang));
      return terms.every(function (t) { return hay.indexOf(t) >= 0; });
    });
    state.matchList = list;
    state.matchIndex = -1;
    tl.setMatches(new Set(list.map(function (ev) { return ev.id; })));
    count.textContent = list.length ? I18N.t("results").replace("{n}", list.length) : I18N.t("noResults").replace(/\.$/, "");
  }

  var searchInput = $("search");
  var searchTimer = null;
  searchInput.addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.query = searchInput.value;
      runSearch();
      if (state.view === "list") buildList();
    }, 120);
  });
  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      state.query = searchInput.value;
      runSearch.call(null);
      if (!state.matchList.length) return;
      state.matchIndex = (state.matchIndex + 1) % state.matchList.length;
      var ev = state.matchList[state.matchIndex];
      if (state.view === "list") { setView("timeline"); }
      select(ev.id);
      tl.focusEvent(ev);
    } else if (e.key === "Escape") {
      searchInput.value = ""; state.query = ""; runSearch();
      if (state.view === "list") buildList();
    }
  });

  /* ---------------------------------------------------------------- */
  /* Detail panel                                                      */
  /* ---------------------------------------------------------------- */
  function showDetail(ev) {
    var panel = $("detail");
    if (!ev) { panel.hidden = true; return; }
    var lang = I18N.lang, cat = catById[ev.cat];
    var catEl = $("detail-cat");
    catEl.innerHTML = "";
    var dot = document.createElement("span");
    dot.className = "dot"; dot.style.background = cat.color;
    catEl.appendChild(dot);
    catEl.appendChild(document.createTextNode(cat.name[lang]));
    $("detail-title").textContent = ev.title[lang];
    $("detail-date").textContent = I18N.formatDate(ev, true);
    $("detail-desc").textContent = ev.desc[lang];
    var ref = I18N.translateRef(ev.ref, lang);
    var refEl = $("detail-ref");
    refEl.innerHTML = "";
    if (ref) {
      var b = document.createElement("b");
      b.textContent = I18N.t("reference") + ": ";
      refEl.appendChild(b);
      refEl.appendChild(document.createTextNode(ref));
    }
    refEl.hidden = !ref;
    panel.hidden = false;
  }

  function select(id) {
    state.selected = id;
    tl.setSelected(id);
    showDetail(id ? eventById[id] : null);
    scheduleHash();
  }

  $("detail-close").addEventListener("click", function () { select(null); });
  $("detail-show").addEventListener("click", function () {
    var ev = eventById[state.selected];
    if (!ev) return;
    setView("timeline");
    tl.focusEvent(ev);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.selected && !$("about").open && document.activeElement !== searchInput) select(null);
  });

  /* ---------------------------------------------------------------- */
  /* List view                                                         */
  /* ---------------------------------------------------------------- */
  function eraOf(ev) {
    for (var i = data.eras.length - 1; i >= 0; i--) {
      if (ev.x0 >= astro(data.eras[i].start)) return i;
    }
    return 0;
  }

  function buildList() {
    var root = $("list-body");
    root.innerHTML = "";
    var inner = document.createElement("div");
    inner.className = "list-inner";
    root.appendChild(inner);
    var lang = I18N.lang;
    var matchSet = state.query.trim() ? new Set(state.matchList.map(function (e) { return e.id; })) : null;
    var groups = {};
    data.events.forEach(function (ev) {
      if (state.hidden[ev.cat]) return;
      if (matchSet && !matchSet.has(ev.id)) return;
      var i = eraOf(ev);
      (groups[i] = groups[i] || []).push(ev);
    });
    var any = false;
    data.eras.forEach(function (era, i) {
      var evs = groups[i];
      if (!evs) return;
      any = true;
      var sec = document.createElement("section");
      sec.className = "list-era";
      var h = document.createElement("h2");
      h.textContent = era.name[lang];
      var small = document.createElement("small");
      small.textContent = I18N.formatYear(astro(era.start)) + " – " + I18N.formatYear(astro(era.end));
      h.appendChild(small);
      sec.appendChild(h);
      evs.forEach(function (ev) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "list-item";
        var d = document.createElement("span");
        d.className = "list-date";
        d.textContent = I18N.formatDate(ev, false);
        var body = document.createElement("span");
        var t = document.createElement("span");
        t.className = "list-title";
        var dot = document.createElement("span");
        dot.className = "dot"; dot.style.background = catById[ev.cat].color;
        t.appendChild(dot);
        t.appendChild(document.createTextNode(ev.title[lang]));
        var desc = document.createElement("span");
        desc.className = "list-desc";
        desc.textContent = ev.desc[lang];
        body.appendChild(t); body.appendChild(desc);
        b.appendChild(d); b.appendChild(body);
        b.addEventListener("click", function () { select(ev.id); });
        sec.appendChild(b);
      });
      inner.appendChild(sec);
    });
    if (!any) {
      var p = document.createElement("p");
      p.className = "list-empty";
      p.textContent = I18N.t("noResults");
      inner.appendChild(p);
    }
  }

  function setView(v) {
    state.view = v;
    $("list-view").hidden = v !== "list";
    $("list-btn").setAttribute("aria-pressed", v === "list");
    document.body.classList.toggle("list-mode", v === "list");
    if (v === "list") buildList();
    scheduleHash();
  }
  $("list-btn").addEventListener("click", function () { setView(state.view === "list" ? "timeline" : "list"); });
  $("list-close").addEventListener("click", function () { setView("timeline"); });

  /* ---------------------------------------------------------------- */
  /* Zoom buttons, about                                               */
  /* ---------------------------------------------------------------- */
  $("zoom-in").addEventListener("click", function () { tl.zoomBy(2); });
  $("zoom-out").addEventListener("click", function () { tl.zoomBy(0.5); });
  $("zoom-fit").addEventListener("click", function () { tl.fit(true); });
  $("about-btn").addEventListener("click", function () { $("about").showModal(); });

  /* ---------------------------------------------------------------- */
  /* URL hash                                                          */
  /* ---------------------------------------------------------------- */
  function scheduleHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(writeHash, 250);
  }
  function writeHash() {
    var parts = [
      "c=" + tl.center().toFixed(tl.ppy > 50 ? 2 : 1),
      "z=" + (+tl.ppy.toPrecision(3)),
      "lang=" + I18N.lang
    ];
    if (state.selected) parts.push("e=" + encodeURIComponent(state.selected));
    if (state.view === "list") parts.push("v=list");
    history.replaceState(null, "", "#" + parts.join("&"));
  }
  function readHash() {
    var h = {};
    location.hash.replace(/^#/, "").split("&").forEach(function (p) {
      var i = p.indexOf("=");
      if (i > 0) h[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
    });
    return h;
  }

  /* ---------------------------------------------------------------- */
  /* Start                                                             */
  /* ---------------------------------------------------------------- */
  var h = readHash();
  if (h.lang === "en" || h.lang === "pt") I18N.set(h.lang);
  applyLang();
  var c = parseFloat(h.c), z = parseFloat(h.z);
  if (isFinite(c) && isFinite(z) && z > 0) tl.setView(c, z);
  if (h.e && eventById[h.e]) select(h.e);
  if (h.v === "list") setView("list");
  updatePads();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { tl.relabel(); updatePads(); });

  window.APP = { timeline: tl, data: data, select: select, setView: setView };
})();
