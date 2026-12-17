/*
 * Black hole background: a full-screen WebGL shader that traces light rays through the
 * curved space around a Schwarzschild black hole. A thin accretion disk lies in the plane
 * of the timeline; its far side is lensed over and under the shadow, and the star field
 * behind is bent around it. Units: Schwarzschild radius = 1.
 */
(function () {
  "use strict";

  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

  var FS = [
    "precision highp float;",
    "uniform vec2 uRes;uniform float uScale;uniform float uTime;uniform float uYaw;uniform float uElev;uniform float uReady;",
    "float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}",
    "float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}",
    "float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);",
    "  float a=hash12(i),b=hash12(i+vec2(1.,0.)),c=hash12(i+vec2(0.,1.)),d=hash12(i+vec2(1.,1.));",
    "  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}",
    "float fbm(vec2 p){float v=0.0,a=0.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return v;}",

    // Stars and faint dust, looked up by the final direction of the bent ray
    "vec3 sky(vec3 d){",
    "  vec3 col=vec3(0.0);",
    "  for(int L=0;L<2;L++){",
    "    float sc=L==0?150.0:360.0;float th=L==0?0.975:0.985;",
    "    vec3 p=d*sc;vec3 id=floor(p);vec3 f=fract(p);",
    "    float h=hash13(id);",
    "    if(h>th){",
    "      vec3 c=vec3(hash13(id+1.7),hash13(id+3.1),hash13(id+5.3))*0.6+0.2;",
    "      float b=(h-th)/(1.0-th);",
    "      vec3 tint=mix(vec3(0.72,0.82,1.0),vec3(1.0,0.86,0.7),hash13(id+9.0));",
    "      col+=tint*smoothstep(0.16,0.0,length(f-c))*(0.35+1.6*b);",
    "    }",
    "  }",
    "  float n=fbm(vec2(atan(d.z,d.x)*2.5,d.y*5.0));",
    "  float band=exp(-pow((d.y+0.25*d.x)*3.2,2.0));",
    "  col+=vec3(0.06,0.055,0.11)*pow(n,2.5)*(0.4+1.4*band);",
    "  return col;",
    "}",

    // Accretion disk emission at point p (on the y=0 plane), seen along ray direction rd
    "vec3 disk(vec3 p,vec3 rd,out float alpha){",
    "  float r=length(p.xz);",
    "  float rin=2.6,rout=15.0;",
    "  alpha=0.0;",
    "  if(r<rin||r>rout)return vec3(0.0);",
    "  float omega=1.6*pow(r,-1.5);",
    "  float a=-uTime*omega;float ca=cos(a),sa=sin(a);",
    "  vec2 q=vec2(ca*p.x-sa*p.z,sa*p.x+ca*p.z);",
    "  float swirl=fbm(q*0.9);",
    "  float rings=0.78+0.22*sin(r*2.6+swirl*6.0);",
    "  float dens=rings*(0.6+0.6*fbm(q*1.8+swirl*1.5));",
    "  float I=pow(rin/r,1.7)*smoothstep(rin,rin+0.6,r)*smoothstep(rout,rout-7.0,r);",
    "  I*=sqrt(max(1.0-1.0/r,0.0));",
    "  vec3 vdir=normalize(vec3(-p.z,0.0,p.x));",
    "  float beta=0.55*sqrt(0.5/r);",
    "  float D=1.0/(1.0-beta*dot(vdir,-rd));",
    "  I*=pow(D,2.6);",
    "  vec3 hot=vec3(1.0,0.93,0.82),warm=vec3(1.0,0.55,0.18),cool=vec3(0.7,0.22,0.06);",
    "  float t=clamp(pow(rin/r,1.1),0.0,1.0);",
    "  vec3 c=mix(mix(cool,warm,smoothstep(0.15,0.45,t)),hot,smoothstep(0.45,0.95,t));",
    "  c*=mix(vec3(1.18,0.9,0.75),vec3(0.85,0.95,1.15),clamp((D-0.85)*2.0,0.0,1.0));",
    "  alpha=clamp(I*dens*2.6,0.0,0.97);",
    "  return c*I*dens*5.0;",
    "}",

    "void main(){",
    "  vec2 uv=(gl_FragCoord.xy-0.5*uRes)/uScale;",
    "  float dist=30.0;",
    "  vec3 ro=vec3(sin(uYaw)*cos(uElev),sin(uElev),-cos(uYaw)*cos(uElev))*dist;",
    "  vec3 fw=normalize(-ro);vec3 rt=normalize(cross(vec3(0.,1.,0.),fw));vec3 up=cross(fw,rt);",
    "  vec3 dir=normalize(fw+(uv.x*rt+uv.y*up)*0.6);",
    "  vec3 pos=ro;",
    "  vec3 hv=cross(pos,dir);float h2=dot(hv,hv);",
    "  vec3 col=vec3(0.0);float alpha=0.0;bool hole=false;",
    "  for(int i=0;i<170;i++){",
    "    float r=length(pos);",
    "    float dt=clamp(0.11*(r-0.8),0.025,1.3);",
    "    vec3 acc=-1.5*h2*pos/pow(r,5.0);",
    "    vec3 np=pos+dir*dt;",
    "    dir+=acc*dt;",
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
    "  if(!hole)col+=sky(normalize(dir))*(1.0-alpha);",
    "  col=1.0-exp(-col*0.95);",
    "  col*=uReady;",
    "  vec2 v=gl_FragCoord.xy/uRes-0.5;",
    "  col*=1.0-0.5*pow(length(v)*1.3,2.6);",
    "  gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");

  function Space(canvas) {
    this.canvas = canvas;
    this.time = 0;
    this.yaw = 0.6;
    this.elev = 0.13;           // camera ~7° above the disk: the near edge-on view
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
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    var pr = gl.createProgram();
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return false; }
    gl.useProgram(pr);
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = this.u = {};
    ["uRes", "uScale", "uTime", "uYaw", "uElev", "uReady"].forEach(function (n) { u[n] = gl.getUniformLocation(pr, n); });
    return true;
  };

  S.resize = function () {
    if (!this.gl) return;
    var w = window.innerWidth, h = window.innerHeight;
    var k = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    this.canvas.width = Math.max(2, Math.round(w * k));
    this.canvas.height = Math.max(2, Math.round(h * k));
    this.canvas.style.width = w + "px";
    this.canvas.style.height = h + "px";
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    // Size the scene from the shorter side so the black hole keeps its proportions on phones.
    this.unit = Math.min(this.canvas.width * 1.3, this.canvas.height);
    this.dirty = true;
  };

  // Moving through time spins the disk and swings the view around the hole.
  S.spin = function (px) {
    this.time += px * 0.006;
    this.yaw += px * 0.0007;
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
    var fade = this.reduce ? 1 : Math.min(1, (now - this.start) / 1800);
    var ready = 1 - Math.pow(1 - fade, 3);
    if (ready !== this.ready) { this.ready = ready; this.dirty = true; }
    if (!this.reduce) { this.time += dt * 0.00035; this.dirty = true; }
    if (this.dirty) {
      this.draw();
      if (!this.reduce) this.adapt(dt);
    }
    requestAnimationFrame(this.loop);
  };

  S.draw = function () {
    var gl = this.gl, u = this.u;
    this.dirty = false;
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uScale, this.unit);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uYaw, this.yaw);
    gl.uniform1f(u.uElev, this.elev);
    gl.uniform1f(u.uReady, this.ready);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  window.Space = Space;
})();
