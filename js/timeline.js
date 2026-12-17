/*
 * Canvas timeline: one lane per category, zoom and pan, greedy label placement.
 * Positions are in astronomical years (1 BC = 0) with a fractional part for months/days.
 */
(function () {
  "use strict";

  var MIN_YEAR = -4003 - 80;   // a little before Creation (4004 BC)
  var MAX_YEAR = 2027 + 60;
  var MAX_PPY = 600;           // pixels per year at the deepest zoom
  var AXIS_H = 30, ERA_H = 22, ROW_H = 19, LANE_PAD = 5;
  var TICK_STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  var FONT_FAMILY = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
  var SERIF = 'Georgia, "Iowan Old Style", "Palatino Linotype", serif';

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
    this.hidden = {};          // category id → true when hidden
    this.matches = null;       // Set of event ids when a search is active
    this.selected = null;
    this.hits = [];
    this.textCache = {};
    this.left = MIN_YEAR;
    this.ppy = 0.2;
    this.width = 0; this.height = 0;
    this.pointers = {};
    this.anim = null;

    this.readTheme();
    this.resize();
    this.fit(false);
    this.bind();
  }

  var P = Timeline.prototype;

  /* ------------------------------------------------------------------ */
  /* Geometry                                                            */
  /* ------------------------------------------------------------------ */
  P.resize = function () {
    var r = this.container.getBoundingClientRect();
    var dpr = window.devicePixelRatio || 1;
    var oldCenter = this.width ? this.left + this.width / 2 / this.ppy : null;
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
      this.clampView();
    } else if (oldCenter !== null) {
      this.left = oldCenter - this.width / 2 / this.ppy;
      this.clampView();
    }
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
    this.ppy = ppy;
    this.left = center - this.width / 2 / ppy;
    this.clampView();
    this.render();
    this.changed();
  };

  P.zoomAt = function (px, factor) {
    var year = this.yearAt(px);
    this.ppy = clamp(this.ppy * factor, this.minPpy(), MAX_PPY);
    this.left = year - px / this.ppy;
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
    if (this.anim) cancelAnimationFrame(this.anim);
    function step(now) {
      var t = clamp((now - t0) / duration, 0, 1), k = ease(t);
      var z = Math.exp(z0 + (z1 - z0) * k);
      // Interpolate the centre in screen space so the zoom feels natural.
      var c = c0 + (center - c0) * k;
      self.ppy = z;
      self.left = c - self.width / 2 / z;
      self.clampView();
      self.render();
      if (t < 1) { self.anim = requestAnimationFrame(step); }
      else { self.anim = null; self.changed(); }
    }
    this.anim = requestAnimationFrame(step);
  };

  P.fit = function (animate) {
    var ppy = this.minPpy();
    var center = (MIN_YEAR + MAX_YEAR) / 2;
    if (animate) this.animateTo(center, ppy); else this.setView(center, ppy);
  };

  P.zoomBy = function (factor) {
    this.animateTo(this.center(), this.ppy * factor, 300);
  };

  P.focusEvent = function (ev) {
    var ppy, center;
    if (ev.end !== undefined) {
      var len = ev.x1 - ev.x0;
      ppy = this.width / (len * 1.4 + 2);
      center = (ev.x0 + ev.x1) / 2;
    } else {
      ppy = Math.max(this.ppy, this.width / 90);
      center = ev.x0;
    }
    this.animateTo(center, ppy, 700);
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

  P.readTheme = function () {
    var cs = getComputedStyle(document.documentElement);
    var v = function (n) { return cs.getPropertyValue(n).trim(); };
    this.theme = {
      bg: v("--tl-bg"), laneA: v("--tl-lane-a"), laneB: v("--tl-lane-b"), grid: v("--tl-grid"),
      text: v("--tl-text"), muted: v("--tl-muted"), eraA: v("--tl-era-a"), eraB: v("--tl-era-b"),
      axisBg: v("--tl-axis-bg"), border: v("--tl-border"), pill: v("--tl-pill")
    };
    this.render();
  };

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

  // Lanes with nothing in view shrink to a thin strip so busy lanes get the room.
  P.lanes = function () {
    var cats = this.data.categories.filter(function (c) { return !this.hidden[c.id]; }, this);
    var a0 = this.yearAt(0), a1 = this.yearAt(this.width);
    var busy = {};
    this.data.events.forEach(function (ev) {
      var e1 = ev.end !== undefined ? ev.x1 : ev.x0;
      if (e1 >= a0 && ev.x0 <= a1) busy[ev.cat] = true;
    });
    var EMPTY_H = 26;
    var top = AXIS_H + ERA_H;
    var total = this.height - top;
    var nBusy = cats.filter(function (c) { return busy[c.id]; }).length;
    var busyH = nBusy ? (total - (cats.length - nBusy) * EMPTY_H) / nBusy : 0;
    if (!nBusy || busyH < EMPTY_H) { busyH = total / cats.length; nBusy = cats.length; busy = null; }
    var y = top;
    return cats.map(function (c, i) {
      var h = !busy || busy[c.id] ? busyH : EMPTY_H;
      var l = { cat: c, top: y, h: h, index: i, empty: busy && !busy[c.id] };
      y += h;
      return l;
    });
  };

  P.draw = function () {
    var ctx = this.ctx, th = this.theme, W = this.width, H = this.height;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);
    this.hits = [];

    var lanes = this.lanes();
    var lanesTop = AXIS_H + ERA_H;

    // Lane stripes
    lanes.forEach(function (l) {
      ctx.fillStyle = l.index % 2 ? th.laneB : th.laneA;
      ctx.fillRect(0, l.top, W, l.h);
    });

    this.drawEras(lanesTop);
    var ticks = this.ticks();
    this.drawGrid(ticks, lanesTop);

    // Lane separators
    ctx.strokeStyle = th.border;
    ctx.lineWidth = 1;
    lanes.forEach(function (l) {
      ctx.beginPath();
      ctx.moveTo(0, Math.round(l.top) + 0.5);
      ctx.lineTo(W, Math.round(l.top) + 0.5);
      ctx.stroke();
    });

    var byCat = {};
    this.data.events.forEach(function (ev) { (byCat[ev.cat] = byCat[ev.cat] || []).push(ev); });
    var self = this;
    lanes.forEach(function (l) { self.drawLane(l, byCat[l.cat.id] || []); });

    this.drawAxis(ticks);
    this.canvas.setAttribute("aria-label", this.cb.ariaLabel ? this.cb.ariaLabel() : "Timeline");
  };

  P.drawEras = function (lanesTop) {
    var ctx = this.ctx, th = this.theme, W = this.width, H = this.height, self = this;
    var lang = I18N.lang;
    this.data.eras.forEach(function (era, i) {
      var a = era.start < 0 ? era.start + 1 : era.start;
      var b = era.end < 0 ? era.end + 1 : era.end;
      var x0 = self.x(a), x1 = self.x(b);
      if (x1 < 0 || x0 > W) return;
      // Faint band over the lanes, stronger in the era strip.
      ctx.fillStyle = i % 2 ? th.eraB : th.eraA;
      ctx.fillRect(x0, AXIS_H, x1 - x0, H - AXIS_H);
      ctx.fillStyle = i % 2 ? th.eraB : th.eraA;
      ctx.fillRect(x0, AXIS_H, x1 - x0, ERA_H);
      ctx.strokeStyle = th.border;
      ctx.beginPath();
      ctx.moveTo(Math.round(x0) + 0.5, AXIS_H);
      ctx.lineTo(Math.round(x0) + 0.5, lanesTop);
      ctx.stroke();
      var font = "italic 12.5px " + SERIF;
      var name = era.name[lang];
      var tw = self.measure(name, font);
      var vx0 = Math.max(x0, 0), vx1 = Math.min(x1, W);
      if (vx1 - vx0 > tw + 12) {
        ctx.font = font;
        ctx.fillStyle = th.muted;
        ctx.textBaseline = "middle";
        var tx = clamp((vx0 + vx1) / 2 - tw / 2, vx0 + 6, vx1 - tw - 6);
        ctx.fillText(name, tx, AXIS_H + ERA_H / 2 + 1);
      }
    });
    ctx.strokeStyle = th.border;
    ctx.beginPath();
    ctx.moveTo(0, lanesTop + 0.5);
    ctx.lineTo(W, lanesTop + 0.5);
    ctx.stroke();
  };

  P.ticks = function () {
    var step = TICK_STEPS[TICK_STEPS.length - 1];
    for (var i = 0; i < TICK_STEPS.length; i++) {
      if (TICK_STEPS[i] * this.ppy >= 85) { step = TICK_STEPS[i]; break; }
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
        var ma = mh < 0 ? mh + 1 : mh;
        minor.push(this.x(ma));
      }
    }
    var months = [];
    if (this.ppy >= 60) {
      for (var y = Math.floor(a0); y <= Math.ceil(a1); y++) {
        for (var mo = 1; mo < 12; mo++) months.push({ x: this.x(y + mo / 12), m: mo, year: y });
        months.push({ x: this.x(y), m: 0, year: y });
      }
    }
    return { major: out, minor: minor, months: months, step: step };
  };

  P.drawGrid = function (ticks, lanesTop) {
    var ctx = this.ctx, th = this.theme, H = this.height;
    ctx.strokeStyle = th.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ticks.major.forEach(function (t) {
      var x = Math.round(t.x) + 0.5;
      ctx.moveTo(x, lanesTop); ctx.lineTo(x, H);
    });
    ctx.stroke();
  };

  P.drawAxis = function (ticks) {
    var ctx = this.ctx, th = this.theme, W = this.width;
    ctx.fillStyle = th.axisBg;
    ctx.fillRect(0, 0, W, AXIS_H);
    ctx.strokeStyle = th.border;
    ctx.beginPath();
    ctx.moveTo(0, AXIS_H + 0.5); ctx.lineTo(W, AXIS_H + 0.5);
    ctx.stroke();

    ctx.strokeStyle = th.muted;
    ctx.beginPath();
    ticks.minor.forEach(function (x) {
      x = Math.round(x) + 0.5;
      ctx.moveTo(x, AXIS_H - 5); ctx.lineTo(x, AXIS_H);
    });
    ticks.months.forEach(function (t) {
      var x = Math.round(t.x) + 0.5;
      ctx.moveTo(x, AXIS_H - (t.m === 0 ? 8 : 4)); ctx.lineTo(x, AXIS_H);
    });
    ctx.stroke();

    var monthLabels = this.ppy >= 420;
    if (monthLabels) {
      ctx.font = "10.5px " + FONT_FAMILY;
      ctx.fillStyle = th.muted;
      ctx.textBaseline = "alphabetic";
      var names = I18N.t("monthsShort");
      ticks.months.forEach(function (t) {
        ctx.fillText(names[t.m], t.x + 3, AXIS_H - 6);
      });
    }

    ctx.font = "600 12px " + FONT_FAMILY;
    ctx.fillStyle = th.text;
    ctx.textBaseline = "middle";
    ctx.strokeStyle = th.text;
    ctx.beginPath();
    var y = monthLabels ? 9 : AXIS_H / 2 - 2;
    ticks.major.forEach(function (t) {
      var x = Math.round(t.x) + 0.5;
      ctx.moveTo(x, AXIS_H - 10); ctx.lineTo(x, AXIS_H);
      ctx.fillText(I18N.formatYear(t.astro), t.x + 4, y);
    });
    ctx.stroke();
  };

  P.drawLane = function (lane, events) {
    var ctx = this.ctx, th = this.theme, W = this.width, self = this;
    var lang = I18N.lang;
    var color = lane.cat.color;
    // A thin track at the bottom of each lane holds items with no room in the rows.
    var OVER_H = 8;
    var usable = lane.h - LANE_PAD - OVER_H - 2;
    var rowsN = Math.max(1, Math.floor(usable / ROW_H));
    var rowH = Math.min(ROW_H + 6, usable / rowsN);
    var rows = [];
    for (var r = 0; r < rowsN; r++) rows.push([]);
    var rowY = function (r) { return r < 0 ? lane.top + lane.h - OVER_H / 2 - 2 : lane.top + LANE_PAD + r * rowH + rowH / 2; };

    // Lane label (reserves space in the first row)
    var labelFont = "700 10.5px " + FONT_FAMILY;
    var laneName = lane.cat.name[lang].toUpperCase();
    var lw = this.measure(laneName, labelFont) + 22;
    rows[0].push([0, lw + 4]);

    var showDates = this.ppy >= 3;
    var matches = this.matches;
    var items = events.map(function (ev) {
      var x0 = self.x(ev.x0), x1 = ev.end !== undefined ? self.x(ev.x1) : x0;
      return { ev: ev, x0: x0, x1: x1, match: !matches || matches.has(ev.id) };
    }).filter(function (it) { return it.x1 > -400 && it.x0 < W + 20; });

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
    function place(a, b, startRow) {
      for (var r = startRow || 0; r < rowsN; r++) if (free(r, a, b)) { rows[r].push([a, b]); return r; }
      return -1;
    }

    var drawList = [];
    items.forEach(function (it) {
      var ev = it.ev;
      var titleFont = (ev.imp === 1 ? "700 12.5px " : ev.imp === 2 ? "600 12px " : "500 11.5px ") + FONT_FAMILY;
      var dateFont = "11px " + FONT_FAMILY;
      var title = ev.title[lang];
      var date = showDates ? ev.shortDate : "";
      var tw = self.measure(title, titleFont);
      var dw = date ? self.measure(date, dateFont) + 7 : 0;
      var lwid = tw + dw;
      var d = { it: it, titleFont: titleFont, dateFont: dateFont, title: title, date: date, tw: tw, label: false };
      if (ev.end !== undefined) {
        var bx0 = it.x0, bx1 = Math.max(it.x1, it.x0 + 4);
        var vis0 = Math.max(bx0, 0), vis1 = Math.min(bx1, W);
        var inside = vis1 - vis0 > lwid + 14;
        var r;
        if (inside) {
          r = place(bx0 - 2, bx1 + 2);
          d.labelX = clamp(vis0 + 7, bx0 + 7, bx1 - lwid - 7);
          d.inside = true;
        } else if (bx1 + 8 + lwid < W - 4 || bx0 - 8 - lwid < 4) {
          r = place(bx0 - 2, bx1 + 8 + lwid + 4);
          d.labelX = bx1 + 6;
          d.inside = false;
        } else {
          // Near the right edge: put the label before the bar.
          r = place(bx0 - 8 - lwid - 4, bx1 + 2);
          d.labelX = bx0 - 6 - lwid;
          d.inside = false;
        }
        if (r >= 0) d.label = true;
        else r = place(bx0 - 1, bx1 + 1);
        d.row = r; d.bx0 = bx0; d.bx1 = bx1;   // r = -1 → overflow track
      } else {
        var x = it.x0;
        var offLeft = x < -6;  // dot is off screen to the left: no label
        var leftSide = x + 10 + lwid > W - 4 && x - 10 - lwid > 4;
        var r2 = offLeft ? -1 : leftSide ? place(x - 10 - lwid - 4, x + 7) : place(x - 7, x + 10 + lwid + 4);
        if (r2 >= 0) d.label = true;
        else r2 = place(x - 6, x + 6);
        d.row = r2; d.labelX = leftSide ? x - 9 - lwid : x + 9;
      }
      drawList.push(d);
    });

    // Draw low priority first so important items sit on top.
    drawList.reverse().forEach(function (d) {
      var it = d.it, ev = it.ev, y = rowY(d.row);
      var alpha = it.match ? 1 : 0.18;
      var isSel = ev.id === self.selected;
      ctx.globalAlpha = alpha;
      if (ev.end !== undefined) {
        var bh = d.row < 0 ? 4 : Math.min(14, rowH - 4);
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * (d.inside ? 0.88 : 0.75);
        roundRect(ctx, d.bx0, y - bh / 2, d.bx1 - d.bx0, bh, Math.min(4, bh / 2));
        ctx.fill();
        ctx.globalAlpha = alpha;
        if (isSel) {
          ctx.strokeStyle = th.text; ctx.lineWidth = 2;
          roundRect(ctx, d.bx0 - 2, y - bh / 2 - 2, d.bx1 - d.bx0 + 4, bh + 4, 5);
          ctx.stroke();
        }
        self.hits.push({ ev: ev, x0: d.bx0, x1: d.bx1, y0: y - bh / 2 - 2, y1: y + bh / 2 + 2 });
        if (d.label) {
          drawLabel(d, y, d.inside ? "#fff" : th.text, d.inside ? "rgba(255,255,255,0.85)" : th.muted);
        }
      } else {
        var x = it.x0;
        var rad = d.row < 0 ? 2.8 : ev.imp === 1 ? 5.5 : ev.imp === 2 ? 4.5 : 3.8;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fillStyle = ev.approx ? th.bg : color;
        ctx.fill();
        ctx.lineWidth = ev.approx ? 2 : 1.5;
        ctx.strokeStyle = ev.approx ? color : th.bg;
        ctx.stroke();
        if (isSel) {
          ctx.beginPath();
          ctx.arc(x, y, rad + 4, 0, Math.PI * 2);
          ctx.strokeStyle = th.text; ctx.lineWidth = 2;
          ctx.stroke();
        }
        self.hits.push({ ev: ev, x0: x - 8, x1: x + 8, y0: y - 9, y1: y + 9 });
        if (d.label) drawLabel(d, y, th.text, th.muted);
      }
      ctx.globalAlpha = 1;
    });

    function drawLabel(d, y, titleColor, dateColor) {
      ctx.textBaseline = "middle";
      ctx.font = d.titleFont;
      ctx.fillStyle = titleColor;
      ctx.fillText(d.title, d.labelX, y + 0.5);
      if (d.date) {
        ctx.font = d.dateFont;
        ctx.fillStyle = dateColor;
        ctx.fillText(d.date, d.labelX + d.tw + 7, y + 0.5);
      }
      var lx1 = d.labelX + d.tw + (d.date ? self.measure(d.date, d.dateFont) + 7 : 0);
      self.hits.push({ ev: d.it.ev, x0: d.labelX, x1: lx1, y0: y - 8, y1: y + 8 });
    }

    // Lane label pill
    ctx.font = labelFont;
    ctx.fillStyle = th.pill;
    roundRect(ctx, 4, rowY(0) - 9, lw, 18, 9);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(14, rowY(0), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.text;
    ctx.textBaseline = "middle";
    ctx.fillText(laneName, 22, rowY(0) + 0.5);
  };

  function roundRect(ctx, x, y, w, h, r) {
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

  P.showTooltip = function (ev, p) {
    if (!ev) { this.tooltip.hidden = true; return; }
    this.tooltip.innerHTML = "";
    var t = document.createElement("strong");
    t.textContent = ev.title[I18N.lang];
    var d = document.createElement("span");
    d.textContent = I18N.formatDate(ev, true);
    this.tooltip.appendChild(t);
    this.tooltip.appendChild(d);
    this.tooltip.hidden = false;
    var tw = this.tooltip.offsetWidth, thh = this.tooltip.offsetHeight;
    var x = clamp(p.x + 14, 4, this.width - tw - 4);
    var y = p.y + 18 + thh > this.height ? p.y - thh - 12 : p.y + 18;
    this.tooltip.style.transform = "translate(" + x + "px," + y + "px)";
  };

  P.bind = function () {
    var self = this, c = this.canvas;

    c.addEventListener("wheel", function (e) {
      e.preventDefault();
      if (self.anim) { cancelAnimationFrame(self.anim); self.anim = null; }
      var p = self.localPoint(e);
      var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? self.height : 1;
      var dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.shiftKey && !dx) { dx = dy; dy = 0; }
      if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) {
        self.left += dx / self.ppy;
        self.clampView(); self.render(); self.changed();
        return;
      }
      var k = e.ctrlKey ? 0.012 : 0.0018;
      self.zoomAt(p.x, Math.exp(-dy * k));
    }, { passive: false });

    c.addEventListener("pointerdown", function (e) {
      c.setPointerCapture(e.pointerId);
      if (self.anim) { cancelAnimationFrame(self.anim); self.anim = null; }
      var p = self.localPoint(e);
      self.pointers[e.pointerId] = p;
      var ids = Object.keys(self.pointers);
      if (ids.length === 1) {
        self.drag = { x: p.x, y: p.y, left: self.left, t: performance.now(), moved: false };
      } else if (ids.length === 2) {
        var a = self.pointers[ids[0]], b = self.pointers[ids[1]];
        var mid = (a.x + b.x) / 2;
        self.pinch = { dist: Math.max(10, Math.abs(a.x - b.x) + Math.abs(a.y - b.y) * 0.3), ppy: self.ppy, year: self.yearAt(mid) };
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
        }
        return;
      }
      if (e.pointerType === "mouse") {
        var ev = self.hitTest(p.x, p.y);
        c.style.cursor = ev ? "pointer" : "grab";
        self.showTooltip(ev, p);
      }
    });

    function end(e) {
      var p = self.localPoint(e);
      var wasDrag = self.drag;
      delete self.pointers[e.pointerId];
      if (Object.keys(self.pointers).length < 2) self.pinch = null;
      c.classList.remove("dragging");
      if (wasDrag && !wasDrag.moved && e.type === "pointerup") {
        var ev = self.hitTest(p.x, p.y);
        if (self.cb.onSelect) self.cb.onSelect(ev);
      }
      self.drag = null;
    }
    c.addEventListener("pointerup", end);
    c.addEventListener("pointercancel", end);
    c.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") self.tooltip.hidden = true; });

    c.addEventListener("dblclick", function (e) {
      var p = self.localPoint(e);
      if (self.hitTest(p.x, p.y)) return;
      var year = self.yearAt(p.x);
      self.animateTo(year, self.ppy * 2.5, 350);
    });

    c.addEventListener("keydown", function (e) {
      var pan = self.width * 0.15 / self.ppy;
      switch (e.key) {
        case "ArrowLeft": self.animateTo(self.center() - pan, self.ppy, 200); break;
        case "ArrowRight": self.animateTo(self.center() + pan, self.ppy, 200); break;
        case "+": case "=": case "ArrowUp": self.zoomBy(1.6); break;
        case "-": case "_": case "ArrowDown": self.zoomBy(1 / 1.6); break;
        case "0": case "Home": self.fit(true); break;
        default: return;
      }
      e.preventDefault();
    });

    var ro = new ResizeObserver(function () { self.resize(); });
    ro.observe(this.container);
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onTheme = function () { self.readTheme(); };
      if (mq.addEventListener) mq.addEventListener("change", onTheme); else if (mq.addListener) mq.addListener(onTheme);
    }
  };

  Timeline.MIN_YEAR = MIN_YEAR;
  Timeline.MAX_YEAR = MAX_YEAR;
  window.Timeline = Timeline;
})();
