/*
 * Black hole background: NASA's scientific visualisation of a black hole and its accretion
 * disk, seen nearly edge-on (NASA Goddard Space Flight Center / Jeremy Schnittman, SVS 13326).
 * The video is a seamless loop of the disk orbiting. At rest it plays at its natural pace
 * (slower would show the individual frames); dragging the timeline spins it up hard, and it
 * eases back down when you let go.
 */
(function () {
  "use strict";

  var REST_RATE = 1;              // playback speed when nothing moves
  var MAX_RATE = 8;               // playback speed at a fast drag

  function Space(video) {
    this.video = video;
    this.boost = 0;               // extra playback speed from dragging, decays over time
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
    this.boost = Math.min(MAX_RATE - REST_RATE, this.boost + Math.abs(px) * 0.05);
  };

  Space.prototype.loop = function (now) {
    var dt = Math.min(64, now - this.last);
    this.last = now;
    if (this.boost > 0.001) this.boost *= Math.pow(0.955, dt / 16);
    else this.boost = 0;
    // Change the rate in steps of 0.1 so the player isn't retuned on every frame.
    var rate = Math.round((REST_RATE + this.boost) * 10) / 10;
    if (this.video.playbackRate !== rate) this.video.playbackRate = rate;
    requestAnimationFrame(this.loop);
  };

  window.Space = Space;
})();
