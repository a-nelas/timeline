/*
 * Canvas timeline drawn across the black hole. One horizontal axis through the middle of the screen:
 * Bible history lanes above it, church history lanes below it.
 * Positions are astronomical years (1 BC = 0) with a fractional part for months/days.
 */
(function () {
  "use strict";

  var MIN_YEAR = -4003 - 80;
  var MAX_YEAR = 2027 + 60;
  var MAX_PPY = 600;
  var ROW_H = 20, EMPTY_H = 22, AXIS_UP = 30, AXIS_DOWN = 34;
  var TICK_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  var SANS = '"Instrument Sans", "Segoe UI", system-ui, sans-serif';
  var C = {
    text: "#F2F5FA", muted: "rgba(214,224,238,0.72)", faint: "rgba(214,224,238,0.42)",
    sun: "#FFD69A", axisGlow: "rgba(140,196,255,0.9)", grid: "rgba(200,220,255,0.06)",
    shadow: "rgba(0,3,12,0.92)"
  };

  // Era colours sweep through the spectrum, violet at Creation to red at the time of the end.
  function eraColor(i, n, alpha) {
    var h = 268 - (i / (n - 1)) * 260;
    return "hsla(" + h.toFixed(0) + ",72%,64%," + (alpha == null ? 1 : alpha) + ")";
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

  // Lanes in one half of the screen; lanes with nothing in view shrink to a strip.
  P.layoutHalf = function (cats, top, bottom, busy) {
    var total = Math.max(0, bottom - top);
    var nBusy = cats.filter(function (c) { return busy[c.id]; }).length;
    var busyH = nBusy ? (total - (cats.length - nBusy) * EMPTY_H) / nBusy : 0;
    var useBusy = true;
    if (!nBusy || busyH < EMPTY_H) { busyH = cats.length ? total / cats.length : 0; useBusy = false; }
    var y = top;
    return cats.map(function (c) {
      var h = !useBusy || busy[c.id] ? busyH : EMPTY_H;
      var l = { cat: c, top: y, h: h, empty: useBusy && !busy[c.id] };
      y += h;
      return l;
    });
  };

  P.lanes = function () {
    var self = this;
    var a0 = this.yearAt(0), a1 = this.yearAt(this.width);
    var busy = {};
    this.data.events.forEach(function (ev) {
      var e1 = ev.end !== undefined ? ev.x1 : ev.x0;
      if (e1 >= a0 && ev.x0 <= a1) busy[ev.cat] = true;
    });
    var cats = this.data.categories.filter(function (c) { return !self.hidden[c.id]; });
    var up = cats.filter(function (c) { return c.side === "up"; });
    var down = cats.filter(function (c) { return c.side !== "up"; });
    var ay = this.axisY();
    return this.layoutHalf(up, this.padTop, ay - AXIS_UP, busy)
      .concat(this.layoutHalf(down, ay + AXIS_DOWN, this.height - this.padBottom, busy));
  };

  P.draw = function () {
    var ctx = this.ctx, W = this.width, H = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    this.hits = [];
    var ay = this.axisY();
    var ticks = this.ticks();
    var lanes = this.lanes();

    // Faint vertical grid through the lanes (not across the axis labels)
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    var gTop = this.padTop, gBot = H - this.padBottom;
    ticks.major.forEach(function (t) {
      var x = Math.round(t.x) + 0.5;
      ctx.moveTo(x, gTop); ctx.lineTo(x, ay - AXIS_UP + 6);
      ctx.moveTo(x, ay + AXIS_DOWN - 6); ctx.lineTo(x, gBot);
    });
    ctx.stroke();

    var byCat = {};
    this.data.events.forEach(function (ev) { (byCat[ev.cat] = byCat[ev.cat] || []).push(ev); });
    var self = this;
    lanes.forEach(function (l) { self.drawLane(l, byCat[l.cat.id] || [], ay); });

    this.drawAxis(ticks, ay);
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
    var n = this.data.eras.length;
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
      var grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, eraColor(i, n, 0.3));
      grad.addColorStop(0.28, eraColor(i, n, 1));
      grad.addColorStop(0.72, eraColor(i, n, 1));
      grad.addColorStop(1, eraColor(i, n, 0.3));
      ctx.fillStyle = grad;
      ctx.shadowColor = eraColor(i, n, 0.6);
      ctx.shadowBlur = 8;
      ctx.fillRect(l, ay - 2, r - l, 4);
    });
    ctx.restore();

    // Ticks and year labels below the line
    ctx.strokeStyle = "rgba(225,236,252,0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ticks.minor.forEach(function (x) { x = Math.round(x) + 0.5; ctx.moveTo(x, ay); ctx.lineTo(x, ay + 4); });
    ticks.months.forEach(function (t) { var x = Math.round(t.x) + 0.5; ctx.moveTo(x, ay); ctx.lineTo(x, ay + (t.m === 0 ? 7 : 3)); });
    ctx.stroke();

    ctx.save();
    ctx.shadowColor = C.shadow; ctx.shadowBlur = 5;
    ctx.strokeStyle = C.text;
    ctx.beginPath();
    ctx.font = "500 13px " + SANS;
    ctx.fillStyle = C.text;
    ctx.textBaseline = "alphabetic";
    var lastRight = -Infinity;
    ticks.major.forEach(function (t) {
      var x = Math.round(t.x) + 0.5;
      ctx.moveTo(x, ay); ctx.lineTo(x, ay + 8);
      if (t.x < 0 || t.x > W) return;
      var label = I18N.formatYear(t.astro);
      var lw = self.measure(label, ctx.font);
      var lx = clamp(t.x - lw / 2, 4, W - lw - 4);
      if (lx < lastRight + 10) return;  // no room on narrow screens: skip this label
      lastRight = lx + lw;
      haloText(ctx, label, lx, ay + 23);
    });
    ctx.stroke();
    if (this.ppy >= 420) {
      ctx.font = "400 11.5px " + SANS;
      ctx.fillStyle = C.muted;
      var names = I18N.t("monthsShort");
      ticks.months.forEach(function (t) { if (t.m) ctx.fillText(names[t.m], t.x + 3, ay + 15); });
    }
    ctx.restore();
  };

  P.drawLane = function (lane, events, ay) {
    var ctx = this.ctx, W = this.width, self = this;
    var lang = I18N.lang;
    var color = lane.cat.color;
    var up = lane.cat.side === "up";
    var usable = lane.h - 4;
    var rowsN = Math.max(1, Math.floor(usable / ROW_H));
    var rowH = Math.min(ROW_H + 6, usable / rowsN);
    // Rows fill from the axis outwards so events sit close to the line.
    var rowY = function (r) {
      if (r < 0) return up ? lane.top + 4 : lane.top + lane.h - 4;
      var i = up ? rowsN - 1 - r : r;
      return lane.top + 2 + i * rowH + rowH / 2;
    };
    var rows = [];
    for (var r = 0; r < rowsN; r++) rows.push([]);

    // Lane name, in the row nearest the axis, next to its events
    var nameFont = "500 13px " + SANS;
    var laneName = lane.cat.name[lang];
    var lw = this.measure(laneName, nameFont) + 26;
    var nameRow = 0;  // decided after the events are placed, so events win the space

    var showDates = this.ppy >= 3;
    var matches = this.matches;
    // Zoomed out: only the major events, on one row. Zooming in brings in the rest.
    var minImp = this.ppy < 1.2 ? 1 : this.ppy < 5 ? 2 : 3;
    var maxRows = this.ppy < 1.2 ? 1 : this.ppy < 5 ? 2 : rowsN;
    var items = events.map(function (ev) {
      var x0 = self.x(ev.x0), x1 = ev.end !== undefined ? self.x(ev.x1) : x0;
      var forced = ev.id === self.selected || (matches && matches.has(ev.id));
      return { ev: ev, x0: x0, x1: x1, match: !matches || matches.has(ev.id), forced: forced };
    }).filter(function (it) {
      return it.x1 > -400 && it.x0 < W + 20 && (it.ev.imp <= minImp || it.forced);
    });

    items.sort(function (a, b) {
      if (a.match !== b.match) return a.match ? -1 : 1;
      if (a.ev.id === self.selected) return -1;
      if (b.ev.id === self.selected) return 1;
      if (a.ev.imp !== b.ev.imp) return a.ev.imp - b.ev.imp;
      var sa = a.ev.end !== undefined, sb = b.ev.end !== undefined;
      if (sa !== sb) return sa ? -1 : 1;
      return a.x0 - b.x0;
    });

    function free(r, a, b) {
      var occ = rows[r];
      for (var i = 0; i < occ.length; i++) if (a < occ[i][1] && b > occ[i][0]) return false;
      return true;
    }
    function place(a, b) {
      var n = Math.min(rowsN, maxRows);
      for (var r = 0; r < n; r++) if (free(r, a, b)) { rows[r].push([a, b]); return r; }
      return -1;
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
      var d = { it: it, titleFont: titleFont, dateFont: dateFont, title: title, date: date, tw: tw, label: false };
      var r;
      if (ev.end !== undefined) {
        var bx0 = it.x0, bx1 = Math.max(it.x1, it.x0 + 4);
        var vis0 = Math.max(bx0, 0), vis1 = Math.min(bx1, W);
        if (vis1 - vis0 > lwid + 18) {
          r = place(bx0 - 2, bx1 + 2);
          d.labelX = clamp(vis0 + 9, bx0 + 9, bx1 - lwid - 9);
          d.inside = true;
        } else if (bx1 + 8 + lwid < W - 4 || bx0 - 8 - lwid < 4) {
          r = place(bx0 - 2, bx1 + 8 + lwid + 4);
          d.labelX = bx1 + 7;
        } else {
          r = place(bx0 - 8 - lwid - 4, bx1 + 2);
          d.labelX = bx0 - 7 - lwid;
        }
        if (r >= 0) d.label = true;
        else r = place(bx0 - 1, bx1 + 1);
        if (r < 0 && !it.forced) return;
        d.row = r; d.bx0 = bx0; d.bx1 = bx1;
      } else {
        var x = it.x0;
        var offLeft = x < -6;
        var leftSide = x + 10 + lwid > W - 4 && x - 10 - lwid > 4;
        r = offLeft ? -1 : leftSide ? place(x - 10 - lwid - 4, x + 7) : place(x - 7, x + 10 + lwid + 4);
        if (r >= 0) d.label = true;
        else if (it.forced) r = place(x - 6, x + 6);
        else return;  // no room for its name: leave it out rather than stack a bare dot
        d.row = r; d.labelX = leftSide ? x - 10 - lwid : x + 10;
      }
      drawList.push(d);
    });

    nameRow = -1;
    for (var nr = 0; nr < rowsN; nr++) if (free(nr, 0, lw + 6)) { nameRow = nr; break; }

    // Stems from important events to the axis
    ctx.lineWidth = 1;
    drawList.forEach(function (d) {
      var ev = d.it.ev;
      if (ev.end !== undefined || d.row < 0) return;
      if (ev.imp !== 1 && ev.id !== self.selected) return;
      var y = rowY(d.row);
      ctx.globalAlpha = d.it.match ? (ev.id === self.selected ? 0.8 : 0.32) : 0.08;
      ctx.strokeStyle = ev.id === self.selected ? C.sun : color;
      ctx.beginPath();
      ctx.moveTo(Math.round(d.it.x0) + 0.5, y);
      ctx.lineTo(Math.round(d.it.x0) + 0.5, ay);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    drawList.reverse().forEach(function (d) {
      var it = d.it, ev = it.ev, y = rowY(d.row);
      var alpha = it.match ? 1 : 0.16;
      var isSel = ev.id === self.selected;
      ctx.globalAlpha = alpha;
      if (ev.end !== undefined) {
        var bh = d.row < 0 ? 3 : Math.min(16, rowH - 3);
        roundRect(ctx, d.bx0, y - bh / 2, d.bx1 - d.bx0, bh, bh / 2);
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * (d.row < 0 ? 0.6 : 0.42);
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
        var rad = d.row < 0 ? 2.4 : ev.imp === 1 ? 5 : ev.imp === 2 ? 4.2 : 3.5;
        ctx.save();
        ctx.shadowColor = color; ctx.shadowBlur = d.row < 0 ? 0 : 8;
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

    // Lane name
    if (nameRow < 0 && !lane.empty) return;  // events fill the left edge: skip the name
    var ny = lane.empty ? lane.top + lane.h / 2 : rowY(nameRow);
    ctx.save();
    ctx.shadowColor = C.shadow; ctx.shadowBlur = 6;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(20, ny, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = nameFont;
    ctx.fillStyle = lane.empty ? C.faint : C.muted;
    ctx.textBaseline = "middle";
    haloText(ctx, laneName, 31, ny + 1);
    ctx.restore();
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
