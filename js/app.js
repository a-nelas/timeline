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
  var state = { hidden: {}, query: "", selected: null, matchList: [], matchIndex: -1 };

  /* ---------------------------------------------------------------- */
  /* Timeline                                                          */
  /* ---------------------------------------------------------------- */
  var hashTimer = null;
  var space = new Space($("space"));
  var lastCenterPx = null;
  var nowEl = $("now");

  // The year at the centre: a large number with a small BC/AD beside it.
  var nowNum = document.createElement("span"), nowEra = document.createElement("span");
  nowNum.className = "now-num"; nowEra.className = "now-era";
  nowEl.appendChild(nowNum); nowEl.appendChild(nowEra);
  function updateNow(center) {
    var a = Math.floor(center);
    nowNum.textContent = a <= 0 ? 1 - a : a;
    nowEra.textContent = a <= 0 ? I18N.t("bc") : a < 1000 ? I18N.t("ad") : "";
    // English writes "AD 15" but "15 BC"; Portuguese puts both after the number.
    nowEl.classList.toggle("era-first", I18N.lang === "en" && a > 0);
  }

  // The dot at the centre of the bar breathes gently, and pulses when the centre passes a key date.
  var nowDot = $("now-dot"), lastPulse = 0;
  function pulseDot() {
    var t = performance.now();
    if (t - lastPulse < 260) return;
    lastPulse = t;
    nowDot.classList.remove("pulse");
    void nowDot.offsetWidth;           // restart the animation
    nowDot.classList.add("pulse");
  }

  var tl = new Timeline($("timeline"), data, {
    // Clicking an event centres it on the bar and opens its details.
    onSelect: function (ev) {
      select(ev ? ev.id : null);
      if (ev) tl.animateTo(ev.end !== undefined ? (ev.x0 + ev.x1) / 2 : ev.x0, tl.ppy, 650);
    },
    onKeyDate: pulseDot,
    onViewChange: function (center, ppy) {
      // Moving through time spins the black hole's disk.
      var px = center * ppy;
      if (lastCenterPx !== null && space.gl) {
        var d = px - lastCenterPx;
        if (Math.abs(d) < 4000) space.spin(d);
      }
      lastCenterPx = px;
      updateNow(center);
      scheduleHash();
    },
    ariaLabel: function () { return I18N.t("title"); }
  });

  // Keep the events clear of the controls at the top and bottom.
  function updatePads() {
    var H = window.innerHeight;
    var chips = $("chips").getBoundingClientRect();
    var controls = $("controls").getBoundingClientRect();
    var topEdge = Math.max(controls.top < H / 2 ? controls.bottom : 8, nowEl.getBoundingClientRect().bottom);
    var bottomEdge = Math.min(chips.top, controls.top > H / 2 ? controls.top : H);
    tl.setPads(Math.round(topEdge + 12), Math.round(H - bottomEdge + 12));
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
      var dot = document.createElement("span");
      dot.className = "dot";
      b.appendChild(dot);
      b.appendChild(document.createTextNode(c.name[I18N.lang]));
      // Fly to the stretch of time this category covers.
      b.addEventListener("click", function () {
        var a = Infinity, z = -Infinity;
        data.events.forEach(function (ev) {
          if (ev.cat !== c.id) return;
          a = Math.min(a, ev.x0);
          z = Math.max(z, ev.end !== undefined ? ev.x1 : ev.x0);
        });
        if (!isFinite(a)) return;
        var span = Math.max(z - a, 8);
        tl.animateTo((a + z) / 2, tl.width / (span * 1.12), 900);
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
      select(ev.id);
      tl.focusEvent(ev);
    } else if (e.key === "Escape") {
      searchInput.value = ""; state.query = ""; runSearch();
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
    tl.focusEvent(ev);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.selected && !$("about").open && document.activeElement !== searchInput) select(null);
  });

  /* ---------------------------------------------------------------- */
  /* About                                                             */
  /* ---------------------------------------------------------------- */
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
  updatePads();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { tl.relabel(); updatePads(); });

  window.APP = { timeline: tl, data: data, select: select };
})();
