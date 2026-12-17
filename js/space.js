/*
 * Black hole background: a full-screen WebGL shader that traces light rays through the
 * curved space around a Schwarzschild black hole (units: Schwarzschild radius = 1).
 *
 * - A thin accretion disk lies in the plane of the timeline. Its far side is lensed over
 *   and under the shadow; the photon ring forms where light circles the hole.
 * - The disk rotates differentially (inner parts faster), with Doppler beaming, gravitational
 *   redshift and a temperature-based colour.
 * - A faint haze around the disk is gathered along each bent ray.
 * - Stars behind are bent around the hole. Dragging the timeline spins the disk up.
 * - The image then goes through a camera lens: barrel distortion and colour fringing.
 */
(function () {
  "use strict";

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

  var FS = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uScale;uniform float uTime;uniform float uYaw;uniform float uElev;",
    "const float RIN=2.4;const float ROUT=16.0;",

    "float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}",
    "float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);",
    "  float n000=hash13(i),n100=hash13(i+vec3(1,0,0)),n010=hash13(i+vec3(0,1,0)),n110=hash13(i+vec3(1,1,0));",
    "  float n001=hash13(i+vec3(0,0,1)),n101=hash13(i+vec3(1,0,1)),n011=hash13(i+vec3(0,1,1)),n111=hash13(i+vec3(1,1,1));",
    "  return mix(mix(mix(n000,n100,f.x),mix(n010,n110,f.x),f.y),mix(mix(n001,n101,f.x),mix(n011,n111,f.x),f.y),f.z);}",
    "float fbm3(vec3 p){float v=0.0,a=0.5;for(int i=0;i<5;i++){v+=a*noise3(p);p=p*2.07+vec3(3.1,1.7,5.3);a*=0.5;}return v;}",

    // Radial brightness of a thin disk: zero at the inner edge, peaking just outside it.
    "float profile(float r){float x=RIN/r;return clamp(14.0*pow(x,2.3)*(1.0-sqrt(x)),0.0,1.2)*smoothstep(ROUT,ROUT-7.0,r);}",

    // Approximate blackbody colour for a relative temperature t (about 0.2 .. 2)
    "vec3 blackbody(float t){",
    "  vec3 c=vec3(1.0,0.32,0.06);",
    "  c=mix(c,vec3(1.0,0.66,0.34),smoothstep(0.35,0.8,t));",
    "  c=mix(c,vec3(1.0,0.93,0.84),smoothstep(0.8,1.25,t));",
    "  c=mix(c,vec3(0.82,0.9,1.0),smoothstep(1.3,2.0,t));",
    "  return c;}",

    "vec3 sky(vec3 d){",
    "  vec3 col=vec3(0.0);",
    "  for(int L=0;L<3;L++){",
    "    float sc=L==0?90.0:L==1?190.0:420.0;float th=L==0?0.992:L==1?0.982:0.975;",
    "    vec3 p=d*sc;vec3 id=floor(p);vec3 f=fract(p);",
    "    float h=hash13(id);",
    "    if(h>th){",
    "      vec3 c=vec3(hash13(id+1.7),hash13(id+3.1),hash13(id+5.3))*0.6+0.2;",
    "      float b=(h-th)/(1.0-th);",
    "      vec3 tint=mix(vec3(0.7,0.8,1.0),vec3(1.0,0.84,0.66),hash13(id+9.0));",
    "      float s=L==0?0.22:0.15;",
    "      col+=tint*smoothstep(s,0.0,length(f-c))*(0.25+(L==0?2.2:1.2)*b);",
    "    }",
    "  }",
    "  float n=fbm3(d*2.2);",
    "  float band=exp(-pow((d.y+0.32*d.x-0.1*d.z)*2.6,2.0));",
    "  col+=vec3(0.05,0.045,0.09)*pow(n,2.2)*(0.3+1.6*band);",
    "  col+=vec3(0.09,0.05,0.03)*pow(fbm3(d*4.0+7.0),4.0)*band;",
    "  return col;",
    "}",

    "vec3 disk(vec3 p,vec3 rd,out float alpha){",
    "  float r=length(p.xz);",
    "  alpha=0.0;",
    "  if(r<RIN||r>ROUT)return vec3(0.0);",
    "  float phi=atan(p.z,p.x);",
    "  float ang=phi-uTime*2.4*pow(r,-1.5);",
    "  vec2 cs=vec2(cos(ang),sin(ang));",
    "  float big=fbm3(vec3(cs*1.6,r*1.1-uTime*0.35));",
    "  float fil=fbm3(vec3(cs*3.2,r*6.5+uTime*0.6)+big*1.5);",
    "  float dens=0.25+1.1*big*big+0.55*fil*fil;",
    "  dens*=0.75+0.25*sin(r*1.7+big*5.0);",
    "  float I=profile(r)*dens;",
    "  vec3 vdir=normalize(vec3(-p.z,0.0,p.x));",
    "  float beta=sqrt(0.5/(r-1.0))*0.62;",
    "  float D=1.0/(1.0-beta*dot(vdir,-rd));",
    "  float g=D*sqrt(max(1.0-1.0/r,0.0));",
    "  float temp=pow(profile(r)+0.05,0.25)*1.05*g;",
    "  float flick=0.94+0.12*noise3(vec3(cs*2.0,uTime*0.8));",
    "  vec3 c=blackbody(temp)*pow(I,1.45)*pow(g,3.6)*5.0*flick;",
    "  alpha=clamp(I*2.4,0.0,0.97);",
    "  return c;",
    "}",

    "void main(){",
    "  vec2 uv=(gl_FragCoord.xy-0.5*uRes)/uScale;",
    "  float dist=30.0;",
    "  vec3 ro=vec3(sin(uYaw)*cos(uElev),sin(uElev),-cos(uYaw)*cos(uElev))*dist;",
    "  vec3 fw=normalize(-ro);vec3 rt=normalize(cross(vec3(0.,1.,0.),fw));vec3 up=cross(fw,rt);",
    "  vec3 dir=normalize(fw+(uv.x*rt+uv.y*up)*0.5);",
    "  vec3 pos=ro;",
    "  vec3 hv=cross(pos,dir);float h2=dot(hv,hv);",
    "  vec3 col=vec3(0.0);float alpha=0.0;bool hole=false;vec3 haze=vec3(0.0);",
    "  for(int i=0;i<190;i++){",
    "    float r=length(pos);",
    "    float dt=clamp(0.1*(r-0.85),0.02,1.2);",
    "    vec3 acc=-1.5*h2*pos/pow(r,5.0);",
    "    vec3 np=pos+dir*dt;",
    "    dir+=acc*dt;",
    // Glowing haze around the disk, integrated along the bent ray
    "    float rc=length(pos.xz);",
    "    float hz=profile(max(rc,RIN+0.01))*exp(-abs(pos.y)*1.8)*(1.0-alpha);",
    "    haze+=vec3(1.0,0.5,0.2)*hz*hz*dt*0.05;",
    "    if(pos.y*np.y<0.0){",
    "      vec3 p=mix(pos,np,pos.y/(pos.y-np.y));",
    "      float a;vec3 c=disk(p,normalize(dir),a);",
    "      col+=c*(1.0-alpha);alpha+=a*(1.0-alpha);",
    "    }",
    "    pos=np;",
    "    if(dot(pos,pos)<1.0){hole=true;break;}",
    "    if(r>70.0&&dot(pos,dir)>0.0)break;",
    "    if(alpha>0.985)break;",
    "  }",
    "  if(!hole)col+=sky(normalize(dir))*(1.0-alpha)*0.7;",
    "  col+=haze;",
    // Filmic tone mapping (ACES fit)
    "  col*=0.46;",
    "  col=clamp((col*(2.51*col+0.03))/(col*(2.43*col+0.59)+0.14),0.0,1.0);",
    "  gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");

  // Second pass: the camera lens. Barrel distortion (the middle bulges towards you),
  // colour fringing that grows towards the edges, vignette and a little grain.
  var LENS = [
    "precision highp float;",
    "uniform sampler2D uTex;uniform vec2 uRes;uniform float uReady;uniform float uSeed;",
    "const float K=0.34;const float CA=0.018;",
    "float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "vec2 warp(vec2 c,float asp,float k){",
    "  vec2 p=c*vec2(asp,1.0);float r2=dot(p,p);",
    "  float rmax2=0.25*(asp*asp+1.0);",
    "  return 0.5+c*(1.0+k*r2)/(1.0+k*rmax2);",
    "}",
    "void main(){",
    "  vec2 uv=gl_FragCoord.xy/uRes;vec2 c=uv-0.5;",
    "  float asp=uRes.x/uRes.y;",
    "  vec2 p=c*vec2(asp,1.0);float r2=dot(p,p);",
    "  float dr=CA*r2;",
    "  vec3 col;",
    "  col.r=texture2D(uTex,warp(c,asp,K*(1.0+dr*9.0))).r;",
    "  col.g=texture2D(uTex,warp(c,asp,K)).g;",
    "  col.b=texture2D(uTex,warp(c,asp,K*(1.0-dr*9.0))).b;",
    "  col*=uReady;",
    "  col*=1.0-0.7*pow(length(c)*1.35,2.4);",
    "  col+=(hash(gl_FragCoord.xy+uSeed)-0.5)/180.0;",
    "  gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");

  function Space(canvas) {
    this.canvas = canvas;
    this.time = 0;
    this.spinVel = 0;           // extra disk rotation from dragging, decays over time
    this.yaw = 0.6;
    this.elev = 0.13;           // camera ~7 degrees above the disk: the near edge-on view
    this.ready = 0;
    this.scale = 0.75;          // render resolution relative to CSS pixels, tuned to frame time
    this.frames = [];
    this.reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var gl = canvas.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl || !this.init(gl)) { canvas.classList.add("no-webgl"); return; }
    this.gl = gl;
    this.resize();
    var self = this;
    window.addEventListener("resize", function () { self.resize(); });
    this.start = this.last = performance.now();
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  var S = Space.prototype;

  S.init = function (gl) {
    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      return s;
    }
    function program(fsSrc, names) {
      var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      var pr = gl.createProgram();
      gl.attachShader(pr, vs); gl.attachShader(pr, fs);
      gl.bindAttribLocation(pr, 0, "p");
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return null; }
      var u = {};
      names.forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
      return { pr: pr, u: u };
    }
    this.scene = program(FS, ["uRes", "uScale", "uTime", "uYaw", "uElev"]);
    this.lens = program(LENS, ["uTex", "uRes", "uReady", "uSeed"]);
    if (!this.scene || !this.lens) return false;

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbo = gl.createFramebuffer();
    return true;
  };

  S.resize = function () {
    if (!this.gl) return;
    var gl = this.gl;
    var w = window.innerWidth, h = window.innerHeight;
    var k = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    this.canvas.width = Math.max(2, Math.round(w * k));
    this.canvas.height = Math.max(2, Math.round(h * k));
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    // The scene is drawn into a texture the size of the canvas, then through the lens.
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.canvas.width, this.canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // Size the scene from the shorter side so the black hole keeps its proportions on phones.
    this.unit = Math.min(this.canvas.width * 1.3, this.canvas.height);
    this.dirty = true;
  };

  // Dragging the timeline by px pixels spins the disk up and swings the view around the hole.
  S.spin = function (px) {
    this.spinVel = Math.max(-0.05, Math.min(0.05, this.spinVel + px * 0.00025));
    this.yaw += px * 0.0003;
    this.dirty = true;
  };

  // Lower the resolution on slow GPUs, raise it on fast ones.
  S.adapt = function (ms) {
    this.frames.push(ms);
    if (this.frames.length < 40) return;
    this.frames.sort(function (a, b) { return a - b; });
    var med = this.frames[20];
    this.frames = [];
    var next = this.scale;
    if (med > 26 && this.scale > 0.45) next = this.scale - 0.15;
    else if (med < 14 && this.scale < 1) next = this.scale + 0.1;
    if (next !== this.scale) { this.scale = Math.round(next * 100) / 100; this.resize(); }
  };

  S.loop = function (now) {
    var dt = Math.min(64, now - this.last);
    this.last = now;
    var fade = this.reduce ? 1 : Math.min(1, (now - this.start) / 2200);
    var ready = 1 - Math.pow(1 - fade, 3);
    if (ready !== this.ready) { this.ready = ready; this.dirty = true; }
    if (!this.reduce) {
      this.time += dt * 0.0003;           // slow, steady rotation
      this.yaw += dt * 0.000003;          // a very slow drift of the view
      this.dirty = true;
    }
    if (Math.abs(this.spinVel) > 1e-5) {
      this.time += this.spinVel * dt / 16;
      this.spinVel *= Math.pow(0.965, dt / 16);
      this.dirty = true;
    }
    if (this.dirty) {
      this.draw();
      if (!this.reduce) this.adapt(dt);
    }
    requestAnimationFrame(this.loop);
  };

  S.draw = function () {
    var gl = this.gl, W = this.canvas.width, H = this.canvas.height;
    this.dirty = false;
    gl.viewport(0, 0, W, H);

    var s = this.scene;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.useProgram(s.pr);
    gl.uniform2f(s.u.uRes, W, H);
    gl.uniform1f(s.u.uScale, this.unit);
    gl.uniform1f(s.u.uTime, this.time);
    gl.uniform1f(s.u.uYaw, this.yaw);
    gl.uniform1f(s.u.uElev, this.elev);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    var l = this.lens;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(l.pr);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(l.u.uTex, 0);
    gl.uniform2f(l.u.uRes, W, H);
    gl.uniform1f(l.u.uReady, this.ready);
    gl.uniform1f(l.u.uSeed, (this.time * 97.0) % 100);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  window.Space = Space;
})();
