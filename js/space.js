/*
 * Black hole background: NASA's scientific visualisation of a black hole and its accretion
 * disk, seen nearly edge-on (NASA Goddard Space Flight Center / Jeremy Schnittman, SVS 13326).
 * The video is a seamless loop of the disk orbiting. At rest it plays at its natural pace
 * (slower would show the individual frames). Dragging the timeline eases it up to about twice
 * that speed (faster would skip frames), and it eases back down when you let go.
 */
(function () {
  "use strict";

  var REST_RATE = 1;              // playback speed when nothing moves
  var MAX_RATE = 2.2;             // playback speed at a fast drag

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
    } else {
      var p = video.play();
      if (p && p.catch) p.catch(function () { /* autoplay blocked: the first frame still shows */ });
    }

    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
    this.gl = true;               // app.js checks this before calling spin()
  }

  // Dragging the timeline by px pixels speeds the disk up.
  Space.prototype.spin = function (px) {
    if (this.reduce) return;
    this.target = Math.min(MAX_RATE - REST_RATE, this.target + Math.abs(px) * 0.01);
  };

  Space.prototype.loop = function (now) {
    var dt = Math.min(64, now - this.last);
    this.last = now;
    // The drag's request fades out; the applied speed follows it smoothly both ways.
    this.target *= Math.pow(0.965, dt / 16);
    if (this.target < 0.01) this.target = 0;
    this.boost += (this.target - this.boost) * (1 - Math.pow(0.9, dt / 16));
    if (this.boost < 0.01 && this.target === 0) this.boost = 0;
    // Change the rate in small steps so the player isn't retuned on every frame.
    var rate = Math.round((REST_RATE + this.boost) * 20) / 20;
    if (this.video.playbackRate !== rate) this.video.playbackRate = rate;
    requestAnimationFrame(this.loop);
  };

  window.Space = Space;
})();
