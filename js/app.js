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

  var searchInput = $("search"), results = $("search-results");

  function runSearch() {
    state.query = searchInput.value;
    var q = norm(state.query.trim());
    var count = $("search-count");
    state.matchIndex = -1;
    if (!q) {
      state.matchList = [];
      tl.setMatches(null);
      count.textContent = "";
      drawResults();
      return;
    }
    var lang = I18N.lang;
    var terms = q.split(/\s+/);
    function has(text) { return terms.every(function (t) { return text.indexOf(t) >= 0; }); }
    // Events matched by name come first, then those matched by description, date or reference.
    var byTitle = [], byText = [];
    data.events.forEach(function (ev) {
      if (state.hidden[ev.cat]) return;
      var title = norm(ev.title[lang]);
      if (has(title)) byTitle.push(ev);
      else if (has(title + " " + norm(ev.desc[lang] + " " + ev.shortDate + " " + I18N.translateRef(ev.ref, lang)))) byText.push(ev);
    });
    var list = state.matchList = byTitle.concat(byText);
    tl.setMatches(new Set(list.map(function (ev) { return ev.id; })));
    count.textContent = list.length ? I18N.t("results").replace("{n}", list.length) : I18N.t("noResults").replace(/\.$/, "");
    drawResults();
  }

  // The list of matches, open only while the search box is in use.
  function drawResults() {
    results.innerHTML = "";
    state.matchList.forEach(function (ev, i) {
      var li = document.createElement("li");
      li.id = "match-" + i;
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", "false");
      var dot = document.createElement("span"), name = document.createElement("span"), date = document.createElement("span");
      dot.className = "dot"; dot.style.background = catById[ev.cat].color;
      name.className = "match-name"; name.textContent = ev.title[I18N.lang];
      date.className = "match-date"; date.textContent = ev.shortDate;
      li.appendChild(dot); li.appendChild(name); li.appendChild(date);
      li.addEventListener("click", function () { pick(ev); });
      results.appendChild(li);
    });
    results.scrollTop = 0;
    searchInput.removeAttribute("aria-activedescendant");
    showResults(document.activeElement === searchInput);
  }
  function showResults(open) {
    open = open && state.matchList.length > 0;
    results.hidden = !open;
    searchInput.setAttribute("aria-expanded", String(open));
  }
  function highlight(i) {
    var n = state.matchList.length;
    if (!n) return;
    var old = results.children[state.matchIndex];
    if (old) old.setAttribute("aria-selected", "false");
    state.matchIndex = (i + n) % n;
    var li = results.children[state.matchIndex];
    li.setAttribute("aria-selected", "true");
    li.scrollIntoView({ block: "nearest" });
    searchInput.setAttribute("aria-activedescendant", li.id);
  }
  function pick(ev) {
    searchInput.blur();                // closes the list; the text stays for next time
    select(ev.id);
    tl.focusEvent(ev);
  }

  searchInput.addEventListener("input", runSearch);
  searchInput.addEventListener("focus", function () { showResults(true); });
  searchInput.addEventListener("blur", function () { showResults(false); });
  searchInput.addEventListener("keydown", function (e) {
    if (e.isComposing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      var ev = state.matchList[Math.max(0, state.matchIndex)];
      if (ev) pick(ev);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      highlight(state.matchIndex + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlight(state.matchIndex < 0 ? -1 : state.matchIndex - 1);
    } else if (e.key === "Escape") {
      searchInput.value = ""; runSearch();
    }
  });
  // Pressing on the list keeps the cursor in the box; pressing anywhere else leaves it.
  results.addEventListener("mousedown", function (e) { e.preventDefault(); });
  document.addEventListener("pointerdown", function (e) {
    if (document.activeElement === searchInput && !$("search-box").contains(e.target)) searchInput.blur();
  });

  // Typing anywhere starts a search. The key isn't cancelled, so the browser types it into the
  // box itself, accents included. 0, + and - stay with the timeline's zoom keys.
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || $("about").open) return;
    if (document.activeElement === searchInput) return;
    if (e.key !== "Dead" && !/^[\p{L}1-9]$/u.test(e.key)) return;
    searchInput.focus();
    searchInput.select();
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
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || $("about").open || document.activeElement === searchInput) return;
    if (state.selected) select(null);
    else if (state.query) { searchInput.value = ""; runSearch(); }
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
