/*
 * Earth seen from space: a full-screen WebGL shader that ray-casts a textured globe
 * (day, night lights, clouds, ocean glint, atmosphere) over a procedural star field.
 * Textures: NASA Blue Marble / Black Marble derived maps from the three.js examples.
 */
(function () {
  "use strict";

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

  var FS = [
    "precision highp float;",
    "uniform vec2 uCenter;uniform float uRadius;uniform float uDpr;",
    "uniform float uRot;uniform float uTilt;uniform float uCloud;uniform float uReady;",
    "uniform vec3 uSun;uniform vec2 uStarShift;uniform vec2 uRes;",
    "uniform sampler2D uDay;uniform sampler2D uNight;uniform sampler2D uClouds;uniform sampler2D uSpec;",
    "const float PI=3.14159265;",
    "float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}",
    "vec3 starLayer(vec2 fc,float cell,float density,float bright){",
    "  vec2 g=fc/cell;vec2 id=floor(g);vec2 f=fract(g);",
    "  float h=hash(id);if(h>density)return vec3(0.);",
    "  vec2 pos=vec2(hash(id+1.3),hash(id+7.1))*0.8+0.1;",
    "  float d=length((f-pos)*cell);",
    "  float m=exp(-d*d*1.6)*bright*(0.35+0.65*hash(id+3.7));",
    "  vec3 tint=mix(vec3(0.72,0.82,1.0),vec3(1.0,0.88,0.72),hash(id+9.9));",
    "  return tint*m;}",
    "void main(){",
    "  vec2 fc=gl_FragCoord.xy/uDpr;",
    "  vec3 sky=vec3(0.0,0.004,0.016);",
    "  sky+=starLayer(fc+uStarShift*0.25,7.0,0.07,0.55);",
    "  sky+=starLayer(fc+uStarShift*0.5,19.0,0.10,0.9);",
    "  sky+=starLayer(fc+uStarShift,53.0,0.16,1.5);",
    "  vec2 p=(fc-uCenter)/uRadius;",
    "  float r=length(p);",
    "  vec3 col=sky;",
    "  float sunSide=dot(normalize(p+1e-5),normalize(uSun.xy));",
    "  if(r<1.0){",
    "    float z=sqrt(1.0-r*r);",
    "    vec3 n=vec3(p,z);",
    "    float ct=cos(uTilt),st=sin(uTilt);",
    "    vec3 e=vec3(n.x,n.y*ct+n.z*st,-n.y*st+n.z*ct);",
    "    float lon=atan(e.x,e.z)+uRot;float lat=asin(clamp(e.y,-1.0,1.0));",
    "    vec2 uv=vec2(fract(lon/(2.0*PI)+0.5),0.5-lat/PI);",
    "    vec3 day=texture2D(uDay,uv).rgb;",
    "    vec3 night=texture2D(uNight,uv).rgb;",
    "    float spec=texture2D(uSpec,uv).r;",
    "    float c=texture2D(uClouds,vec2(fract(uv.x+uCloud),uv.y)).a;",
    "    float ndl=dot(n,uSun);",
    "    float dayMix=smoothstep(-0.12,0.22,ndl);",
    "    vec3 lit=day*(0.035+1.2*max(ndl,0.0));",
    "    vec3 h=normalize(uSun+vec3(0.,0.,1.));",
    "    float nh=max(dot(n,h),0.0);",
    "    lit+=vec3(1.0,0.93,0.8)*(pow(nh,70.0)*0.8+pow(nh,9.0)*0.07)*spec*(1.0-c);",
    "    vec3 nightCol=night*vec3(1.0,0.78,0.5)*1.5*(1.0-c*0.85);",
    "    vec3 g=mix(nightCol,lit,dayMix);",
    "    vec3 cloudCol=vec3(1.0,0.99,0.97)*(0.02+1.08*max(ndl,0.0));",
    "    g=mix(g,cloudCol,c*0.9);",
    "    float term=exp(-pow(ndl*5.0,2.0));",
    "    g+=vec3(0.45,0.16,0.03)*term*0.18*(1.0-c*0.5);",
    "    float fres=pow(1.0-z,2.6);",
    "    float atm=smoothstep(-0.35,0.45,ndl);",
    "    g=mix(g,vec3(0.42,0.68,1.0),fres*0.8*atm);",
    "    g+=vec3(0.2,0.42,0.95)*pow(1.0-z,1.4)*0.12*atm;",
    "    g*=mix(0.0,1.0,uReady);",
    "    float edge=smoothstep(1.0,1.0-1.5/uRadius,r);",
    "    col=mix(sky,g,edge);",
    "  }",
    "  float d=max(r-1.0,0.0);",
    "  float glow=exp(-d*26.0)*0.75+exp(-d*7.0)*0.12;",
    "  glow*=(0.18+0.82*smoothstep(-0.7,0.6,sunSide))*uReady;",
    "  col+=vec3(0.36,0.62,1.0)*glow*step(1.0-1.5/uRadius,r);",
    "  vec2 q=fc/uRes-0.5;",
    "  col*=1.0-0.45*pow(length(q)*1.25,2.4);",
    "  gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");

  function Earth(canvas, base) {
    this.canvas = canvas;
    this.base = base || "img/";
    this.rot = 35 * Math.PI / 180;     // Jerusalem (35° E) faces the viewer
    this.tilt = 0.5;                   // tip the globe so ~29° N is in front
    this.cloud = 0;
    this.ready = 0;
    this.loaded = 0;
    this.starShift = [0, 0];
    this.reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) { canvas.classList.add("no-webgl"); return; }
    this.gl = gl;
    if (!this.init()) { this.gl = null; canvas.classList.add("no-webgl"); return; }
    this.resize();
    var self = this;
    window.addEventListener("resize", function () { self.resize(); });
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  var E = Earth.prototype;

  E.init = function () {
    var gl = this.gl;
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return false; }
    gl.useProgram(pr);
    this.pr = pr;
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = this.u = {};
    ["uCenter", "uRadius", "uDpr", "uRot", "uTilt", "uCloud", "uReady", "uSun", "uStarShift", "uRes",
      "uDay", "uNight", "uClouds", "uSpec"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    var sun = [-0.62, 0.34, 0.71], len = Math.hypot(sun[0], sun[1], sun[2]);
    gl.uniform3f(u.uSun, sun[0] / len, sun[1] / len, sun[2] / len);
    this.tex("earth_atmos_2048.jpg", 0, "uDay");
    this.tex("earth_lights_2048.png", 1, "uNight");
    this.tex("earth_clouds_1024.png", 2, "uClouds");
    this.tex("earth_specular_2048.jpg", 3, "uSpec");
    return true;
  };

  E.tex = function (file, unit, name) {
    var gl = this.gl, self = this;
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.uniform1i(this.u[name], unit);
    var img = new Image();
    img.onload = function () {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      // No mipmaps: they would draw a seam where the longitude wraps.
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      self.loaded++;
      if (self.loaded === 4) self.readyAt = performance.now();
      self.dirty = true;
    };
    img.src = this.base + file;
  };

  E.resize = function () {
    if (!this.gl) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    var w = window.innerWidth, h = window.innerHeight;
    this.dpr = dpr; this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.radius = Math.min(w * 0.62, h * 0.37, 420);
    this.dirty = true;
  };

  // Dragging the timeline turns the globe; px is the drag distance in screen pixels.
  E.spin = function (px) {
    this.rot += px * 0.0016;
    this.starShift[0] -= px * 0.06;
    this.dirty = true;
  };

  E.loop = function (now) {
    var dt = Math.min(64, now - this.last);
    this.last = now;
    if (!this.reduce) {
      this.rot += dt * 0.0000075;
      this.cloud += dt * 0.0000016;
      this.dirty = true;
    }
    if (this.readyAt) {
      var k = this.reduce ? 1 : Math.min(1, (now - this.readyAt) / 1600);
      var ready = 1 - Math.pow(1 - k, 3);
      if (ready !== this.ready) { this.ready = ready; this.dirty = true; }
    }
    if (this.dirty) this.draw();
    requestAnimationFrame(this.loop);
  };

  E.draw = function () {
    var gl = this.gl, u = this.u;
    this.dirty = false;
    gl.uniform2f(u.uCenter, this.w / 2, this.h / 2);
    gl.uniform1f(u.uRadius, this.radius);
    gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1f(u.uRot, this.rot);
    gl.uniform1f(u.uTilt, this.tilt);
    gl.uniform1f(u.uCloud, this.cloud);
    gl.uniform1f(u.uReady, this.ready);
    gl.uniform2f(u.uStarShift, this.starShift[0] % 100000, this.starShift[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  window.Earth = Earth;
})();
