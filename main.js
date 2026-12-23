/* Phenotype — app: loading, the panels built from the photo, history, animation, export. MIT, (c) 2026 Brad Stefanov (snicker02) */
(function () {
  'use strict';
  var PH = window.PH, VERSION = '1.0.1', $ = function (id) { return document.getElementById(id); };
  var V = PH.defaults(), T = null, B = null, full = null, prev = null, fullB = null, limit = 0;
  var kit = null, R = null, cv = $('cv'), view = $('viewer'), Z = { s: 1, x: 0, y: 0 }, base = { w: 1, h: 1 };
  var FULL = matchMedia('(pointer: coarse)').matches ? 3072 : 4096, PREV = 1600;
  var hist = [], hi = -1, high = [], playing = false, clock = 0, lastT = 0, dirty = true, comparing = false, cancelled = false, busyN = false;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function toast(m) { if (kit) kit.toast(m); }
  function canvasOf(src, w, h, max) { var k = Math.min(1, max / Math.max(w, h)), c = el('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c; }

  /* ---------- rows ---------- */
  function row(id, p, label, wide) {
    var r = el('div', 'row'), l = el('label'), i = el('input'), v = el('span', 'val'); if (wide) r.dataset.wide = '';
    l.textContent = label; l.htmlFor = id; i.type = 'range'; i.id = id; i.min = p.min; i.max = p.max; i.step = p.step;
    i.defaultValue = p.def; i.value = V[p.id]; i.dataset.p = p.id; i.dataset.tip = p.tip; v.id = id + 'V'; v.textContent = show(p, V[p.id]);
    r.appendChild(l); r.appendChild(i); r.appendChild(v); return r;
  }
  function show(p, v) { return (v > 0 && p.min < 0 ? '+' : '') + v + p.unit; }
  var ROWS = {}, HEADS = {}, SEC = { photo: $('secPhoto'), colors: $('secColors'), regions: $('secRegions'), light: $('secLight'), texture: $('secTexture'), structure: $('secStructure'), second: $('secSecond') };
  PH.params.forEach(function (p) {
    if (p.slot != null) {
      var key = p.sec + p.slot;
      if (!HEADS[key]) {
        var ids = PH.params.filter(function (q) { return q.sec === p.sec && q.slot === p.slot; }).map(function (q) { return q.id; });
        var h = HEADS[key] = el('div', 'ph-head', '<i></i><b></b><small></small><button type="button" title="Show where this is in the photo">Show</button>'); h.dataset.with = ids.join(' ');
        h.lastChild.addEventListener('click', function () { flash(p.sec === 'colors' ? 'c' : 'r', p.slot); }); SEC[p.sec].appendChild(h);
      }
    }
    var r = ROWS[p.id] = row(p.id, p, p.label, p.label.length > 14); SEC[p.sec].insertBefore(r, p.id === 'push' ? $('bSaveT').parentNode : null);
  });
  function note(sec, id) { var n = el('p', 'ph-none'); n.id = id; SEC[sec].appendChild(n); return n; }
  var noteL = note('light', 'noteL'), noteT = note('texture', 'noteT'), noteS = note('structure', 'noteS');
  // animation tracks
  var TR = [0, 1, 2];
  TR.forEach(function (k) {
    var n = k + 1, s = $('secAnim');
    s.appendChild(el('div', 'row', '<label for="aP' + k + '">Trait ' + n + '</label><select id="aP' + k + '" data-tip="A variable that moves by itself"><option value="">None</option></select>')).dataset.wide = '';
    s.appendChild(el('div', 'row', '<label for="aA' + k + '">Swing ' + n + '</label><input type="range" id="aA' + k + '" min="-100" max="100" step="1" value="40" data-tip="How far it moves from where its slider is"><span class="val" id="aA' + k + 'V">+40%</span>')).dataset.wide = '';
    s.appendChild(el('div', 'row', '<label for="aW' + k + '">Motion ' + n + '</label><select id="aW' + k + '" data-tip="How it moves over one loop"><option value="sin">Sway</option><option value="sin2">Sway twice</option><option value="up">Out and back</option><option value="turn">All the way round</option></select>'));
  });
  $('secAnim').appendChild(el('div', 'row', '<label for="aLen">Loop length</label><input type="range" id="aLen" min="2" max="20" step="1" value="6" data-tip="Seconds before it repeats"><span class="val" id="aLenV">6 s</span>')).dataset.wide = '';

  /* ---------- kit ---------- */
  var LV = {
    simple: ['top.open', 'top.random', 'top.undo', 'top.reset', 'top.export', 'reading', 'h0', 'h1', 'h2', 'h3', 'h4', 'push', 'tool.cmp', 'tool.fit'],
    labels: { open: 'Choose photo', random: 'Surprise me', reset: 'Start over', export: 'Save' },
    save: function () { if (T) exportImage({ w: full.width, h: full.height, ext: 'png', mime: 'image/png' }); else toast('Choose a photo first'); },
    items: [{ id: 'tool.cmp', label: 'Hold for original', tip: 'Shows the photo as it was while you hold it', els: [$('tCmp')] }, { id: 'tool.fit', label: 'Fit', tip: 'Zoom back out', els: [$('tFit')] }, { id: 'tool.play', label: 'Play button', els: [$('tPlay')] }],
    same: {}, ignore: [], onChange: function (l) { LV.ignore = l === 'simple' ? PH.params.map(function (p) { return p.id; }).concat(['sLimit', 'sDrag', 'aP0', 'aP1', 'aP2', 'aA0', 'aA1', 'aA2', 'aW0', 'aW1', 'aW2', 'aLen']) : BASE_IGNORE; setTimeout(layout, 0); }
  }, BASE_IGNORE = ['aA0', 'aA1', 'aA2', 'aW0', 'aW1', 'aW2', 'aLen', 'sDrag'];
  function initKit() {
    kit = SnickerKit.create({
      app: 'Phenotype', version: VERSION, viewer: view,
      about: 'Upload a photo and the app reads it: main colors, areas, light, texture and structure. Each thing it finds becomes a variable. Drag on the photo to change the color under the pointer.',
      sections: [{ id: 'photo', title: 'This photo', icon: 'sparkle', el: $('secPhoto') }, { id: 'colors', title: 'Colors', icon: 'color', el: $('secColors') }, { id: 'regions', title: 'Areas', icon: 'shape', el: $('secRegions') },
        { id: 'light', title: 'Light', icon: 'light', el: $('secLight') }, { id: 'texture', title: 'Texture', icon: 'detail', el: $('secTexture') }, { id: 'structure', title: 'Structure', icon: 'warp', el: $('secStructure') },
        { id: 'second', title: 'Second photo', icon: 'layers', el: $('secSecond') }, { id: 'anim', title: 'Animate', icon: 'anim', el: $('secAnim') }, { id: 'view', title: 'View', icon: 'lens', el: $('secView') }],
      actions: { open: function () { $('fA').click(); }, random: function () { if (need()) { setAll(PH.surprise(T)); commit(); } }, reset: function () { setAll(PH.defaults()); limit = 0; $('sLimit').value = '0'; stopAnim(); commit(); }, shelf: function () { /* SnickerShelf.mount listens to the button */ } },
      presetFiles: false,
      presets: PH.looks.map(function (l) { return { name: l[0], run: function () { if (need()) { setAll(Object.assign(PH.defaults(), l[1](T))); commit(); } } }; }),
      levels: LV,
      history: { undo: function () { step(-1); }, redo: function () { step(1); }, state: function () { return { undo: hi > 0, redo: hi < hist.length - 1 }; } },
      export: {
        run: function (o) { if (need()) exportImage(o); }, maxSize: R ? R.maxSize : 4096,
        source: function () { return full ? [full.width, full.height] : [1500, 1000]; }, aspect: function () { return full ? full.width / full.height : 1.5; },
        extra: [{ label: 'MP4 video', run: function (o) { exportVideo(o, ['mp4']); } }, { label: 'WebM video', run: function (o) { exportVideo(o, ['webm']); } }]
      },
      keys: [['Drag on the photo', 'Sideways: hue · up / down: brightness'], ['Tap / click', 'Show what is there'], ['Wheel / pinch', 'Zoom'], ['Right-drag / two fingers', 'Move the photo'], ['O (hold)', 'Original'], ['Space', 'Play / pause'], ['0', 'Fit']]
    });
    $('panels').hidden = true;
    if (!window.SnickerShelf && kit.shelfButton) kit.shelfButton.hidden = true;   // offline: nothing to open
    if (window.SnickerShelf && kit.shelfButton) SnickerShelf.mount({ app: 'Phenotype', button: kit.shelfButton, onImage: function (f) { loadFile(f); }, getImage: function () { if (!T) throw new Error('choose a photo first'); return imageBlob(full.width, full.height, 'image/png'); }, getMeta: function () { return { name: 'phenotype.png' }; } });
  }
  function need() { if (T) return true; toast('Choose a photo first'); return false; }

  /* ---------- values and history ---------- */
  function paint(id) {
    var p = PH.param[id], t = show(p, V[id]);
    [id].concat(high.filter(function (h) { return h.id === id; }).map(function (h) { return h.row; })).forEach(function (n) { var i = $(n); if (!i) return; if (+i.value !== V[id]) i.value = V[id]; var o = $(n + 'V'); if (o) o.textContent = t; });
  }
  function set(id, v) { var p = PH.param[id]; v = Math.max(p.min, Math.min(p.max, Math.round(v / p.step) * p.step)); if (!isFinite(v)) return; V[id] = v; paint(id); dirty = true; }
  function setAll(o) { PH.params.forEach(function (p) { if (o[p.id] != null) set(p.id, +o[p.id]); }); }
  function snap() { return JSON.stringify([V, limit]); }
  function commit() { var s = snap(); if (hi >= 0 && hist[hi] === s) return; hist = hist.slice(0, hi + 1); hist.push(s); if (hist.length > 200) hist.shift(); hi = hist.length - 1; if (kit) kit.syncHistory(); }
  function step(d) { if (hi + d < 0 || hi + d >= hist.length) return; hi += d; var s = JSON.parse(hist[hi]); setAll(s[0]); limit = s[1]; $('sLimit').value = String(limit); dirty = true; }
  document.addEventListener('input', function (e) { var id = e.target.dataset && e.target.dataset.p; if (id) set(id, +e.target.value); else if (/^a[AL]/.test(e.target.id)) animText(e.target); });
  document.addEventListener('change', function (e) { var t = e.target; if (t.dataset && t.dataset.p) commit(); else if (t.id === 'sLimit') { limit = +t.value; dirty = true; commit(); } else if (/^aP/.test(t.id)) { if (t.value && !playing) play(true); dirty = true; } });
  function animText(i) { $(i.id + 'V').textContent = i.id === 'aLen' ? i.value + ' s' : (i.value > 0 ? '+' : '') + i.value + '%'; dirty = true; }

  /* ---------- reading a photo ---------- */
  function busy(text, prog) { $('busy').hidden = !text; busyN = !!text; if (text) { $('busyT').textContent = text; $('busyP').hidden = $('busyX').hidden = !prog; $('busyP').firstChild.style.width = '0'; } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms || 30); }); }
  async function decode(f) {
    if (window.createImageBitmap) try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { /* try an <img> */ }
    return new Promise(function (ok, no) { var u = URL.createObjectURL(f), i = new Image(); i.onload = function () { URL.revokeObjectURL(u); ok(i); }; i.onerror = function () { URL.revokeObjectURL(u); no(new Error('That file could not be opened as a picture.')); }; i.src = u; });
  }
  async function loadFile(f, second) {
    if (!f || busyN) return; busy('Opening…'); await wait();
    try { var im = await decode(f); await use(canvasOf(im, im.width, im.height, FULL), second); } catch (e) { console.error(e); toast(e.message && /picture/.test(e.message) ? e.message : 'That photo could not be opened.'); }
    busy('');
  }
  function read(c) { var a = canvasOf(c, c.width, c.height, 360), t = PH.analyze(a.getContext('2d').getImageData(0, 0, a.width, a.height).data, a.width, a.height); t.small = a; return t; }
  async function use(c, second) {
    if (!R) return toast('This app needs WebGL, which this browser has turned off.');
    busy('Reading your photo…'); await wait();
    var t = read(c);
    if (second) { fullB = c; B = t; R.setSecond(canvasOf(c, c.width, c.height, PREV), t); if (!PH.params.some(function (p) { return p.sec === 'second' && V[p.id]; })) set('bc', 100); }
    else { full = c; prev = canvasOf(c, c.width, c.height, PREV); T = t; R.setPhoto(prev, t); stopAnim(); setAll(PH.defaults()); limit = 0; $('sLimit').value = '0'; $('welcome').hidden = true; document.body.classList.remove('ph-empty'); }
    panels(); if (!second) { hist = []; hi = -1; } commit(); fit(); busy('');
    if (!second) kit.openSection('photo');
  }
  function colorMap(t) {
    if (t.colorMap) return t.colorMap; var n = t.w * t.h, d = t.small.getContext('2d').getImageData(0, 0, t.w, t.h).data, m = t.colorMap = new Uint8Array(n);
    for (var i = 0; i < n; i++) { var c = PH.rgb2lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), b = 1e9; t.colors.forEach(function (q, k) { var e = Math.pow((c[0] - q.lab[0]) * 0.75, 2) + Math.pow(c[1] - q.lab[1], 2) + Math.pow(c[2] - q.lab[2], 2); if (e < b) { b = e; m[i] = k; } }); }
    return m;
  }

  /* ---------- panels made from the photo ---------- */
  function panels() {
    var av = PH.available(T, B), pct = function (x) { return Math.max(1, Math.round(x * 100)) + '% of the photo'; };
    PH.params.forEach(function (p) { ROWS[p.id].hidden = !av[p.id]; $(p.id).dataset.tip = p.slot == null ? p.tip : PH.fullLabel(p, T).split(' · ')[0] + ': ' + p.tip; });
    [['colors', 8], ['regions', 6]].forEach(function (s) { for (var i = 0; i < s[1]; i++) { var h = HEADS[s[0] + i], x = T[s[0]][i]; h.hidden = !x; if (x) { h.children[0].style.background = x.hex; h.children[1].textContent = x.name; h.children[2].textContent = pct(x.share); } } });
    // reading
    var bar = $('bar'); bar.innerHTML = '';
    T.colors.forEach(function (c, i) { var b = el('button'); b.type = 'button'; b.style.background = c.hex; b.style.flexGrow = Math.max(0.05, c.share); b.title = c.name + ', ' + pct(c.share); b.setAttribute('aria-label', b.title); b.addEventListener('click', function () { chip(c.hex, b.title); flash('c', i); }); bar.appendChild(b); });
    var f = [T.colors.length + ' main color' + (T.colors.length > 1 ? 's' : ''), T.regions.length + ' areas'];
    if (T.light.found) f.push('light from the ' + from(T.light.dir)); if (T.haze.found) f.push('haze'); if (T.subject.found) f.push('a clear subject');
    if (T.lines.found) f.push('lines running ' + slope(T.lines.angle)); if (T.pattern.found) f.push('a repeating pattern'); if (T.mirror.found) f.push('mirror symmetry'); if (T.horizon.found) f.push('a horizon');
    $('found').textContent = 'Found ' + f.slice(0, -1).join(', ') + ' and ' + f[f.length - 1] + '.';
    // the five that matter most: fresh rows, so the kit picks up their new names and ranges
    high.forEach(function (h) { var i = $(h.row); [cellOf(h.row), i && i.closest('.row')].forEach(function (n) { if (n) n.remove(); }); });
    Object.keys(LV.same).forEach(function (k) { delete LV.same[k]; });
    var pushCell = cellOf('push') || ROWS.push;
    high = PH.highlights(T).map(function (h, i) {
      h.row = 'h' + i; LV.same[h.id] = h.row; SEC.photo.insertBefore(row(h.row, PH.param[h.id], h.label, true), pushCell); return h;
    });
    function miss(n, a) { a = a.filter(Boolean); n.textContent = a.length ? 'Not offered for this photo: ' + a.join(', ') + '.' : ''; n.hidden = !a.length; }
    miss(noteL, [!av.lt && 'light direction (it is even all over)', !av.lz && 'haze (the air is clear)']);
    miss(noteT, ['t0', 't1', 't2', 't3'].filter(function (k) { return !av[k]; }).map(function (k) { return PH.param[k].label.toLowerCase(); }));
    miss(noteS, [!av.sb && 'a single subject', !av.nb && 'a main line direction', !av.pb && 'a repeating pattern', !av.sy && 'mirror symmetry', !av.hz && 'a horizon']);
    $('bSwap').disabled = $('bDropB').disabled = !B; $('thumbB').hidden = !B; $('bPickB').textContent = B ? 'Change second photo' : 'Choose second photo';
    if (B) { var x = $('thumbB').getContext('2d'), k = Math.max(96 / B.w, 72 / B.h); x.drawImage(B.small, 48 - B.w * k / 2, 36 - B.h * k / 2, B.w * k, B.h * k); }
    TR.forEach(function (k) { var s = $('aP' + k), v = s.value; s.innerHTML = '<option value="">None</option>'; PH.params.forEach(function (p) { if (av[p.id]) { var o = el('option'); o.value = p.id; o.textContent = PH.fullLabel(p, T); s.appendChild(o); } }); s.value = av[v] ? v : ''; });
    // tell the kit rows came and went
    Object.keys(SEC).concat('anim').forEach(function (k) { (SEC[k] || $('secAnim')).dispatchEvent(new Event('change')); });
    setTimeout(function () { if (kit) { kit.setLevel(kit.level); kit.refit(); } }, 80);
  }
  function cellOf(id) { return SEC.photo.querySelector('[data-sk-key="a.' + id + '"]'); }
  function from(a) { var d = ['right', 'lower right', 'bottom', 'lower left', 'left', 'upper left', 'top', 'upper right']; return d[(Math.round(a / (Math.PI / 4)) + 8) % 8]; }
  function slope(a) { a = ((a * 180 / Math.PI) % 180 + 180) % 180; return a < 20 || a > 160 ? 'across' : a > 70 && a < 110 ? 'up and down' : 'diagonally'; }

  /* ---------- show where ---------- */
  var flashT = 0, chipT = 0;
  function flash(kind, k) {
    var o = $('over'), x = o.getContext('2d'), m = kind === 'c' ? colorMap(T) : T.regionMap, d = T.small.getContext('2d').getImageData(0, 0, T.w, T.h), p = d.data; o.width = T.w; o.height = T.h;
    for (var i = 0; i < m.length; i++) if (m[i] !== k) { var g = (p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11) * 0.22; p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = g; }
    x.putImageData(d, 0, 0); o.classList.add('on'); clearTimeout(flashT); flashT = setTimeout(function () { o.classList.remove('on'); }, 1100);
  }
  function chip(hex, text, keep) { $('chip').hidden = false; $('chip').children[0].style.background = hex; $('chip').children[1].textContent = text; clearTimeout(chipT); if (!keep) chipT = setTimeout(function () { $('chip').hidden = true; }, 1800); }

  /* ---------- view: fit, zoom, drag on the photo ---------- */
  function layout() {
    if (!full) return; var w = view.clientWidth, h = view.clientHeight, a = full.width / full.height; if (!w || !h) return;
    base.w = Math.min(w, h * a); base.h = base.w / a; place();
  }
  function place() {
    var w = view.clientWidth, h = view.clientHeight, W = base.w * Z.s, H = base.h * Z.s, mx = Math.max(0, (W - w) / 2 + (Z.s > 1 ? 40 : 0)), my = Math.max(0, (H - h) / 2 + (Z.s > 1 ? 40 : 0));
    Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
    var s = $('pan').style; s.width = W + 'px'; s.height = H + 'px'; s.transform = 'translate(' + ((w - W) / 2 + Z.x) + 'px,' + ((h - H) / 2 + Z.y) + 'px)';
    $('tFit').hidden = Z.s < 1.02; dirty = true;
  }
  function fit() { Z.s = 1; Z.x = Z.y = 0; layout(); }
  function zoom(f, cx, cy) { var r = view.getBoundingClientRect(), s = Math.max(1, Math.min(12, Z.s * f)), k = s / Z.s, x = cx - r.left - r.width / 2, y = cy - r.top - r.height / 2; Z.x = x - (x - Z.x) * k; Z.y = y - (y - Z.y) * k; Z.s = s; place(); }
  var pts = {}, act = null;
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  view.addEventListener('wheel', function (e) { if (!T || e.target.closest('.ph-cover')) return; e.preventDefault(); zoom(Math.pow(1.0016, -e.deltaY), e.clientX, e.clientY); }, { passive: false });
  function two() { var a = Object.keys(pts).map(function (k) { return pts[k]; }); return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; }
  cv.addEventListener('pointerdown', function (e) {
    if (!T) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var n = Object.keys(pts).length;
    if (n === 2) { if (act && act.kind === 'edit' && act.moved) { set(act.id + 'h', act.h); set(act.id + 'l', act.l); } act = Object.assign({ kind: 'pinch' }, two()); return; }
    if (n > 2) return;
    if (e.button === 1 || e.button === 2) { act = { kind: 'pan', x: e.clientX, y: e.clientY }; e.preventDefault(); return; }
    var r = cv.getBoundingClientRect(), q = R.probe(PH.uniforms(V, T, B, limit), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height), i = Math.min(T.h - 1, Math.floor(q[1] * T.h)) * T.w + Math.min(T.w - 1, Math.floor(q[0] * T.w));
    var mode = $('sDrag').value, k = mode === 'r' ? T.regionMap[i] : colorMap(T)[i], it = (mode === 'r' ? T.regions : T.colors)[k], id = (mode === 'r' ? 'r' : 'c') + k;
    act = { kind: 'edit', off: !mode, id: id, k: k, it: it, x: e.clientX, y: e.clientY, h: V[id + 'h'], l: V[id + 'l'], moved: false };
  });
  cv.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId] || !act) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (act.kind === 'pinch') { if (Object.keys(pts).length < 2) return; var t = two(); Z.x += t.x - act.x; Z.y += t.y - act.y; zoom(t.d / Math.max(1, act.d), t.x, t.y); act = Object.assign({ kind: 'pinch' }, t); return; }
    var dx = e.clientX - act.x, dy = e.clientY - act.y;
    if (act.kind === 'pan') { Z.x += dx; Z.y += dy; act.x = e.clientX; act.y = e.clientY; place(); return; }
    if (act.off) return;
    if (!act.moved) { if (Math.hypot(dx, dy) < 6) return; act.moved = true; act.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'l'; cv.classList.add('drag'); if (V.push === 0) set('push', 100); }
    if (act.axis === 'h') set(act.id + 'h', ((act.h + dx * 0.6 + 540) % 360 + 360) % 360 - 180); else set(act.id + 'l', act.l - dy * 0.45);
    var p = PH.param[act.id + act.axis]; chip(act.it.hex, act.it.name + ' · ' + p.label.toLowerCase() + ' ' + show(p, V[p.id]), true);
  });
  function up(e) {
    if (!pts[e.pointerId]) return; delete pts[e.pointerId];
    if (act && act.kind === 'edit' && !Object.keys(pts).length) { if (act.moved) { commit(); chip(act.it.hex, $('chip').children[1].textContent); } else if (e.type === 'pointerup') { flash(act.id[0], act.k); chip(act.it.hex, act.it.name + (act.off ? '' : ' · drag to change it')); } }
    cv.classList.remove('drag'); if (!Object.keys(pts).length) act = null; else if (act && act.kind === 'pinch') act = { kind: 'none' };
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  new ResizeObserver(layout).observe(view);
  $('tFit').addEventListener('click', fit);
  function cmp(on) { if (comparing !== on) { comparing = on; $('tCmp').classList.toggle('on', on); dirty = true; } }
  $('tCmp').addEventListener('pointerdown', function (e) { this.setPointerCapture(e.pointerId); cmp(true); }); ['pointerup', 'pointercancel', 'blur'].forEach(function (n) { $('tCmp').addEventListener(n, function () { cmp(false); }); });
  $('tCmp').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function typing(e) { return /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey; }
  document.addEventListener('keydown', function (e) {
    if ((e.target.id === 'tCmp') && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return cmp(true); }
    if (typing(e) || !T) return; if (e.key === 'o' || e.key === 'O') cmp(true); else if (e.key === '0') fit(); else if (e.key === ' ') { e.preventDefault(); play(!playing); }
  });
  document.addEventListener('keyup', function () { cmp(false); });

  /* ---------- animation ---------- */
  function tracks() { return TR.map(function (k) { return { id: $('aP' + k).value, amt: +$('aA' + k).value / 100, wave: $('aW' + k).value }; }).filter(function (t) { return t.id; }); }
  function at(t) {   // t: 0..1 through the loop. Every motion ends where it began.
    var v = Object.assign({}, V), w = t * Math.PI * 2;
    tracks().forEach(function (a) {
      var p = PH.param[a.id], span = Math.max(p.max, -p.min), x;
      if (a.wave === 'turn') { if (p.unit === '°' && Math.abs(p.min) >= 180) { v[a.id] += (a.amt < 0 ? -360 : 360) * t; return; } x = 1 - Math.abs(2 * t - 1); }   // a full circle for angles; there and back for the rest
      else x = a.wave === 'sin2' ? Math.sin(w * 2) : a.wave === 'up' ? (1 - Math.cos(w)) / 2 : Math.sin(w);
      v[a.id] = Math.max(p.min, Math.min(p.max, v[a.id] + x * a.amt * span));
    });
    return v;
  }
  function play(on) {
    if (on && need() && !tracks().length) auto(); on = on && !!T;
    playing = on; lastT = 0; $('tPlay').textContent = $('bPlay').textContent = on ? 'Pause' : 'Play'; $('tPlay').classList.toggle('on', on); dirty = true;
  }
  function auto() {
    var av = PH.available(T, null), pick = [['c' + (high[0] ? high[0].id[1] : 0) + 'h', 100, 'turn']], pool = [['sw', 22, 'sin'], ['nb', 45, 'sin'], ['sb', 45, 'sin'], ['fd', 60, 'sin'], ['lt', 100, 'turn'], ['le', 45, 'sin'], ['r0w', 45, 'up'], ['r1m', 45, 'up'], ['hz', 90, 'up'], ['pb', 70, 'sin']].filter(function (x) { return av[x[0]]; });
    while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    TR.forEach(function (k) { var t = pick[k]; $('aP' + k).value = t ? t[0] : ''; if (t) { $('aA' + k).value = t[1]; $('aW' + k).value = t[2]; animText($('aA' + k)); } });
    if (V.push === 0) set('push', 100);
    $('secAnim').dispatchEvent(new Event('change'));
  }
  function stopAnim() { TR.forEach(function (k) { $('aP' + k).value = ''; }); play(false); $('secAnim').dispatchEvent(new Event('change')); }
  $('bAuto').addEventListener('click', function () { if (need()) { auto(); play(true); } });
  $('bPlay').addEventListener('click', function () { play(!playing); }); $('tPlay').addEventListener('click', function () { play(!playing); });
  $('bStop').addEventListener('click', stopAnim);

  /* ---------- drawing ---------- */
  function previewSize() { var d = Math.min(2, window.devicePixelRatio || 1), z = Math.min(2, Z.s), k = Math.min(prev.width / (base.w * d * z), 1500 / (Math.max(base.w, base.h) * d * z), 1); return [Math.max(2, Math.round(base.w * d * z * k)), Math.max(2, Math.round(base.h * d * z * k))]; }
  function uni(v) { var u = PH.uniforms(v, T, B, limit); u.dry = comparing; return u; }
  function frame(t) {
    requestAnimationFrame(frame); if (!T || busyN) return;
    if (playing) { if (lastT) clock += (t - lastT) / 1000; lastT = t; dirty = true; }
    if (!dirty) return; dirty = false; var s = previewSize(); R.render(uni(playing ? at((clock / +$('aLen').value) % 1) : V), s[0], s[1]);
  }

  /* ---------- export ---------- */
  function bigRender(w, h, fn) {   // the full photo goes in only when the size asks for it
    var big = Math.max(w, h) > Math.max(prev.width, prev.height); if (big) R.beginBig(full);
    return { draw: function (v) { (big ? R.renderBig : R.render)(uni(v), w, h); }, end: function () { if (big) R.endBig(); dirty = true; } };
  }
  function imageBlob(w, h, mime, q) {
    var k = Math.min(1, R.maxSize / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    var j = bigRender(w, h), c = el('canvas'); c.width = w; c.height = h; comparing = false;
    j.draw(playing ? at((clock / +$('aLen').value) % 1) : V); c.getContext('2d').drawImage(cv, 0, 0); j.end();
    return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b) : no(new Error('The picture could not be saved at this size.')); }, mime, q); });
  }
  function download(b, name) { var a = el('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000); }
  async function exportImage(o) { busy('Saving…'); await wait(); try { download(await imageBlob(o.w, o.h, o.mime || 'image/png', o.quality), 'Phenotype.' + (o.ext || 'png')); } catch (e) { console.error(e); toast(e.message); } busy(''); }
  async function exportVideo(o, formats) {
    if (!need()) return; if (!formats.every(PH.video.can)) return toast('This browser can’t make ' + formats.join(' or ').toUpperCase() + ' video.');
    if (!tracks().length) { auto(); toast('Picked some traits to animate'); }
    var k = Math.min(1, 1920 / Math.max(o.w, o.h)), w = Math.round(o.w * k / 2) * 2, h = Math.round(o.h * k / 2) * 2, fps = 30, n = +$('aLen').value * fps, c = el('canvas'), x = c.getContext('2d'); c.width = w; c.height = h;
    cancelled = false; busy('Making the video…', true); await wait(); var j = bigRender(w, h);
    try {
      var r = await PH.video.encode({ formats: formats, w: w, h: h, fps: fps, count: n, canvas: c, cancelled: function () { return cancelled; }, onProgress: function (i) { $('busyP').firstChild.style.width = i / n * 100 + '%'; },
        drawFrame: async function (i) { j.draw(at(i / n)); x.drawImage(cv, 0, 0); if (i % 4 === 0) await wait(0); } });
      if (r) formats.forEach(function (f) { download(r[f], 'Phenotype.' + f); });
    } catch (e) { console.error(e); toast('The video could not be made: ' + e.message); }
    j.end(); busy('');
  }
  $('busyX').addEventListener('click', function () { cancelled = true; });

  /* ---------- traits files, second photo, opening ---------- */
  $('bSaveT').addEventListener('click', function () { if (!need()) return; var o = {}; PH.params.forEach(function (p) { if (V[p.id] !== p.def) o[p.id] = V[p.id]; }); download(new Blob([JSON.stringify({ app: 'Phenotype', version: VERSION, limit: limit, traits: o, from: T.colors.map(function (c) { return c.name; }) }, null, 1)], { type: 'application/json' }), 'phenotype-traits.json'); });
  $('bLoadT').addEventListener('click', function () { if (need()) $('fT').click(); });
  $('fT').addEventListener('change', async function () {
    var f = this.files[0]; this.value = ''; if (!f) return;
    try { var j = JSON.parse(await f.text()); if (j.app !== 'Phenotype' || !j.traits) throw 0; } catch (e) { return toast('That is not a Phenotype traits file.'); }
    var av = PH.available(T, B), o = PH.defaults(), skip = 0; Object.keys(j.traits).forEach(function (k) { if (!PH.param[k] || !isFinite(j.traits[k])) return; if (av[k]) o[k] = j.traits[k]; else skip++; });
    setAll(o); limit = [0, 1, 2].indexOf(j.limit) > 0 ? j.limit : 0; $('sLimit').value = String(limit); commit(); toast(skip ? skip + ' trait' + (skip > 1 ? 's were' : ' was') + ' left out: this photo doesn’t have ' + (skip > 1 ? 'them' : 'it') : 'Traits loaded');
  });
  $('fA').addEventListener('change', function () { var f = this.files[0]; this.value = ''; loadFile(f); });
  $('fB').addEventListener('change', function () { var f = this.files[0]; this.value = ''; loadFile(f, true); });
  $('bPickB').addEventListener('click', function () { if (need()) $('fB').click(); });
  $('bDropB').addEventListener('click', function () { B = fullB = null; R.setSecond(null, null); ['ba', 'bc', 'bl', 'bt', 'bf', 'bm'].forEach(function (k) { set(k, 0); }); panels(); commit(); });
  $('bSwap').addEventListener('click', async function () { if (!B) return; var a = full, b = fullB, keep = {}; ['ba', 'bc', 'bl', 'bt', 'bf', 'bm'].forEach(function (k) { keep[k] = V[k]; }); B = null; await use(b); await use(a, true); setAll(keep); hist = []; hi = -1; commit(); });
  $('wPick').addEventListener('click', function () { $('fA').click(); });
  $('wSample').addEventListener('click', async function () { busy('Drawing the sample…'); await wait(); await use(PH.sample()); });
  function files(d) { return d && Array.prototype.filter.call(d.files || [], function (f) { return /^image\//.test(f.type); })[0]; }
  document.addEventListener('dragover', function (e) { e.preventDefault(); }); document.addEventListener('drop', function (e) { e.preventDefault(); var f = files(e.dataTransfer); if (f) loadFile(f, !!(e.target.closest && e.target.closest('[data-sec=second]') && T)); });
  document.addEventListener('paste', function (e) { var f = files(e.clipboardData); if (f) loadFile(f); });

  try { R = new PH.Renderer(cv); R.onRestore = function () { dirty = true; }; } catch (e) { console.error(e); }
  initKit(); requestAnimationFrame(frame);
  if (!R) toast('This app needs WebGL, which this browser has turned off.');
  window.Phenotype = { kit: function () { return kit; }, values: V, traits: function () { return T; }, use: use, set: set, setAll: setAll, commit: commit, render: function () { dirty = true; }, state: function () { return { V: V, T: T, B: B, high: high, hist: hist.length }; } };
})();
