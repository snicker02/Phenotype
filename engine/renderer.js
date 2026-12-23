/* Phenotype — WebGL1 renderer: refine masks, grade, brush, shape. MIT, (c) 2026 Brad Stefanov (snicker02) */
(function (root) {
  'use strict';
  var PH = root.PH = root.PH || {};
  var HEAD = 'precision highp float;\nvarying vec2 uv;\n';
  var VERT = 'attribute vec2 p;uniform float uFlip;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p.x,p.y*uFlip,0.,1.);}';

  // region masks are found on a small copy; this pulls their edges onto the full-size picture's own edges
  var REFINE = HEAD + [
    'uniform sampler2D uSrc,uLow,uMask;uniform vec2 uPx;',
    'void main(){vec3 s=texture2D(uSrc,uv).rgb;vec2 b=(floor(uv/uPx-.5)+.5)*uPx;vec4 a=vec4(0.);float w=0.;',
    'for(int j=-2;j<=3;j++)for(int i=-2;i<=3;i++){vec2 q=b+vec2(float(i),float(j))*uPx,d=(q-uv)/uPx;vec3 e=texture2D(uLow,q).rgb-s;',
    'float k=exp(-dot(d,d)*.22-dot(e,e)*90.)+1e-5;a+=k*texture2D(uMask,q);w+=k;}',
    'gl_FragColor=a/w;}'].join('\n');

  var COMMON = [
    'float tri(float x){return abs(mod(x+1.,2.)-1.);}',
    // smooth (cubic B-spline) reading of a small texture with four bilinear taps
    'vec3 cub(sampler2D t,vec2 u,vec2 n){vec2 p=u*n-.5,f=fract(p);p-=f;vec2 a=(1.-f)*(1.-f)*(1.-f)/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,c=1.-a-b-d;',
    'vec2 g=a+b,h=c+d,x=(p-.5+b/g)/n,y=(p+1.5+d/h)/n;',
    'return (texture2D(t,x).rgb*g.x+texture2D(t,vec2(y.x,x.y)).rgb*h.x)*g.y+(texture2D(t,vec2(x.x,y.y)).rgb*g.x+texture2D(t,y).rgb*h.x)*h.y;}'].join('\n');

  var GRADE = HEAD + COMMON + [
    '',
    'uniform sampler2D uSrc,uL1,uL2,uL3,uL4,uM0,uM1,uB;uniform vec2 nL1,nL2,nL3,nL4,uFit;uniform float uAsp,uMean,uMixB,uLimit,uDry;',
    'uniform vec4 cC[8],cR[8],cA[8],rR[6],rA[6],uTone,uBands;uniform vec2 uPlane,uRel;uniform vec3 uAir;',
    'vec3 lim(vec3 c){if(uLimit>1.5)return mix(c,fract(c),step(vec3(1.0001),c)+step(c,vec3(-.0001)));if(uLimit>.5)return vec3(tri(c.r),tri(c.g),tri(c.b));return clamp(c,0.,1.);}',
    'vec3 toLab(vec3 c){c=mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c));',
    'vec3 m=vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005)));m=pow(max(m,1e-9),vec3(1./3.));',
    'return vec3(dot(m,vec3(.2104542553,.7936177850,-.0040720468)),dot(m,vec3(1.9779984951,-2.4285922050,.4505937099)),dot(m,vec3(.0259040371,.7827717662,-.8086757660)));}',
    'vec3 toRgb(vec3 c){vec3 m=vec3(c.x+.3963377774*c.y+.2158037573*c.z,c.x-.1055613458*c.y-.0638541728*c.z,c.x-.0894841775*c.y-1.2914855480*c.z);m=m*m*m;',
    'c=vec3(dot(m,vec3(4.0767416621,-3.3077115913,.2309699292)),dot(m,vec3(-1.2684380046,2.6097574011,-.3413193965)),dot(m,vec3(-.0041960863,-.7034186147,1.7076147010)));',
    'vec3 a=abs(c);return sign(c)*mix(a*12.92,1.055*pow(a,vec3(1./2.4))-.055,step(.0031308,a));}',
    'vec2 rot(vec2 a,vec2 r){return vec2(a.x*r.x-a.y*r.y,a.x*r.y+a.y*r.x);}',
    'float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}',
    'void main(){vec3 s=texture2D(uSrc,uv).rgb;if(uDry>.5){gl_FragColor=vec4(s,1.);return;}',
    'vec4 m0=texture2D(uM0,uv),m1=texture2D(uM1,uv);float ms=dot(m0,vec4(1.))+m1.r+m1.g+1e-4;m0/=ms;m1.rg/=ms;',
    // texture scales
    'vec3 l1=cub(uL1,uv,nL1),l2=cub(uL2,uv,nL2),l3=cub(uL3,uv,nL3),l4=cub(uL4,uv,nL4);',
    'vec3 b0=s-l1,b1=l1-l2,b2=l2-l3,b3=l3-l4;',
    'float rd=dot(m0,vec4(rA[0].y,rA[1].y,rA[2].y,rA[3].y))+m1.r*rA[4].y+m1.g*rA[5].y;',
    'vec3 c=s+uBands.x*b0+uBands.y*b1+uBands.z*b2+uBands.w*b3+rd*(b0+b1+b2);',
    // haze: the dark channel stands in for distance
    'float hz=uTone.w,far=clamp(m1.b*1.15,0.,1.);if(hz>0.)c=mix(c,uAir,clamp(hz*(.25+.9*far),0.,1.));else if(hz<0.){float t=max(.18,1.+hz*far*.9);c=(c-uAir)/t+uAir;}',
    'c=lim(c);vec3 lab=toLab(c),o=toLab(s);',
    // main colors: soft membership from the original pixel, so changes never chase each other
    'float wa=0.,wb=0.,mn=1e9;float e[8];for(int i=0;i<8;i++){vec3 d=o-cC[i].xyz;d.x*=.75;e[i]=dot(d,d);mn=min(mn,e[i]);}',
    'vec3 add=vec3(0.),cen0=vec3(0.),cen1=vec3(0.);vec2 ab=vec2(0.);',
    'for(int i=0;i<8;i++){float a=exp(-(e[i]-mn)/.0022),b=exp(min(60.,-(e[i]-mn)/.0022+cC[i].w*22.));if(cC[i].x>5.){a=0.;b=0.;}',
    'wa+=a;wb+=b;cen0+=a*cC[i].xyz;cen1+=b*cC[i].xyz;add+=b*cA[i].xyz;}',
    'vec3 sh=cen1/wb-cen0/wa;lab+=sh;',
    'for(int i=0;i<8;i++){float b=exp(min(60.,-(e[i]-mn)/.0022+cC[i].w*22.));if(cC[i].x>5.)b=0.;ab+=b*rot(lab.yz,cR[i].xy);}',
    'lab.yz=ab/wb;lab+=add/wb;',
    // regions
    'vec2 r=vec2(0.);float dl=0.;for(int i=0;i<4;i++){float m=i==0?m0.x:i==1?m0.y:i==2?m0.z:m0.w;r+=m*rot(lab.yz,rR[i].xy);dl+=m*rA[i].x;}',
    'r+=m1.r*rot(lab.yz,rR[4].xy)+m1.g*rot(lab.yz,rR[5].xy);dl+=m1.r*rA[4].x+m1.g*rA[5].x;lab.yz=r;lab.x+=dl;',
    // light
    'vec2 q=(uv-.5)*vec2(uAsp,1.);lab.x+=dot(q,uPlane)*clamp(lab.x*1.6,0.,1.)+uMean;',
    'if(uTone.z!=0.){vec2 h=1.6/nL2;vec2 gr=vec2(lum(cub(uL2,uv+vec2(h.x,0.),nL2))-lum(cub(uL2,uv-vec2(h.x,0.),nL2)),lum(cub(uL2,uv+vec2(0.,h.y),nL2))-lum(cub(uL2,uv-vec2(0.,h.y),nL2)));',
    'vec2 o2=uRel*vec2(1./uAsp,1.)*.0016;float rl=dot(gr,-uRel)+.55*(lum(texture2D(uSrc,uv-o2).rgb)-lum(texture2D(uSrc,uv+o2).rgb));lab.x+=uTone.z*2.4*rl/(1.+3.*abs(rl));}',
    'lab.x=uTone.x+(lab.x-uTone.x)*(1.+uTone.y);',
    'c=lim(toRgb(lab));',
    'if(uMixB>0.){vec3 b=texture2D(uB,(uv-.5)*uFit+.5).rgb;c=mix(c,b,smoothstep(0.,.3,uMixB*1.3-lum(s)));}',
    'gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,1.);}'].join('\n');

  // paint pulled along the edge directions (line integral convolution), after an optional drag around the shapes
  var BRUSH = HEAD + [
    'uniform sampler2D uTex,uF,uFB;uniform vec4 uBrush;uniform vec2 uA,uFit;',
    'vec2 dir(vec2 p){vec2 a=texture2D(uF,p).rg*2.-1.;if(uBrush.w>0.)a=mix(a,texture2D(uFB,(p-.5)*uFit+.5).rg*2.-1.,uBrush.w);float t=.5*atan(a.y,a.x+1e-6)+uBrush.y;return vec2(cos(t),sin(t));}',
    'void main(){vec2 p=uv;if(uBrush.z!=0.)for(int i=0;i<14;i++)p-=(texture2D(uF,p).ba*2.-1.)*uBrush.z*.011*uA;',
    'vec3 c=texture2D(uTex,p).rgb;if(uBrush.x>0.){float st=.0021*uBrush.x+.0002,w=1.;vec2 d0=dir(p);',
    'for(int s=0;s<2;s++){vec2 q=p,d=s==0?d0:-d0;for(int i=1;i<=22;i++){q+=d*st*uA;vec2 n=dir(q);d=dot(n,d)<0.?-n:n;float k=1.-float(i)/23.;c+=k*texture2D(uTex,q).rgb;w+=k;}}c/=w;}',
    'gl_FragColor=vec4(c,1.);}'].join('\n');

  // geometry. Works in p = (x·aspect, y) from the center; every step maps an output point to where it reads from.
  var SHAPE = HEAD + [
    'uniform sampler2D uTex,uM0,uM1;uniform float uAsp,uProbe,uTime;uniform vec4 rW[6],uLine,uPat,uFold;uniform vec3 uSubj,uSubjA;',
    'float tri(float x){return abs(mod(x+1.,2.)-1.);}',
    'vec2 toUv(vec2 p){vec2 q=p/vec2(uAsp,1.)+.5;return vec2(tri(q.x),tri(q.y));}',
    'float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(fract(sin(i*127.1)*43758.5),fract(sin((i+1.)*127.1)*43758.5),f);}',
    'vec2 mw(vec2 u){vec4 a=texture2D(uM0,u),b=texture2D(uM1,u);return a.x*rW[0].xy+a.y*rW[1].xy+a.z*rW[2].xy+a.w*rW[3].xy+b.x*rW[4].xy+b.y*rW[5].xy;}',
    'vec2 warp(vec2 p){',
    'if(uPat.w!=0.){float l=length(uPat.xy);vec2 d=uPat.xy/l;float k=floor(dot(p,d)/l+.5);p+=vec2(-d.y,d.x)*uPat.w*l*.9*(mod(k,2.)*2.-1.);}',
    'if(uSubjA.x!=0.||uSubjA.y!=0.){vec2 d=p-uSubj.xy;float r=length(d)/uSubj.z,f=exp(-r*r*.75);float a=uSubjA.y*f,c=cos(a),s=sin(a);d=mat2(c,s,-s,c)*d;d*=uSubjA.x>0.?1./(1.+uSubjA.x*1.4*f):1.-uSubjA.x*1.6*f;p=uSubj.xy+d;}',
    'if(uLine.z!=0.){float t=dot(p,uLine.xy)*uLine.w*6.2832;p+=vec2(-uLine.y,uLine.x)*uLine.z*(sin(t)+.35*sin(t*2.1+1.3));}',
    'vec2 u=toUv(p),m=mw(u);if(m.x!=0.){float g=.35+.65*n1(p.x*26.)+.5*n1(p.x*7.+9.);float y=m.x*.2*g;m=max(abs(m),abs(mw(toUv(p-vec2(0.,y*.6)))))*sign(m.x+1e-6);p.y-=m.x*.2*g;}',
    'm=mw(toUv(p));if(m.y>0.)p+=m.y*.028*vec2(sin(p.y*46.+2.*sin(p.x*9.)),cos(p.x*40.+2.*sin(p.y*11.)));',
    'return p;}',
    'vec3 S(vec2 p){p=warp(p);vec3 c=texture2D(uTex,toUv(p)).rgb;',
    'if(uPat.z!=0.){vec3 a=(c+texture2D(uTex,toUv(p+uPat.xy)).rgb+texture2D(uTex,toUv(p-uPat.xy)).rgb)/3.;c=uPat.z>0.?mix(c,a+(a-.5)*.35*min(uPat.z,1.),min(uPat.z,1.)):mix(c,.5+(c-a)*2.2,min(-uPat.z,1.));}return c;}',
    'vec3 M(vec2 p){float f=uFold.y,x=p.x-uFold.x;vec3 c=S(p);if(f*x>0.)c=mix(c,S(vec2(uFold.x-x,p.y)),abs(f)*smoothstep(0.,.004,abs(x)));return c;}',
    'void main(){vec2 p=(uv-.5)*vec2(uAsp,1.);',
    'if(uProbe>.5){vec2 q=toUv(warp(p))*255.;gl_FragColor=vec4(floor(q.x)/255.,fract(q.x),floor(q.y)/255.,fract(q.y));return;}',
    'vec3 c=M(p);float y=p.y-uFold.z;if(uFold.w*y>0.){float r=abs(y);vec2 q=vec2(p.x+sin(y*150./(1.+r*5.))*r*.05,uFold.z-y*1.02);c=mix(c,M(q)*(uFold.w>0.?.93:1.),abs(uFold.w)*smoothstep(0.,.006,r));}',
    'if(uSubjA.z>0.){vec3 e=c;for(int i=1;i<=5;i++){float k=float(i);vec2 q=uSubj.xy+(p-uSubj.xy)/(1.+k*.2*min(1.5,uSubjA.z+.25));float w=min(1.,uSubjA.z*1.2)*pow(.8,k);vec2 d=(q-uSubj.xy)/uSubj.z;w*=exp(-dot(d,d)*.55);vec3 z=S(q);e=mix(e,mix(max(e,z),z,.35),w);}c=e;}',
    'gl_FragColor=vec4(c,1.);}'].join('\n');
  var COPY = HEAD + 'uniform sampler2D uTex;void main(){gl_FragColor=vec4(texture2D(uTex,uv).rgb,1.);}';
  PH.shaders = { vert: VERT, refine: REFINE, grade: GRADE, brush: BRUSH, shape: SHAPE, copy: COPY };

  PH.Renderer = function (canvas) {
    var gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error('This browser has no WebGL.');
    var R = this, prog = {}, tex = {}, fbo = {}, T = null, B = null; R.gl = gl;
    R.maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 8192);
    function build(name, fs) {
      function sh(t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getShaderInfoLog(x)); return x; }
      var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
      prog[name] = { p: p, u: {} };
    }
    function init() {
      prog = {}; tex = {}; fbo = {};
      ['refine', 'grade', 'brush', 'shape', 'copy'].forEach(function (n) { build(n, PH.shaders[n]); });
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disable(gl.DITHER); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      put('none', 1, 1, new Uint8Array([128, 128, 128, 255]));
    }
    function put(name, w, h, data) {
      var t = tex[name] || (tex[name] = { t: gl.createTexture() }); t.w = w; t.h = h; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t);
      if (data && data.getContext) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data || null);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
      return t;
    }
    function drop(name) { if (tex[name]) { gl.deleteTexture(tex[name].t); delete tex[name]; } if (fbo[name]) { gl.deleteFramebuffer(fbo[name]); delete fbo[name]; } }
    function target(name, w, h) {
      var t = tex[name]; if (!t || t.w !== w || t.h !== h) { t = put(name, w, h, null); if (!fbo[name]) fbo[name] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[name]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.t, 0); }
      return name;
    }
    function draw(name, out, w, h, un, sam) {
      var P = prog[name], unit = 0, k; gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? fbo[out] : null); gl.viewport(0, 0, w, h);
      function loc(n) { return n in P.u ? P.u[n] : (P.u[n] = gl.getUniformLocation(P.p, n)); }
      gl.uniform1f(loc('uFlip'), out ? 1 : -1);
      for (k in sam) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, (tex[sam[k]] || tex.none).t); gl.uniform1i(loc(k), unit++); }
      for (k in un) { var v = un[k], l = loc(k); if (typeof v === 'number') gl.uniform1f(l, v); else if (v instanceof Float32Array) gl.uniform4fv(l, v); else gl['uniform' + v.length + 'fv'](l, v); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    init();

    // src: canvas (preview size); t: PH.analyze result
    R.setPhoto = function (src, t) {
      T = t; R.src = src; put('src', src.width, src.height, src);
      t.levels.forEach(function (l, i) { put('L' + (i + 1), l.w, l.h, l.data); });
      put('m0', t.w, t.h, t.mask0); put('m1', t.w, t.h, t.mask1); put('flow', t.w, t.h, t.flow);
      refine('');
    };
    R.setSecond = function (src, t) { B = t; R.srcB = src; if (!t) { drop('b'); drop('flowB'); return; } put('b', src.width, src.height, src); put('flowB', t.w, t.h, t.flow); };
    function refine(x) {
      var s = tex['src' + x], w = s.w, h = s.h;
      ['m0', 'm1'].forEach(function (m) { target(m + 'r' + x, w, h); draw('refine', m + 'r' + x, w, h, { uPx: [1 / T.w, 1 / T.h] }, { uSrc: 'src' + x, uLow: 'L1', uMask: m }); });
    }
    function run(u, w, h, x, probe) {
      var s = tex['src' + x], n = function (i) { return [T.levels[i].w, T.levels[i].h]; }, fit = [1, 1];
      if (B) { var r = T.aspect / B.aspect; fit = r > 1 ? [1, 1 / r] : [r, 1]; }
      // the grade runs at the output's size, or the photo's when that is smaller
      var gw = Math.min(w, s.w), gh = Math.min(h, s.h);
      target('g' + x, gw, gh);
      draw('grade', 'g' + x, gw, gh, { nL1: n(0), nL2: n(1), nL3: n(2), nL4: n(3), uFit: fit, uAsp: T.aspect, uMean: u.mean, uMixB: B ? u.mixB : 0, uLimit: u.limit, uDry: u.dry ? 1 : 0, 'cC[0]': u.cC, 'cR[0]': u.cR, 'cA[0]': u.cA, 'rR[0]': u.rR, 'rA[0]': u.rA, uTone: u.tone, uBands: u.bands, uPlane: u.plane, uRel: u.reliefDir, uAir: u.air },
        { uSrc: 'src' + x, uL1: 'L1', uL2: 'L2', uL3: 'L3', uL4: 'L4', uM0: 'm0r' + x, uM1: 'm1r' + x, uB: 'b' });
      var last = 'g' + x;
      if (!u.dry && (u.brush[0] > 0 || u.brush[2] !== 0)) { target('f' + x, gw, gh); draw('brush', 'f' + x, gw, gh, { uBrush: u.brush, uA: [1 / Math.sqrt(T.aspect), Math.sqrt(T.aspect)], uFit: fit }, { uTex: last, uF: 'flow', uFB: 'flowB' }); last = 'f' + x; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (u.dry) draw('copy', null, w, h, {}, { uTex: last });
      else draw('shape', null, w, h, shapeU(u, 0), { uTex: last, uM0: 'm0', uM1: 'm1' });
    }
    function shapeU(u, probe) { return { uAsp: T.aspect, uProbe: probe, 'rW[0]': u.rW, uLine: u.line, uPat: u.pat, uFold: u.fold, uSubj: u.subj, uSubjA: u.subjA }; }
    R.render = function (u, w, h) { if (T && !gl.isContextLost()) run(u, w, h, ''); };
    // where on the photo an output point comes from
    R.probe = function (u, x, y) {
      target('probe', 128, 128); draw('shape', 'probe', 128, 128, shapeU(u, 1), { uTex: 'none', uM0: 'm0', uM1: 'm1' });
      var b = new Uint8Array(4); gl.readPixels(Math.min(127, Math.floor(x * 128)), Math.min(127, Math.floor(y * 128)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
      return [(b[0] + b[1] / 255) / 255, (b[2] + b[3] / 255) / 255];
    };
    // full-size work: a bigger copy of the photo goes in for this, and comes out after
    R.beginBig = function (src) { put('srcX', src.width, src.height, src); refine('X'); };
    R.renderBig = function (u, w, h) { run(u, w, h, 'X'); };
    R.endBig = function () { ['srcX', 'm0rX', 'm1rX', 'gX', 'fX'].forEach(drop); };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', function () { init(); if (T) R.setPhoto(R.src, T); if (B) R.setSecond(R.srcB, B); if (R.onRestore) R.onRestore(); });
  };
})(typeof window !== 'undefined' ? window : globalThis);
