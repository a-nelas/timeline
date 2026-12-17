/*
 * Canvas timeline drawn across the black hole. One horizontal bar through the middle of the screen.
 * Events sit right next to the bar: the most important takes the row just above it, the next
 * one that overlaps it in time goes just below, the next above that, and so on. Rows stack
 * outwards only where events are contemporaries.
 * Positions are astronomical years (1 BC = 0) with a fractional part for months/days.
 */
(function () {
  "use strict";

  var MIN_YEAR = -4003 - 80;
  var MAX_YEAR = 2027 + 60;
  var MAX_PPY = 600;
  var ROW_H = 22;
  var FIRST_UP = 17, FIRST_DOWN = 40;   // distance from the bar to the nearest row above / below
  var TICK_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  var SANS = '"Instrument Sans", "Segoe UI", system-ui, sans-serif';
  var C = {
    text: "#F2F5FA", muted: "rgba(214,224,238,0.72)", faint: "rgba(214,224,238,0.42)",
    sun: "#FFD69A", axisGlow: "rgba(140,196,255,0.9)", grid: "rgba(200,220,255,0.06)",
    shadow: "rgba(0,3,12,0.92)"
  };

  // "#RRGGBB" with an alpha, as rgba().
  function withAlpha(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function Timeline(container, data, callbacks) {
    this.container = container;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "tl-canvas";
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute("role", "img");
    container.appendChild(this.canvas);
    this.tooltip = document.createElement("div");
    this.tooltip.className = "tl-tooltip";
    this.tooltip.hidden = true;
    container.appendChild(this.tooltip);

    this.ctx = this.canvas.getContext("2d");
    this.data = data;
    this.cb = callbacks || {};
    this.hidden = {};
    this.matches = null;
    this.selected = null;
    this.hits = [];
    this.textCache = {};
    this.left = MIN_YEAR;
    this.ppy = 0.2;
    this.width = 0; this.height = 0;
    this.padTop = 120; this.padBottom = 90;
    this.pointers = {};
    this.anim = null;
    this.coast = null;

    this.resize();
    this.home(false);
    this.bind();
  }

  var P = Timeline.prototype;

  /* ------------------------------------------------------------------ */
  /* Geometry                                                            */
  /* ------------------------------------------------------------------ */
  P.setPads = function (top, bottom) {
    this.padTop = top; this.padBottom = bottom;
    this.render();
  };

  P.resize = function () {
    var r = this.container.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var oldCenter = this.width ? this.center() : null;
    var wasFitted = this.width && this.ppy <= this.minPpy() * 1.0001;
    this.width = Math.max(200, r.width);
    this.height = Math.max(200, r.height);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.canvas.style.width = this.width + "px";
    this.canvas.style.height = this.height + "px";
    if (wasFitted) {
      this.ppy = this.minPpy();
      this.left = MIN_YEAR;
    } else if (oldCenter !== null) {
      this.left = oldCenter - this.width / 2 / this.ppy;
    }
    this.clampView();
    this.render();
  };

  P.minPpy = function () { return this.width / (MAX_YEAR - MIN_YEAR); };

  P.clampView = function () {
    this.ppy = clamp(this.ppy, this.minPpy(), MAX_PPY);
    var visible = this.width / this.ppy;
    this.left = clamp(this.left, MIN_YEAR, Math.max(MIN_YEAR, MAX_YEAR - visible));
  };

  P.x = function (year) { return (year - this.left) * this.ppy; };
  P.yearAt = function (px) { return this.left + px / this.ppy; };
  P.center = function () { return this.left + this.width / 2 / this.ppy; };

  P.setView = function (center, ppy) {
    this.ppy = clamp(ppy, this.minPpy(), MAX_PPY);
    this.left = center - this.width / 2 / this.ppy;
    this.clampView();
    this.render();
    this.changed();
  };

  P.stopMotion = function () {
    if (this.anim) { cancelAnimationFrame(this.anim); this.anim = null; }
    if (this.coast) { cancelAnimationFrame(this.coast); this.coast = null; }
  };

  P.zoomAt = function (px, factor) {
    var year = this.yearAt(px);
    this.ppy = clamp(this.ppy * factor, this.minPpy(), MAX_PPY);
    this.left = year - px / this.ppy;
    this.clampView();
    this.render();
    this.changed();
  };

  P.panBy = function (px) {
    this.left += px / this.ppy;
    this.clampView();
    this.render();
    this.changed();
  };

  P.animateTo = function (center, ppy, duration) {
    var self = this;
    ppy = clamp(ppy, this.minPpy(), MAX_PPY);
    var c0 = this.center(), z0 = Math.log(this.ppy), z1 = Math.log(ppy);
    var t0 = performance.now();
    duration = duration || 550;
    this.stopMotion();
    function step(now) {
      var t = clamp((now - t0) / duration, 0, 1), k = ease(t);
      var z = Math.exp(z0 + (z1 - z0) * k);
      var c = c0 + (center - c0) * k;
      self.ppy = z;
      self.left = c - self.width / 2 / z;
      self.clampView();
      self.render();
      self.changed();
      if (t < 1) self.anim = requestAnimationFrame(step);
      else self.anim = null;
    }
    this.anim = requestAnimationFrame(step);
  };

  P.fit = function (animate) {
    var ppy = this.minPpy();
    var center = (MIN_YEAR + MAX_YEAR) / 2;
    if (animate) this.animateTo(center, ppy); else this.setView(center, ppy);
  };

  // The opening view: the life of Jesus, from just before His birth to Stephen (AD 34).
  P.home = function (animate) {
    var a = -6, b = 37;                       // astronomical years: 7 BC to AD 37
    var ppy = this.width / (b - a);
    var center = (a + b) / 2;
    if (animate) this.animateTo(center, ppy); else this.setView(center, ppy);
  };

  P.zoomBy = function (factor) { this.animateTo(this.center(), this.ppy * factor, 320); };

  P.focusEvent = function (ev) {
    var ppy, center;
    if (ev.end !== undefined) {
      ppy = this.width / ((ev.x1 - ev.x0) * 1.4 + 2);
      center = (ev.x0 + ev.x1) / 2;
    } else {
      ppy = Math.max(this.ppy, this.width / 90);
      center = ev.x0;
    }
    this.animateTo(center, ppy, 750);
  };

  P.changed = function () {
    if (this.width) this.kick();
    if (this.cb.onViewChange) this.cb.onViewChange(this.center(), this.ppy);
  };

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */
  P.setHidden = function (hidden) { this.hidden = hidden; this.render(); };
  P.setMatches = function (set) { this.matches = set; this.render(); };
  P.setSelected = function (id) { this.selected = id; this.render(); };
  P.relabel = function () { this.textCache = {}; this.render(); };

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */
  P.render = function () {
    if (this.raf) return;
    var self = this;
    this.raf = requestAnimationFrame(function () { self.raf = null; self.draw(); });
  };

  P.measure = function (text, font) {
    var key = font + "|" + text;
    var w = this.textCache[key];
    if (w === undefined) {
      this.ctx.font = font;
      w = this.textCache[key] = this.ctx.measureText(text).width;
    }
    return w;
  };

  P.axisY = function () { return Math.round(this.height / 2); };

  P.draw = function () {
    var ctx = this.ctx, W = this.width, H = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    this.hits = [];
    var ay = this.axisY();
    this.drawAxis(this.ticks(), ay);
    this.drawEvents(ay);
    this.canvas.setAttribute("aria-label", this.cb.ariaLabel ? this.cb.ariaLabel() : "Timeline");
  };

  P.ticks = function () {
    var step = TICK_STEPS[TICK_STEPS.length - 1];
    for (var i = 0; i < TICK_STEPS.length; i++) {
      if (TICK_STEPS[i] * this.ppy >= 90) { step = TICK_STEPS[i]; break; }
    }
    var a0 = this.yearAt(0), a1 = this.yearAt(this.width);
    var h0 = a0 <= 0 ? a0 - 1 : a0, h1 = a1 <= 0 ? a1 - 1 : a1;
    var out = [];
    for (var k = Math.floor(h0 / step) - 1; k <= Math.ceil(h1 / step) + 1; k++) {
      var h = k * step, astro;
      if (h === 0) { if (step === 1) continue; astro = 1; }
      else astro = h < 0 ? h + 1 : h;
      out.push({ astro: astro, x: this.x(astro) });
    }
    var minor = [];
    var minorStep = step >= 10 ? step / (step % 5 === 0 ? 5 : 2) : step === 5 ? 1 : 0;
    if (minorStep) {
      for (var m = Math.floor(h0 / minorStep) - 1; m <= Math.ceil(h1 / minorStep) + 1; m++) {
        var mh = m * minorStep;
        if (mh === 0) continue;
        minor.push(this.x(mh < 0 ? mh + 1 : mh));
      }
    }
    var months = [];
    if (this.ppy >= 60) {
      for (var y = Math.floor(a0); y <= Math.ceil(a1); y++) {
        for (var mo = 0; mo < 12; mo++) months.push({ x: this.x(y + mo / 12), m: mo });
      }
    }
    return { major: out, minor: minor, months: months };
  };

  P.drawAxis = function (ticks, ay) {
    var ctx = this.ctx, W = this.width, self = this;
    var lang = I18N.lang;

    // The line itself: one coloured segment per era, split by small gaps and fading
    // towards the screen edges. Era names are shown on hover instead of on the bar.
    ctx.save();
    var catColor = {};
    this.data.categories.forEach(function (c) { catColor[c.id] = c.color; });
    // A dark bed under the bar keeps the colours and the gaps legible over the bright disk.
    ctx.fillStyle = "rgba(0,2,10,0.6)";
    ctx.fillRect(0, ay - 3.5, W, 7);
    this.data.eras.forEach(function (era, i) {
      var a = era.start < 0 ? era.start + 1 : era.start;
      var b = era.end < 0 ? era.end + 1 : era.end;
      var x0 = self.x(a), x1 = self.x(b);
      if (x1 < 0 || x0 > W) return;
      var g = x1 - x0 > 8 ? 2 : 0;
      var l = Math.max(x0 + g, -10), r = Math.min(x1 - g, W + 10);
      var col = catColor[era.cat] || C.text;
      var grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, withAlpha(col, 0.3));
      grad.addColorStop(0.28, col);
      grad.addColorStop(0.72, col);
      grad.addColorStop(1, withAlpha(col, 0.3));
      ctx.fillStyle = grad;
      ctx.shadowColor = withAlpha(col, 0.6);
      ctx.shadowBlur = 8;
      ctx.fillRect(l, ay - 2, r - l, 4);
    });
    ctx.restore();

    this.drawNowDot(W / 2, ay);

    // Year labels just below the line
    ctx.save();
    ctx.shadowColor = C.shadow; ctx.shadowBlur = 5;
    ctx.font = "500 12.5px " + SANS;
    ctx.fillStyle = C.muted;
    ctx.textBaseline = "alphabetic";
    var lastRight = -Infinity;
    ticks.major.forEach(function (t) {
      if (t.x < 0 || t.x > W) return;
      var label = I18N.formatYear(t.astro);
      var lw = self.measure(label, ctx.font);
      var lx = clamp(t.x - lw / 2, 4, W - lw - 4);
      if (lx < lastRight + 10) return;  // no room on narrow screens: skip this label
      lastRight = lx + lw;
      haloText(ctx, label, lx, ay + 20);
    });
    if (this.ppy >= 420) {
      ctx.font = "400 11.5px " + SANS;
      ctx.fillStyle = C.muted;
      var names = I18N.t("monthsShort");
      ticks.months.forEach(function (t) { if (t.m) haloText(ctx, names[t.m], t.x - self.measure(names[t.m], ctx.font) / 2, ay + 20); });
    }
    ctx.restore();
  };

  // Each prophetic period gets a fixed row, worked out once from the dates alone: the most
  // important periods take the top rows, and periods that don't overlap share a row.
  P.prophecySlots = function () {
    if (this._slots) return this._slots;
    var periods = this.data.events.filter(function (ev) { return ev.cat === "prophecy" && ev.end !== undefined; });
    periods.sort(function (a, b) { return a.imp - b.imp || a.x0 - b.x0 || (b.x1 - b.x0) - (a.x1 - a.x0); });
    var rows = [], slot = {};
    periods.forEach(function (ev) {
      for (var r = 0; ; r++) {
        rows[r] = rows[r] || [];
        var clash = rows[r].some(function (o) { return ev.x0 < o.x1 + 20 && ev.x1 + 20 > o.x0; });
        if (!clash) { rows[r].push(ev); slot[ev.id] = r; break; }
      }
    });
    this._slots = { periods: periods, slot: slot, n: rows.length };
    return this._slots;
  };

  P.drawPeriods = function (band, minImp, color) {
    var ctx = this.ctx, W = this.width, self = this, lang = I18N.lang;
    var matches = this.matches, showDates = this.ppy >= 3;
    var occ = {};
    var list = band.slots.periods.filter(function (ev) {
      return ev.imp <= minImp || ev.id === self.selected || (matches && matches.has(ev.id));
    });
    // Bars first, so labels can avoid them.
    list.forEach(function (ev) {
      var r = band.slots.slot[ev.id];
      (occ[r] = occ[r] || []).push([self.x(ev.x0) - 3, self.x(ev.x1) + 3]);
    });
    list.forEach(function (ev) {
      var r = band.slots.slot[ev.id], y = band.top + r * ROW_H;
      var x0 = self.x(ev.x0), x1 = Math.max(self.x(ev.x1), x0 + 4);
      if (x1 < -10 || x0 > W + 10) return;
      var isSel = ev.id === self.selected;
      var alpha = !matches || matches.has(ev.id) ? 1 : 0.16;
      var bh = 16;
      ctx.globalAlpha = alpha * 0.42;
      roundRect(ctx, x0, y - bh / 2, x1 - x0, bh, bh / 2);
      ctx.fillStyle = color; ctx.fill();
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = isSel ? C.sun : color; ctx.lineWidth = isSel ? 2 : 1; ctx.stroke();
      self.hits.push({ ev: ev, x0: x0, x1: x1, y0: y - bh / 2 - 3, y1: y + bh / 2 + 3 });

      // Label inside the bar if it fits, otherwise beside it where the row is clear.
      var titleFont = (ev.imp === 1 ? "600 14px " : ev.imp === 2 ? "500 13px " : "400 12.5px ") + SANS;
      var dateFont = "400 12px " + SANS;
      var title = ev.title[lang], date = showDates ? ev.shortDate : "";
      var tw = self.measure(title, titleFont);
      var lwid = tw + (date ? self.measure(date, dateFont) + 7 : 0);
      var vis0 = Math.max(x0, 0), vis1 = Math.min(x1, W), lx = null;
      var clear = function (a, b) {
        return !occ[r].some(function (o) { return o[0] < b && o[1] > a && !(o[0] === x0 - 3 && o[1] === x1 + 3); });
      };
      if (vis1 - vis0 > lwid + 18) lx = clamp(vis0 + 9, x0 + 9, x1 - lwid - 9);
      else if (x1 + 7 + lwid < W - 4 && clear(x1, x1 + 10 + lwid)) lx = x1 + 7;
      else if (x0 - 7 - lwid > 4 && clear(x0 - 10 - lwid, x0)) lx = x0 - 7 - lwid;
      ctx.globalAlpha = alpha;
      if (lx !== null) {
        occ[r].push([lx - 3, lx + lwid + 3]);
        ctx.save();
        ctx.shadowColor = C.shadow; ctx.shadowBlur = 6;
        ctx.textBaseline = "middle";
        ctx.font = titleFont;
        ctx.fillStyle = isSel ? C.sun : C.text;
        haloText(ctx, title, lx, y + 1);
        if (date) { ctx.font = dateFont; ctx.fillStyle = C.muted; haloText(ctx, date, lx + tw + 7, y + 1); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });
  };

  // The centre of the view: a glowing gold dot on the bar under the year number. While the
  // view moves it flares up, throws a soft streak along the bar and sends out ripples.
  P.drawNowDot = function (cx, cy) {
    var ctx = this.ctx, m = this.motion || 0, t = performance.now() / 1000;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    // Outer glow
    var r = 22 + 22 * m;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, "rgba(255,226,170," + (0.55 + 0.35 * m) + ")");
    g.addColorStop(0.35, "rgba(255,190,110," + (0.18 + 0.22 * m) + ")");
    g.addColorStop(1, "rgba(255,170,80,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    // Streak along the bar, growing with speed
    if (m > 0.02) {
      var len = 30 + 120 * m;
      var sg = ctx.createLinearGradient(cx - len, 0, cx + len, 0);
      sg.addColorStop(0, "rgba(255,214,154,0)");
      sg.addColorStop(0.5, "rgba(255,236,200," + (0.7 * m) + ")");
      sg.addColorStop(1, "rgba(255,214,154,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(cx - len, cy - 1.5, len * 2, 3);
      // Ripples moving outwards
      for (var k = 0; k < 2; k++) {
        var ph = (t * 1.6 + k / 2) % 1;
        ctx.strokeStyle = "rgba(255,214,154," + (0.5 * m * (1 - ph)) + ")";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cx, cy, 6 + ph * (18 + 14 * m), 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
    // Core: hot white centre with a gold rim
    ctx.save();
    ctx.shadowColor = "rgba(255,214,154,1)"; ctx.shadowBlur = 12 + 12 * m;
    var cr = 4.5 + 1.5 * m;
    var cg = ctx.createRadialGradient(cx - 1, cy - 1, 0, cx, cy, cr);
    cg.addColorStop(0, "#FFFFFF");
    cg.addColorStop(0.45, "#FFF1D6");
    cg.addColorStop(1, C.sun);
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // Called whenever the view moves: flare the centre dot, then let it settle.
  P.kick = function () {
    this.motion = 1;
    if (this.motionRaf) return;
    var self = this, last = performance.now();
    function step(now) {
      var dt = Math.min(64, now - last); last = now;
      self.motion *= Math.pow(0.92, dt / 16);
      if (self.motion < 0.01) { self.motion = 0; self.motionRaf = null; self.render(); return; }
      self.render();
      self.motionRaf = requestAnimationFrame(step);
    }
    this.motionRaf = requestAnimationFrame(step);
  };

  P.drawEvents = function (ay) {
    var ctx = this.ctx, W = this.width, H = this.height, self = this;
    var lang = I18N.lang;
    var cats = {};
    this.data.categories.forEach(function (c) { cats[c.id] = c; });

    // Zoomed out: only the major events, close to the bar. Zooming in brings in the rest.
    var minImp = this.ppy < 1.2 ? 1 : this.ppy < 5 ? 2 : 3;

    // The prophetic periods live in a fixed band in the middle of the lower half, each in
    // its own row, so they never move while the view is dragged.
    var band = null;
    if (!this.hidden.prophecy) {
      var slots = this.prophecySlots();
      var lowTop = ay + FIRST_DOWN, lowBot = H - this.padBottom;
      var bandTop = lowTop + Math.max(0, (lowBot - lowTop - slots.n * ROW_H) / 2) + ROW_H / 2;
      band = { slots: slots, top: bandTop };
    }

    // Rows alternate around the bar: above, below, above, below ... moving outwards.
    var upN = Math.max(1, Math.floor((ay - FIRST_UP - this.padTop) / ROW_H) + 1);
    var downLimit = band ? band.top - ROW_H : H - this.padBottom;
    var downN = Math.max(1, Math.floor((downLimit - ay - FIRST_DOWN) / ROW_H) + 1);
    var perSide = this.ppy < 1.2 ? 3 : this.ppy < 5 ? 5 : Infinity;
    var order = [];
    for (var k = 0; k < Math.max(upN, downN); k++) {
      if (k < upN) order.push({ k: k, y: ay - FIRST_UP - k * ROW_H, occ: [] });
      if (k < downN) order.push({ k: k, y: ay + FIRST_DOWN + k * ROW_H, occ: [] });
    }

    var showDates = this.ppy >= 3;
    var matches = this.matches;
    var isPeriod = function (ev) { return ev.cat === "prophecy" && ev.end !== undefined; };
    if (band) this.drawPeriods(band, minImp, cats.prophecy.color);
    var items = this.data.events.filter(function (ev) { return !self.hidden[ev.cat] && !isPeriod(ev); }).map(function (ev) {
      var x0 = self.x(ev.x0), x1 = ev.end !== undefined ? self.x(ev.x1) : x0;
      var forced = ev.id === self.selected || (matches && matches.has(ev.id));
      return { ev: ev, x0: x0, x1: x1, match: !matches || matches.has(ev.id), forced: forced };
    }).filter(function (it) {
      return it.x1 > -400 && it.x0 < W + 20 && (it.ev.imp <= minImp || it.forced);
    });

    // Most important first, so it gets the rows nearest the bar.
    items.sort(function (a, b) {
      if (a.match !== b.match) return a.match ? -1 : 1;
      if (a.ev.id === self.selected) return -1;
      if (b.ev.id === self.selected) return 1;
      if (a.ev.imp !== b.ev.imp) return a.ev.imp - b.ev.imp;
      return a.x0 - b.x0;
    });

    function free(row, a, b) {
      for (var i = 0; i < row.occ.length; i++) if (a < row.occ[i][1] && b > row.occ[i][0]) return false;
      return true;
    }
    function place(a, b) {
      for (var r = 0; r < order.length; r++) {
        if (order[r].k < perSide && free(order[r], a, b)) { order[r].occ.push([a, b]); return order[r]; }
      }
      return null;
    }

    var drawList = [];
    items.forEach(function (it) {
      var ev = it.ev;
      var titleFont = (ev.imp === 1 ? "600 14px " : ev.imp === 2 ? "500 13px " : "400 12.5px ") + SANS;
      var dateFont = "400 12px " + SANS;
      var title = ev.title[lang];
      var date = showDates ? ev.shortDate : "";
      var tw = self.measure(title, titleFont);
      var lwid = tw + (date ? self.measure(date, dateFont) + 7 : 0);
      var d = { it: it, color: cats[ev.cat].color, titleFont: titleFont, dateFont: dateFont, title: title, date: date, tw: tw, label: false };
      var row;
      if (ev.end !== undefined) {
        var bx0 = it.x0, bx1 = Math.max(it.x1, it.x0 + 4);
        var vis0 = Math.max(bx0, 0), vis1 = Math.min(bx1, W);
        if (vis1 - vis0 > lwid + 18) {
          row = place(bx0 - 3, bx1 + 3);
          d.labelX = clamp(vis0 + 9, bx0 + 9, bx1 - lwid - 9);
        } else if (bx1 + 8 + lwid < W - 4 || bx0 - 8 - lwid < 4) {
          row = place(bx0 - 3, bx1 + 8 + lwid + 6);
          d.labelX = bx1 + 7;
        } else {
          row = place(bx0 - 8 - lwid - 6, bx1 + 3);
          d.labelX = bx0 - 7 - lwid;
        }
        if (row) d.label = true;
        else if (it.forced) row = place(bx0 - 1, bx1 + 1);
        if (!row) return;
        d.bx0 = bx0; d.bx1 = bx1;
      } else {
        var x = it.x0;
        var leftSide = x + 10 + lwid > W - 4 && x - 10 - lwid > 4;
        row = leftSide ? place(x - 10 - lwid - 6, x + 7) : place(x - 7, x + 10 + lwid + 6);
        if (row) d.label = true;
        else if (it.forced) row = place(x - 6, x + 6);
        if (!row) return;  // no room for its name: leave it out rather than stack a bare dot
        d.labelX = leftSide ? x - 10 - lwid : x + 10;
      }
      d.y = row.y;
      drawList.push(d);
    });

    drawList.reverse().forEach(function (d) {
      var it = d.it, ev = it.ev, y = d.y, color = d.color;
      var alpha = it.match ? 1 : 0.16;
      var isSel = ev.id === self.selected;
      ctx.globalAlpha = alpha;
      if (ev.end !== undefined) {
        var bh = 16;
        roundRect(ctx, d.bx0, y - bh / 2, d.bx1 - d.bx0, bh, bh / 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * 0.42;
        ctx.fill();
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = isSel ? C.sun : color;
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.stroke();
        ctx.globalAlpha = alpha;
        self.hits.push({ ev: ev, x0: d.bx0, x1: d.bx1, y0: y - bh / 2 - 3, y1: y + bh / 2 + 3 });
        if (d.label) drawLabel(d, y);
      } else {
        var x = it.x0;
        var rad = ev.imp === 1 ? 5 : ev.imp === 2 ? 4.2 : 3.5;
        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        if (ev.approx) {
          ctx.fillStyle = "rgba(0,6,18,0.6)"; ctx.fill();
          ctx.lineWidth = 1.8; ctx.strokeStyle = color; ctx.stroke();
        } else {
          ctx.fillStyle = color; ctx.fill();
        }
        ctx.restore();
        if (isSel) {
          ctx.beginPath();
          ctx.arc(x, y, rad + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = C.sun; ctx.lineWidth = 2;
          ctx.stroke();
        }
        self.hits.push({ ev: ev, x0: x - 9, x1: x + 9, y0: y - 10, y1: y + 10 });
        if (d.label) drawLabel(d, y);
      }
      ctx.globalAlpha = 1;
    });

    function drawLabel(d, y) {
      ctx.save();
      ctx.shadowColor = C.shadow; ctx.shadowBlur = 6;
      ctx.textBaseline = "middle";
      ctx.font = d.titleFont;
      ctx.fillStyle = d.it.ev.id === self.selected ? C.sun : C.text;
      haloText(ctx, d.title, d.labelX, y + 1);
      if (d.date) {
        ctx.font = d.dateFont;
        ctx.fillStyle = C.muted;
        haloText(ctx, d.date, d.labelX + d.tw + 7, y + 1);
      }
      ctx.restore();
      var lx1 = d.labelX + d.tw + (d.date ? self.measure(d.date, d.dateFont) + 7 : 0);
      self.hits.push({ ev: d.it.ev, x0: d.labelX, x1: lx1, y0: y - 9, y1: y + 9 });
    }
  };

  // Text with a soft dark halo, so labels stay readable over the bright disk.
  function haloText(ctx, text, x, y) {
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.strokeText(text, x, y);
    ctx.restore();
    ctx.fillText(text, x, y);
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------ */
  /* Interaction                                                         */
  /* ------------------------------------------------------------------ */
  P.hitTest = function (x, y) {
    for (var i = this.hits.length - 1; i >= 0; i--) {
      var h = this.hits[i];
      if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.ev;
    }
    return null;
  };

  P.localPoint = function (e) {
    var r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  // The era under the pointer, if it is on the coloured bar.
  P.eraAt = function (x, y) {
    if (Math.abs(y - this.axisY()) > 9) return null;
    var t = this.yearAt(x), eras = this.data.eras;
    for (var i = 0; i < eras.length; i++) {
      var a = eras[i].start < 0 ? eras[i].start + 1 : eras[i].start;
      var b = eras[i].end < 0 ? eras[i].end + 1 : eras[i].end;
      if (t >= a && t < b) return { era: eras[i], a: a, b: b };
    }
    return null;
  };

  P.showTooltip = function (ev, p) {
    var era = ev ? null : this.eraAt(p.x, p.y);
    if (!ev && !era) { this.tooltip.hidden = true; return; }
    this.tooltip.innerHTML = "";
    var t = document.createElement("strong");
    var d = document.createElement("span");
    if (ev) {
      t.textContent = ev.title[I18N.lang];
      d.textContent = I18N.formatDate(ev, true);
    } else {
      t.textContent = era.era.name[I18N.lang];
      d.textContent = I18N.formatYear(era.a) + " – " + I18N.formatYear(era.b);
    }
    this.tooltip.appendChild(t);
    this.tooltip.appendChild(d);
    this.tooltip.hidden = false;
    var tw = this.tooltip.offsetWidth, th = this.tooltip.offsetHeight;
    var x = clamp(p.x + 14, 4, this.width - tw - 4);
    var y = p.y + 18 + th > this.height ? p.y - th - 12 : p.y + 18;
    this.tooltip.style.transform = "translate(" + x + "px," + y + "px)";
  };

  P.startCoast = function (v) {
    var self = this, last = performance.now();
    function step(now) {
      var dt = Math.min(48, now - last);
      last = now;
      self.panBy(-v * dt);
      v *= Math.pow(0.93, dt / 16);
      if (Math.abs(v) > 0.02) self.coast = requestAnimationFrame(step);
      else self.coast = null;
    }
    this.coast = requestAnimationFrame(step);
  };

  P.bind = function () {
    var self = this, c = this.canvas;

    c.addEventListener("wheel", function (e) {
      e.preventDefault();
      self.stopMotion();
      var p = self.localPoint(e);
      var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? self.height : 1;
      var dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }
      if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) { self.panBy(dx); return; }
      self.zoomAt(p.x, Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0018)));
    }, { passive: false });

    c.addEventListener("pointerdown", function (e) {
      c.setPointerCapture(e.pointerId);
      self.stopMotion();
      var p = self.localPoint(e);
      self.pointers[e.pointerId] = p;
      var ids = Object.keys(self.pointers);
      if (ids.length === 1) {
        self.drag = { x: p.x, y: p.y, left: self.left, moved: false, samples: [{ t: performance.now(), x: p.x }] };
      } else if (ids.length === 2) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        self.pinch = { dist: Math.max(10, Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 0.3), ppy: self.ppy, year: self.yearAt((a.x + b.x) / 2) };
        self.drag = null;
      }
      self.tooltip.hidden = true;
    });

    c.addEventListener("pointermove", function (e) {
      var p = self.localPoint(e);
      if (self.pointers[e.pointerId]) self.pointers[e.pointerId] = p;
      var ids = Object.keys(self.pointers);
      if (self.pinch && ids.length >= 2) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        var dist = Math.max(10, Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 0.3);
        var mid = (a.x + b.x) / 2;
        self.ppy = clamp(self.pinch.ppy * dist / self.pinch.dist, self.minPpy(), MAX_PPY);
        self.left = self.pinch.year - mid / self.ppy;
        self.clampView(); self.render(); self.changed();
        return;
      }
      if (self.drag) {
        var dx = p.x - self.drag.x, dy = p.y - self.drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) self.drag.moved = true;
        if (self.drag.moved) {
          c.classList.add("dragging");
          self.left = self.drag.left - dx / self.ppy;
          self.clampView(); self.render(); self.changed();
          var s = self.drag.samples;
          s.push({ t: performance.now(), x: p.x });
          if (s.length > 6) s.shift();
        }
        return;
      }
      if (e.pointerType === "mouse") {
        var ev = self.hitTest(p.x, p.y);
        c.style.cursor = ev ? "pointer" : self.eraAt(p.x, p.y) ? "help" : "grab";
        self.showTooltip(ev, p);
      }
    });

    function end(e) {
      var p = self.localPoint(e);
      var drag = self.drag;
      delete self.pointers[e.pointerId];
      if (Object.keys(self.pointers).length < 2) self.pinch = null;
      c.classList.remove("dragging");
      self.drag = null;
      if (!drag || e.type !== "pointerup") return;
      if (!drag.moved) {
        if (self.cb.onSelect) self.cb.onSelect(self.hitTest(p.x, p.y));
        return;
      }
      // Fling: keep moving with the release speed
      var s = drag.samples, now = performance.now();
      var first = s[0];
      for (var i = s.length - 1; i >= 0; i--) { if (now - s[i].t > 90) { first = s[i]; break; } }
      var lastS = s[s.length - 1];
      var dt = lastS.t - first.t;
      if (dt > 0 && now - lastS.t < 60) {
        var v = (lastS.x - first.x) / dt;
        if (Math.abs(v) > 0.25) self.startCoast(v);
      }
    }
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") self.tooltip.hidden = true; });

    c.addEventListener("dblclick", function (e) {
      var p = self.localPoint(e);
      if (self.hitTest(p.x, p.y)) return;
      self.animateTo(self.yearAt(p.x), self.ppy * 2.5, 380);
    });

    c.addEventListener("keydown", function (e) {
      var pan = self.width * 0.15 / self.ppy;
      switch (e.key) {
        case "ArrowLeft": self.animateTo(self.center() - pan, self.ppy, 220); break;
        case "ArrowRight": self.animateTo(self.center() + pan, self.ppy, 220); break;
        case "+": case "=": case "ArrowUp": self.zoomBy(1.6); break;
        case "-": case "_": case "ArrowDown": self.zoomBy(1 / 1.6); break;
        case "0": case "Home": self.fit(true); break;
        default: return;
      }
      e.preventDefault();
    });

    new ResizeObserver(function () { self.resize(); }).observe(this.container);
  };

  window.Timeline = Timeline;
})();
