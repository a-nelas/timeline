/*
 * Black hole background: NASA's scientific visualisation of a black hole and its accretion
 * disk, seen nearly edge-on (NASA Goddard Space Flight Center / Jeremy Schnittman, SVS 13326).
 *
 * The video is a 30 fps loop of the disk orbiting. Dragging the timeline eases it up to about
 * three times its pace and back down. A 30 fps video can't be shown evenly at in-between speeds (the
 * browser skips frames and holds others), and the loop restart stalls briefly, so the video
 * is drawn through WebGL instead: the last few decoded frames are kept, and each screen
 * refresh blends the two frames either side of a smoothly running clock. The motion then
 * glides at any speed. Without WebGL the video simply plays on its own.
 */
(function () {
  "use strict";

  var REST_RATE = 1;              // playback speed when nothing moves
  var MAX_RATE = 3.2;             // playback speed at a fast drag
  var SLOTS = 12;                 // decoded frames kept for blending
  var LAG = 0.09;                 // how far (in wall-clock seconds) the blend trails the newest frame

  function Space(video) {
    this.video = video;
    this.target = 0;              // extra speed the drag asks for, fades over time
    this.boost = 0;               // extra speed actually applied, eases towards the target
    this.reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    video.muted = true;
    video.addEventListener("playing", function () { video.classList.add("ready"); });
    video.addEventListener("loadeddata", function () { video.classList.add("ready"); });
    if (this.reduce) {
      video.removeAttribute("autoplay");
      video.addEventListener("loadeddata", function () { video.pause(); });
      return;                     // a still frame needs no blending
    }
    var p = video.play();
    if (p && p.catch) p.catch(function () { /* autoplay blocked: the first frame still shows */ });

    if ("requestVideoFrameCallback" in video) this.initGL();
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    this.gl = true;               // app.js checks this before calling spin()
  }

  var VERT = "attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
  var FRAG = [
    "precision mediump float;",
    "uniform sampler2D a, b; uniform float k; uniform vec2 scale; varying vec2 v;",
    "void main(){",
    "  vec2 uv = (v - 0.5) * scale + 0.5;",
    "  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.008, 0.031, 1.0); return; }",
    "  gl_FragColor = vec4(mix(texture2D(a, uv).rgb, texture2D(b, uv).rgb, k), 1.0);",
    "}"
  ].join("\n");

  Space.prototype.initGL = function () {
    var canvas = document.createElement("canvas");
    canvas.className = "space space-gl";
    canvas.setAttribute("aria-hidden", "true");
    var gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, premultipliedAlpha: false });
    if (!gl) return;
    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var vs = shader(gl.VERTEX_SHADER, VERT), fs = shader(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(prog, "a"), 0);
    gl.uniform1i(gl.getUniformLocation(prog, "b"), 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

    this.frames = [];
    for (var i = 0; i < SLOTS; i++) {
      var tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.frames.push({ tex: tex, t: -1 });
    }
    this.glc = gl;
    this.canvas = canvas;
    this.uK = gl.getUniformLocation(prog, "k");
    this.uScale = gl.getUniformLocation(prog, "scale");
    this.count = 0;               // frames received so far
    this.offset = 0;              // added to the video's time so it keeps rising across loops
    this.lastT = -1;
    this.clock = -1;              // the media time being shown, in seconds
    this.video.parentNode.insertBefore(canvas, this.video.nextSibling);

    var self = this;
    canvas.addEventListener("webglcontextlost", function () { self.glc = null; canvas.remove(); });
    this.onFrame = this.onFrame.bind(this);
    this.video.requestVideoFrameCallback(this.onFrame);
  };

  // A new frame was decoded: copy it into the oldest slot.
  Space.prototype.onFrame = function (now, meta) {
    if (!this.glc) return;
    var gl = this.glc, video = this.video;
    var t = meta.mediaTime + this.offset;
    if (this.lastT >= 0 && t < this.lastT - 1 && video.duration) { this.offset += video.duration; t += video.duration; }
    if (t > this.lastT) {
      var slot = this.frames[this.count % SLOTS];
      gl.bindTexture(gl.TEXTURE_2D, slot.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      slot.t = t;
      this.lastT = t;
      this.count++;
      if (this.count === 2) this.canvas.classList.add("ready");
    }
    video.requestVideoFrameCallback(this.onFrame);
  };

  // Dragging the timeline by px pixels speeds the disk up.
  Space.prototype.spin = function (px) {
    if (this.reduce) return;
    this.target = Math.min(MAX_RATE - REST_RATE, this.target + Math.abs(px) * 0.015);
  };

  Space.prototype.loop = function (now) {
    var dt = Math.min(64, now - this.last);
    this.last = now;
    // The drag's request fades out; the applied speed follows it smoothly both ways.
    this.target *= Math.pow(0.965, dt / 16);
    if (this.target < 0.01) this.target = 0;
    this.boost += (this.target - this.boost) * (1 - Math.pow(0.9, dt / 16));
    if (this.boost < 0.01 && this.target === 0) this.boost = 0;
    var speed = REST_RATE + this.boost;
    // Retune the player in small steps; the blending hides the steps.
    var rate = Math.round(speed * 20) / 20;
    if (this.video.playbackRate !== rate) this.video.playbackRate = rate;
    if (this.glc && this.count >= 2) this.draw(dt / 1000, speed);
    requestAnimationFrame(this.loop);
  };

  Space.prototype.draw = function (dt, speed) {
    var gl = this.glc, canvas = this.canvas, video = this.video;
    var W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }

    // Frames in time order, oldest first.
    var list = this.frames.filter(function (f) { return f.t >= 0; })
      .sort(function (x, y) { return x.t - y.t; });
    var oldest = list[0].t, newest = list[list.length - 1].t;

    // The clock runs at the current speed, trailing the newest frame a little, and is nudged
    // gently back towards that distance so it never jumps.
    var want = newest - Math.min(LAG * speed, 0.7 * (newest - oldest));
    if (this.clock < 0 || this.clock < oldest || this.clock > newest + 1) this.clock = want;
    this.clock += dt * speed + (want - this.clock) * Math.min(1, dt * 3);
    this.clock = Math.max(oldest, Math.min(newest, this.clock));

    var a = list[0], b = list[0];
    for (var i = 0; i < list.length; i++) {
      if (list[i].t <= this.clock) a = list[i];
      if (list[i].t >= this.clock) { b = list[i]; break; }
    }
    var k = b.t > a.t ? (this.clock - a.t) / (b.t - a.t) : 0;

    // Same framing as the plain video: cover the screen; on tall screens show the whole disk.
    var vw = video.videoWidth || 1920, vh = video.videoHeight || 1080;
    var s = W / H <= 1 ? 2 * Math.min(W / vw, H / vh) : Math.max(W / vw, H / vh);

    gl.viewport(0, 0, cw, ch);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a.tex);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tex);
    gl.uniform1f(this.uK, k);
    gl.uniform2f(this.uScale, W / (vw * s), H / (vh * s));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  window.Space = Space;
})();
