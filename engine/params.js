/* Phenotype — every variable the app can offer, and which ones a photo gets. MIT, (c) 2026 Brad Stefanov (snicker02)
 * 0 always means "as in the photo". Values are in the units shown on screen. */
(function (root) {
  'use strict';
  var PH = root.PH = root.PH || {};
  var P = [], by = {};
  // wild: [low, high] a good range for Surprise me (either sign when low < 0)
  function add(id, sec, label, min, max, tip, o) { var p = Object.assign({ id: id, sec: sec, label: label, min: min, max: max, step: 1, unit: '%', tip: tip, def: 0 }, o || {}); P.push(p); by[id] = p; }
  var i;
  add('push', 'photo', 'Push it further', 0, 300, 'Multiplies every change you made. 0 is the original photo.', { def: 100 });
  for (i = 0; i < 8; i++) {
    add('c' + i + 'h', 'colors', 'Hue', -180, 180, 'turns this color into another', { unit: '°', slot: i });
    add('c' + i + 's', 'colors', 'Vividness', -100, 200, 'gray to glowing', { slot: i });
    add('c' + i + 'l', 'colors', 'Brightness', -100, 100, 'darker or lighter', { slot: i });
    add('c' + i + 'r', 'colors', 'Reach', -100, 100, 'how much of the photo it takes over', { slot: i });
  }
  for (i = 0; i < 6; i++) {
    add('r' + i + 'h', 'regions', 'Hue', -180, 180, 'turns the colors in this area', { unit: '°', slot: i });
    add('r' + i + 's', 'regions', 'Vividness', -100, 200, 'gray to glowing', { slot: i });
    add('r' + i + 'l', 'regions', 'Brightness', -100, 100, 'darker or lighter', { slot: i });
    add('r' + i + 'd', 'regions', 'Detail', -100, 300, 'smooths it out or carves it deeper', { slot: i });
    add('r' + i + 'm', 'regions', 'Melt', -100, 100, 'drips down (+) or streams up (−)', { slot: i });
    add('r' + i + 'w', 'regions', 'Ripple', 0, 100, 'waves run through it', { slot: i });
  }
  add('lt', 'light', 'Turn the light', -180, 180, 'Moves the light around the photo', { unit: '°' });
  add('ls', 'light', 'Light strength', -100, 300, 'Evens the light out, or makes it dramatic');
  add('le', 'light', 'Relief', -100, 100, 'Raises the picture like carved plaster, lit from the photo’s own light');
  add('lc', 'light', 'Contrast', -100, 200, 'Around the photo’s own middle tone');
  add('lz', 'light', 'Haze', -100, 100, 'Clears the air, or fills the distance with fog');
  add('t0', 'texture', 'Fine grain', -100, 400, 'The smallest detail');
  add('t1', 'texture', 'Small detail', -100, 400, 'Leaves, hair, bricks');
  add('t2', 'texture', 'Shapes', -100, 300, 'Medium shapes');
  add('t3', 'texture', 'Big masses', -100, 300, 'The largest light and dark areas');
  add('fa', 'structure', 'Brush along edges', 0, 100, 'Smears paint along the photo’s own edges');
  add('fw', 'structure', 'Brush angle', -90, 90, 'Turns that brush away from the edges', { unit: '°' });
  add('fd', 'structure', 'Drag', -100, 100, 'Pulls the picture around its own shapes');
  add('sb', 'structure', 'Pull or push subject', -100, 100, 'Swells or pinches the part that stands out');
  add('sw', 'structure', 'Swirl subject', -360, 360, 'Twists the picture around it', { unit: '°' });
  add('se', 'structure', 'Echo subject', 0, 100, 'Repeats it outward');
  add('nb', 'structure', 'Bend the lines', -100, 100, 'Waves run across the main line direction');
  add('nf', 'structure', 'Bend size', -100, 100, 'Long slow waves (−) or short quick ones (+)');
  add('pb', 'structure', 'Pattern', -100, 100, 'Strengthens the repeat (+), or keeps only what breaks it (−)');
  add('px', 'structure', 'Break the pattern', -100, 100, 'Slides every other row or column');
  add('sy', 'structure', 'Mirror', -100, 100, 'Copies the left side over the right (+), or the right over the left (−)');
  add('hz', 'structure', 'Reflect at the horizon', -100, 100, 'Mirrors the top below the line (+), or the bottom above it (−)');
  add('ba', 'second', 'Everything', 0, 100, 'Takes all of the second photo’s traits at once');
  add('bc', 'second', 'Its colors', 0, 150, 'Each main color becomes its match in the second photo');
  add('bl', 'second', 'Its light', 0, 100, 'Light direction, strength and contrast');
  add('bt', 'second', 'Its texture', 0, 150, 'As grainy or as smooth as the second photo');
  add('bf', 'second', 'Its lines', 0, 100, 'Brushes this photo along the second photo’s edges');
  add('bm', 'second', 'Its picture', 0, 100, 'Dissolves into the second photo, dark areas first');
  PH.params = P; PH.param = by;

  PH.defaults = function () { var v = {}; P.forEach(function (p) { v[p.id] = p.def; }); return v; };

  // which variables this photo gets. Anything not found stays off the panel.
  PH.available = function (T, B) {
    var a = {}, b = T.bands;
    P.forEach(function (p) {
      var ok = true;
      if (p.sec === 'colors') ok = p.slot < T.colors.length;
      else if (p.sec === 'regions') ok = p.slot < T.regions.length;
      else if (p.sec === 'second') ok = !!B;
      else if (p.id === 'lt' || p.id === 'ls') ok = T.light.found;
      else if (p.id === 'lz') ok = T.haze.found;
      else if (/^t\d/.test(p.id)) ok = b[+p.id[1]] > [0.004, 0.006, 0.008, 0.012][+p.id[1]];
      else if (/^s[bwe]$/.test(p.id)) ok = T.subject.found;
      else if (/^n[bf]$/.test(p.id)) ok = T.lines.found;
      else if (/^p[bx]$/.test(p.id)) ok = T.pattern.found;
      else if (p.id === 'sy') ok = T.mirror.found;
      else if (p.id === 'hz') ok = T.horizon.found;
      a[p.id] = ok;
    });
    return a;
  };

  // the five traits that say the most about this photo, for the "This photo" section and Simple
  PH.highlights = function (T) {
    var out = [], c = T.colors.map(function (c, i) { return { i: i, c: c, s: Math.sqrt(c.share) * (0.12 + c.chroma * 3) }; }).sort(function (a, b) { return b.s - a.s; });
    function put(id, label) { if (out.length < 5 && !out.some(function (x) { return x.id === id; })) out.push({ id: id, label: label }); }
    put('c' + c[0].i + 'h', c[0].c.name + (c[0].c.gray ? ': tint' : ': hue'));
    function hd(x) { var d = Math.abs(Math.atan2(x.c.lab[2], x.c.lab[1]) - Math.atan2(c[0].c.lab[2], c[0].c.lab[1])) * 180 / Math.PI; return Math.min(d, 360 - d); }
    var c1 = c.slice(1).filter(function (x) { return hd(x) > 45 && x.c.chroma > 0.03; })[0] || c[1];   // the second one from another part of the color wheel
    if (c1) put('c' + c1.i + 'h', c1.c.name + (c1.c.gray ? ': tint' : ': hue'));
    var s = [];
    if (T.pattern.found) s.push(['pb', 'Pattern', T.pattern.strength + 0.25]);
    if (T.mirror.found) s.push(['sy', 'Mirror', T.mirror.strength + 0.1]);
    if (T.horizon.found) s.push(['hz', 'Reflect at the horizon', T.horizon.strength - 0.1]);
    if (T.lines.found) s.push(['nb', 'Bend the lines', T.lines.strength + 0.05]);
    if (T.subject.found) s.push(['sw', 'Swirl subject', T.subject.strength + 0.15]);
    s.sort(function (a, b) { return b[2] - a[2]; });
    if (s[0]) put(s[0][0], s[0][1]);
    put('fa', 'Brush along edges');
    var r = T.regions.map(function (r, i) { return { i: i, r: r, s: Math.min(r.share, 0.4) * (0.4 + Math.min(1, r.tex * 15)) }; }).sort(function (a, b) { return b.s - a.s; })[0];
    if (T.light.found && T.light.fit > 0.35) put('lt', 'Turn the light');
    put('r' + r.i + 'm', r.r.name.split(',')[0] + ' area: melt');
    if (s[1]) put(s[1][0], s[1][1]);
    put('t2', 'Shapes');
    return out;
  };

  // a set of changes that suits this photo
  PH.surprise = function (T, rnd) {
    rnd = rnd || Math.random;
    var v = PH.defaults(), av = PH.available(T, null);
    function r(a, b) { return Math.round(a + rnd() * (b - a)); }
    function sg() { return rnd() < 0.5 ? -1 : 1; }
    function put(id, x) { if (av[id]) v[id] = Math.max(PH.param[id].min, Math.min(PH.param[id].max, x)); }
    // colors: turn them together by a shared angle, with one or two breaking away
    var base = r(-150, 150), odd = Math.floor(rnd() * T.colors.length), viv = r(10, 90);
    T.colors.forEach(function (c, i) {
      if (rnd() < 0.75) put('c' + i + 'h', base + r(-25, 25) + (i === odd ? (base > 0 ? -140 : 140) : 0));
      if (rnd() < 0.6) put('c' + i + 's', viv + r(-20, 20));
    });
    if (rnd() < 0.4) put('c' + odd + 'r', r(25, 70));
    var ri = Math.floor(rnd() * T.regions.length);
    if (rnd() < 0.55) put('r' + ri + 'm', sg() * r(25, 90));
    if (rnd() < 0.3) put('r' + ((ri + 1) % T.regions.length) + 'w', r(20, 70));
    if (rnd() < 0.35) put('r' + ri + 'd', r(60, 220));
    if (rnd() < 0.7) { if (rnd() < 0.25) { put('fa', r(15, 40)); put('fw', sg() * r(20, 60)); } else put('fa', r(20, 85)); }
    if (rnd() < 0.4) put('fd', sg() * r(20, 80));
    var pool = [['sb', function () { return sg() * r(30, 80); }], ['sw', function () { return sg() * r(60, 260); }], ['se', function () { return r(35, 90); }], ['nb', function () { return sg() * r(20, 75); }],
      ['pb', function () { return sg() * r(40, 100); }], ['px', function () { return sg() * r(30, 100); }], ['sy', function () { return sg() * r(70, 100); }], ['hz', function () { return sg() * r(60, 100); }]].filter(function (x) { return av[x[0]]; });
    for (var n = pool.length === 1 ? (rnd() < 0.5 ? 1 : 0) : rnd() < 0.35 ? 2 : 1; n > 0 && pool.length; n--) { var k = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; put(k[0], k[1]()); }
    if (v.nb) put('nf', r(-60, 60));
    put('t' + r(0, 3), r(40, 220));
    if (rnd() < 0.45) put('le', sg() * r(25, 75));
    if (rnd() < 0.4) put('lt', r(-180, 180));
    if (rnd() < 0.5) put('lc', r(10, 60));
    return v;
  };

  // names for the pickers and tips: "Deep blue · Hue"
  PH.fullLabel = function (p, T) {
    if (p.sec === 'colors') return ((T && T.colors[p.slot] || {}).name || 'Color ' + (p.slot + 1)) + ' · ' + p.label;
    if (p.sec === 'regions') return ((T && T.regions[p.slot] || {}).name || 'Area ' + (p.slot + 1)) + ' · ' + p.label;
    return p.label;
  };

  /* ---------- values -> shader numbers ---------- */
  PH.uniforms = function (v, T, B, limit) {
    var k = v.push / 100, D = Math.PI / 180, i, u = {};
    function g(id) { return v[id] * k / (PH.param[id].unit === '%' ? 100 : 1); }
    function m(id) { return B ? Math.max(v[id], v.ba) * k / 100 : 0; }
    var bc = m('bc'), bl = m('bl'), bt = m('bt'), match = B && bc > 0 ? PH.matchColors(T.colors, B.colors) : null;
    u.cC = new Float32Array(32); u.cR = new Float32Array(32); u.cA = new Float32Array(32);
    for (i = 0; i < 8; i++) {
      var c = T.colors[i]; if (!c) { u.cC[i * 4] = 9; continue; }
      var h = g('c' + i + 'h') * D, s = Math.max(-1, g('c' + i + 's')), a = u.cA, o = i * 4;
      u.cC.set(c.lab, o); u.cC[o + 3] = g('c' + i + 'r');
      u.cR[o] = Math.cos(h) * (1 + s); u.cR[o + 1] = Math.sin(h) * (1 + s);
      a[o] = g('c' + i + 'l') * 0.45;
      if (c.gray) { var q = Math.min(1, Math.abs(h) / 0.7 + Math.max(0, s) * 0.4) * 0.09 * (1 + s); a[o + 1] = Math.cos(h + 1) * q; a[o + 2] = Math.sin(h + 1) * q; }   // grays have no hue to turn, so they take a tint
      if (match) { var t = B.colors[match[i]].lab; a[o] += (t[0] - c.lab[0]) * bc * 0.8; a[o + 1] += (t[1] - c.lab[1]) * bc; a[o + 2] += (t[2] - c.lab[2]) * bc; }
    }
    u.rR = new Float32Array(24); u.rA = new Float32Array(24); u.rW = new Float32Array(24);
    for (i = 0; i < 6; i++) {
      o = i * 4; u.rR[o] = 1; if (!T.regions[i]) continue;
      h = g('r' + i + 'h') * D; s = Math.max(-1, g('r' + i + 's')); u.rR[o] = Math.cos(h) * (1 + s); u.rR[o + 1] = Math.sin(h) * (1 + s);
      u.rA[o] = g('r' + i + 'l') * 0.45; u.rA[o + 1] = Math.max(-1, g('r' + i + 'd')); u.rW[o] = g('r' + i + 'm'); u.rW[o + 1] = g('r' + i + 'w');
    }
    // light: the photo's own light plane is taken out and a turned, stronger or weaker one goes in
    var L = T.light, d0 = L.dir, s0 = L.slope, d1 = d0 + g('lt') * D, s1 = s0 * Math.max(-1, 1 + g('ls')), con = g('lc');
    var p1 = [Math.cos(d1) * s1, Math.sin(d1) * s1], p0 = [Math.cos(d0) * s0, Math.sin(d0) * s0];
    if (!L.found) p1 = p0.slice();
    if (bl) { var M = B.light; p1[0] += (Math.cos(M.dir) * M.slope - p0[0]) * bl; p1[1] += (Math.sin(M.dir) * M.slope - p0[1]) * bl; con += (Math.min(2.5, M.sd / Math.max(0.03, L.sd)) - 1) * bl; u.mean = (M.mean - L.mean) * bl; } else u.mean = 0;
    u.plane = [p1[0] - p0[0], p1[1] - p0[1]]; u.tone = [L.mean, Math.max(-1, con), g('le'), g('lz')]; u.reliefDir = [Math.cos(d1), Math.sin(d1)]; u.air = T.haze.air;
    u.bands = [0, 1, 2, 3].map(function (j) { var x = g('t' + j); if (bt) x += (Math.min(6, B.bands[j] / Math.max(0.004, T.bands[j])) - 1) * bt; return Math.max(-1, x); });
    u.mixB = Math.min(1, m('bm')); u.limit = limit || 0;
    // brush
    var bf = m('bf'), fa = Math.max(0, g('fa'));
    u.brush = [Math.min(3, Math.max(fa, bf * 0.8)), g('fw') * D, g('fd'), Math.min(1, bf)];
    // shape
    var S = T.subject, P2 = T.pattern;
    u.subj = [(S.x - 0.5) * T.aspect, S.y - 0.5, S.r]; u.subjA = [g('sb'), g('sw') * D, Math.max(0, g('se'))];
    u.line = [Math.cos(T.lines.angle), Math.sin(T.lines.angle), g('nb') * 0.09, 2.2 * Math.pow(4, Math.max(-1.6, Math.min(1.6, g('nf'))))];
    u.pat = P2.found ? [P2.x * T.aspect, P2.y, g('pb'), g('px')] : [1, 0, 0, 0];
    u.fold = [(T.mirror.x - 0.5) * T.aspect, Math.max(-1, Math.min(1, g('sy'))), T.horizon.y - 0.5, Math.max(-1, Math.min(1, g('hz')))];
    return u;
  };
})(typeof window !== 'undefined' ? window : globalThis);
