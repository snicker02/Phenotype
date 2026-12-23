/* Phenotype — reads a photo: colors, regions, light, structure, texture. MIT, (c) 2026 Brad Stefanov (snicker02)
 * Pure functions on RGBA bytes, so it also runs in Node. */
(function (root) {
  'use strict';
  var PH = root.PH = root.PH || {};
  var LIN = new Float32Array(256);
  for (var i = 0; i < 256; i++) { var v = i / 255; LIN[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rgb2lab(r, g, b) {   // bytes -> OKLab
    r = LIN[r]; g = LIN[g]; b = LIN[b];
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function lab2hex(c) {
    var l = c[0] + 0.3963377774 * c[1] + 0.2158037573 * c[2], m = c[0] - 0.1055613458 * c[1] - 0.0638541728 * c[2], s = c[0] - 0.0894841775 * c[1] - 1.2914855480 * c[2];
    l = l * l * l; m = m * m * m; s = s * s * s;
    return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s].map(function (v) {
      v = clamp(v, 0, 1); v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      return ('0' + Math.round(v * 255).toString(16)).slice(-2);
    }).join('');
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- small image helpers (Float32 planes) ---------- */
  function blur(src, w, h, r) {   // three box passes, close to a Gaussian
    var a = Float32Array.from(src), b = new Float32Array(w * h);
    r = Math.max(1, Math.round(r));
    for (var k = 0; k < 3; k++) { pass(a, b, w, h, r, 1, w); pass(b, a, h, w, r, w, 1); }
    return a;
  }
  function pass(s, d, n, m, r, step, line) {
    for (var j = 0; j < m; j++) {
      var o = j * line, sum = 0, k = 1 / (2 * r + 1), x;
      for (x = -r; x <= r; x++) sum += s[o + clamp(x, 0, n - 1) * step];
      for (x = 0; x < n; x++) { d[o + x * step] = sum * k; sum += s[o + Math.min(n - 1, x + r + 1) * step] - s[o + Math.max(0, x - r) * step]; }
    }
  }
  function shrink(src, w, h, W, H) {   // area average
    var o = new Float32Array(W * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var x0 = Math.floor(x * w / W), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / W)), y0 = Math.floor(y * h / H), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / H)), s = 0;
      for (var j = y0; j < y1; j++) for (var i = x0; i < x1; i++) s += src[j * w + i];
      o[y * W + x] = s / ((x1 - x0) * (y1 - y0));
    }
    return o;
  }

  /* ---------- names ---------- */
  function hueName(h, L, C) {
    if (h < 0) h += 360;
    if (L < 0.62 && C < 0.13 && h > 38 && h < 105) return 'brown';
    if (L > 0.8 && C < 0.09 && h > 50 && h < 105) return 'cream';
    return h < 12 ? 'pink' : h < 38 ? 'red' : h < 72 ? 'orange' : h < 112 ? 'yellow' : h < 158 ? 'green' : h < 208 ? 'teal' : h < 272 ? 'blue' : h < 312 ? 'purple' : h < 350 ? 'magenta' : 'pink';
  }
  function colorName(c) {
    var L = c[0], C = Math.hypot(c[1], c[2]);
    if (C < 0.022) return L < 0.22 ? 'black' : L < 0.42 ? 'charcoal' : L < 0.66 ? 'gray' : L < 0.88 ? 'light gray' : 'white';
    var n = hueName(Math.atan2(c[2], c[1]) * 180 / Math.PI, L, C);
    if (n === 'brown') return L < 0.36 ? 'dark brown' : n;
    if (n === 'cream') return n;
    return (L < 0.42 ? 'deep ' : L > 0.8 && C < 0.12 ? 'pale ' : C > 0.17 ? 'vivid ' : C < 0.06 ? 'dusty ' : '') + n;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- 1. main colors: k-means++ in OKLab, then near twins merge ---------- */
  function colors(lab, n) {
    var K = 10, rnd = mulberry(7), pts = [], i, j, k, step = Math.max(1, Math.floor(n / 12000));
    for (i = 0; i < n; i += step) pts.push(i * 3);
    function d2(o, c) { var a = (lab[o] - c[0]) * 0.75, b = lab[o + 1] - c[1], e = lab[o + 2] - c[2]; return a * a + b * b + e * e; }
    var o0 = pts[Math.floor(rnd() * pts.length)], cs = [[lab[o0], lab[o0 + 1], lab[o0 + 2]]], best = new Float64Array(pts.length).fill(1e9);
    while (cs.length < K) {
      var sum = 0, last = cs[cs.length - 1];
      for (i = 0; i < pts.length; i++) { best[i] = Math.min(best[i], d2(pts[i], last)); sum += best[i]; }
      if (sum < 1e-9) break;
      var r = rnd() * sum; for (i = 0; i < pts.length - 1 && (r -= best[i]) > 0; i++);
      cs.push([lab[pts[i]], lab[pts[i] + 1], lab[pts[i] + 2]]);
    }
    var acc;
    function assign(final) {
      acc = cs.map(function () { return [0, 0, 0, 0]; });
      for (i = 0; i < pts.length; i++) {
        var b = 0, bd = 1e9; for (k = 0; k < cs.length; k++) { var q = d2(pts[i], cs[k]); if (q < bd) { bd = q; b = k; } }
        var a = acc[b], o = pts[i]; a[0] += lab[o]; a[1] += lab[o + 1]; a[2] += lab[o + 2]; a[3]++;
      }
      if (!final) cs = acc.map(function (a, k) { return a[3] ? [a[0] / a[3], a[1] / a[3], a[2] / a[3]] : cs[k]; });
    }
    for (j = 0; j < 14; j++) assign();
    assign(true);
    var list = cs.map(function (c, k) { return { lab: c, share: acc[k][3] / pts.length }; }).filter(function (c) { return c.share > 0; });
    for (;;) {   // merge the closest pair while they look alike, or while there are too many
      var bi = -1, bj = -1, bd2 = 1e9;
      for (i = 0; i < list.length; i++) for (j = i + 1; j < list.length; j++) {
        var A = list[i], B = list[j], dd = Math.hypot((A.lab[0] - B.lab[0]) * 0.75, A.lab[1] - B.lab[1], A.lab[2] - B.lab[2]);
        if (Math.min(A.share, B.share) < 0.012) dd *= 0.25;
        if (dd < bd2) { bd2 = dd; bi = i; bj = j; }
      }
      if (bi < 0 || (bd2 > 0.062 && list.length <= 8)) break;
      var P = list[bi], Q = list[bj], t = P.share + Q.share;
      P.lab = P.lab.map(function (v, q) { return (v * P.share + Q.lab[q] * Q.share) / t; }); P.share = t; list.splice(bj, 1);
    }
    list.sort(function (a, b) { return b.share - a.share; });
    var used = {};
    list.forEach(function (c) {
      var nm = colorName(c.lab); used[nm] = (used[nm] || 0) + 1;
      c.name = cap(nm) + (used[nm] > 1 ? ' ' + used[nm] : ''); c.hex = lab2hex(c.lab); c.chroma = Math.hypot(c.lab[1], c.lab[2]); c.gray = c.chroma < 0.022;
    });
    return list;
  }

  /* ---------- 2. regions: superpixels, then neighbors merge by color, texture and place ---------- */
  function regions(lab, tex, w, h) {
    var S = Math.max(6, Math.round(Math.sqrt(w * h / 260))), gx = Math.max(2, Math.round(w / S)), gy = Math.max(2, Math.round(h / S)), n = w * h, i, j, k, x, y;
    var c = [];
    for (y = 0; y < gy; y++) for (x = 0; x < gx; x++) { var px = Math.floor((x + 0.5) * w / gx), py = Math.floor((y + 0.5) * h / gy), o = (py * w + px) * 3; c.push([lab[o], lab[o + 1], lab[o + 2], px, py]); }
    var lbl = new Int32Array(n), dist = new Float32Array(n), m2 = 0.006 / (S * S);
    for (var it = 0; it < 6; it++) {
      dist.fill(1e9);
      for (k = 0; k < c.length; k++) {
        var q = c[k], x0 = Math.max(0, Math.floor(q[3] - S * 1.6)), x1 = Math.min(w - 1, Math.ceil(q[3] + S * 1.6)), y0 = Math.max(0, Math.floor(q[4] - S * 1.6)), y1 = Math.min(h - 1, Math.ceil(q[4] + S * 1.6));
        for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
          i = y * w + x; o = i * 3;
          var a = lab[o] - q[0], b = lab[o + 1] - q[1], e = lab[o + 2] - q[2], dx = x - q[3], dy = y - q[4], d = a * a + b * b + e * e + m2 * (dx * dx + dy * dy);
          if (d < dist[i]) { dist[i] = d; lbl[i] = k; }
        }
      }
      var s = c.map(function () { return [0, 0, 0, 0, 0, 0]; });
      for (i = 0; i < n; i++) { q = s[lbl[i]]; o = i * 3; q[0] += lab[o]; q[1] += lab[o + 1]; q[2] += lab[o + 2]; q[3] += i % w; q[4] += (i / w) | 0; q[5]++; }
      c = s.map(function (q, k) { return q[5] ? [q[0] / q[5], q[1] / q[5], q[2] / q[5], q[3] / q[5], q[4] / q[5]] : c[k]; });
    }
    // merge
    var N = c.length, R = c.map(function () { return { n: 0, f: [0, 0, 0, 0, 0, 0], nb: {}, on: true }; });
    for (i = 0; i < n; i++) {
      var r = R[lbl[i]]; o = i * 3; x = i % w; y = (i / w) | 0; r.n++;
      r.f[0] += lab[o]; r.f[1] += lab[o + 1] * 1.7; r.f[2] += lab[o + 2] * 1.7; r.f[3] += Math.min(0.12, tex[i]) * 2.2; r.f[4] += x / w * 0.16; r.f[5] += y / h * 0.22;
      if (x + 1 < w && lbl[i + 1] !== lbl[i]) { r.nb[lbl[i + 1]] = 1; R[lbl[i + 1]].nb[lbl[i]] = 1; }
      if (y + 1 < h && lbl[i + w] !== lbl[i]) { r.nb[lbl[i + w]] = 1; R[lbl[i + w]].nb[lbl[i]] = 1; }
    }
    R.forEach(function (r) { if (!r.n) r.on = false; });
    var par = c.map(function (_, k) { return k; }), alive = R.filter(function (r) { return r.on; }).length;
    function cost(A, B) { var s = 0; for (var k = 0; k < 6; k++) { var d = A.f[k] / A.n - B.f[k] / B.n; s += d * d; } return s * A.n * B.n / (A.n + B.n) / n; }
    while (alive > 2) {
      var bc = 1e9, ba = -1, bb = -1;
      for (i = 0; i < N; i++) if (R[i].on) for (k in R[i].nb) if (+k > i) { var t = cost(R[i], R[k]); if (t < bc) { bc = t; ba = i; bb = +k; } }
      if (ba < 0) break;
      var small = Math.min(R[ba].n, R[bb].n) / n < 0.02;
      if (alive <= 6 && bc > 0.0016 && !small) break;
      var A = R[ba], B = R[bb]; A.n += B.n; for (k = 0; k < 6; k++) A.f[k] += B.f[k];
      for (k in B.nb) if (+k !== ba) { A.nb[k] = 1; delete R[k].nb[bb]; R[k].nb[ba] = 1; }
      delete A.nb[bb]; B.on = false; par[bb] = ba; alive--;
    }
    function find(k) { while (par[k] !== k) k = par[k]; return k; }
    var ids = []; for (k = 0; k < N; k++) if (R[k].on) ids.push(k);
    ids.sort(function (a, b) { return R[b].n - R[a].n; });
    var small2 = ids.slice(6); ids = ids.slice(0, 6);
    var map = {}; ids.forEach(function (k, i) { map[k] = i; }); small2.forEach(function (k) { map[k] = 0; });
    var out = new Uint8Array(n), st = ids.map(function () { return { L: 0, a: 0, b: 0, t: 0, x: 0, y: 0, n: 0 }; });
    var full = new Int32Array(N); for (k = 0; k < N; k++) full[k] = R[find(k)].n ? map[find(k)] : 0;
    for (i = 0; i < n; i++) { var z = out[i] = full[lbl[i]], u = st[z]; o = i * 3; u.L += lab[o]; u.a += lab[o + 1]; u.b += lab[o + 2]; u.t += tex[i]; u.x += (i % w) / w; u.y += ((i / w) | 0) / h; u.n++; }
    var used = {};
    var list = st.map(function (u) {
      var L = [u.L / u.n, u.a / u.n, u.b / u.n], t = u.t / u.n, X = u.x / u.n, Y = u.y / u.n;
      var pos = Y < 0.38 ? 'top' : Y > 0.62 ? 'bottom' : '', side = X < 0.38 ? 'left' : X > 0.62 ? 'right' : '';
      var nm = cap(colorName(L)) + (t < 0.011 ? ', smooth' : t > 0.04 ? ', busy' : '') + ', ' + ((pos + ' ' + side).trim() || 'middle');
      used[nm] = (used[nm] || 0) + 1; if (used[nm] > 1) nm += ' ' + used[nm];
      return { lab: L, hex: lab2hex(L), tex: t, x: X, y: Y, share: u.n / n, name: nm };
    });
    return { map: out, list: list };
  }

  /* ---------- 3. light ---------- */
  function light(L, w, h) {
    var n = w * h, asp = w / h, i, m = 0, bx = 0, by = 0, xx = 0, yy = 0, v = 0;
    for (i = 0; i < n; i++) m += L[i]; m /= n;
    for (i = 0; i < n; i++) { var x = ((i % w + 0.5) / w - 0.5) * asp, y = ((i / w) | 0) / h + 0.5 / h - 0.5, d = L[i] - m; bx += d * x; by += d * y; xx += x * x; yy += y * y; v += d * d; }
    bx /= xx; by /= yy;
    var r2 = v > 1e-9 ? (bx * bx * xx + by * by * yy) / v : 0, s = Math.hypot(bx, by);
    return { mean: m, sd: Math.sqrt(v / n), dir: Math.atan2(by, bx), slope: s, fit: r2, found: s > 0.09 && r2 > 0.07 };
  }
  function haze(rgb, w, h) {   // dark channel: how far each spot is from having any dark channel at all
    var n = w * h, d = new Float32Array(n), i, r = Math.max(2, Math.round(Math.max(w, h) / 60));
    for (i = 0; i < n; i++) d[i] = Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) / 255;
    var t = new Float32Array(n), x, y, k, m;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { m = 1; for (k = -r; k <= r; k++) m = Math.min(m, d[y * w + clamp(x + k, 0, w - 1)]); t[y * w + x] = m; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { m = 1; for (k = -r; k <= r; k++) m = Math.min(m, t[clamp(y + k, 0, h - 1) * w + x]); d[y * w + x] = m; }
    var b = blur(d, w, h, r), idx = [], mean = 0, mn = 1, mx = 0; for (i = 0; i < n; i++) { mean += b[i]; mn = Math.min(mn, b[i]); mx = Math.max(mx, b[i]); if (i % 3 === 0) idx.push(i); }
    mean /= n; idx.sort(function (p, q) { return b[q] - b[p]; });
    var a = [0, 0, 0], c = Math.max(1, Math.floor(idx.length * 0.005));
    for (i = 0; i < c; i++) for (k = 0; k < 3; k++) a[k] += rgb[idx[i] * 3 + k] / 255 / c;
    return { map: b, air: a, amount: mean, found: mean > 0.2 && mx - mn > 0.15 && Math.min(a[0], a[1], a[2]) > Math.max(a[0], a[1], a[2]) * 0.72 };
  }

  /* ---------- 4. structure ---------- */
  function structure(L, lab, w, h) {
    var n = w * h, s = blur(L, w, h, 1), xx = new Float32Array(n), yy = new Float32Array(n), xy = new Float32Array(n), i, x, y;
    var A = 0, B = 0, T = 0;
    for (y = 1; y < h - 1; y++) for (x = 1; x < w - 1; x++) {
      i = y * w + x; var gx = (s[i + 1] - s[i - 1]) / 2, gy = (s[i + w] - s[i - w]) / 2;
      xx[i] = gx * gx; yy[i] = gy * gy; xy[i] = gx * gy;
      A += gx * gx - gy * gy; B += 2 * gx * gy; T += gx * gx + gy * gy;
    }
    var r = Math.max(2, Math.round(Math.max(w, h) / 90)); xx = blur(xx, w, h, r); yy = blur(yy, w, h, r); xy = blur(xy, w, h, r);
    var co = Math.hypot(A, B) / (T + 1e-9), th = Math.atan2(B, A) / 2 + Math.PI / 2;   // along the lines, across the gradient
    // edge direction (double angle, so it blends cleanly) and the signed level-curve direction used to drag paint
    var flow = new Uint8Array(n * 4), big = blur(L, w, h, Math.max(3, Math.round(Math.max(w, h) / 36)));
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      i = y * w + x; var c = -(xx[i] - yy[i]), d = -2 * xy[i], m = Math.hypot(c, d) + 1e-7, q = Math.min(1, m * 5e4);
      c = c / m * q + Math.cos(2 * th) * (1 - q); d = d / m * q + Math.sin(2 * th) * (1 - q);
      var ux = (big[y * w + Math.min(w - 1, x + 2)] - big[y * w + Math.max(0, x - 2)]), uy = (big[Math.min(h - 1, y + 2) * w + x] - big[Math.max(0, y - 2) * w + x]), k = 1 / (Math.hypot(ux, uy) + 0.02);
      flow[i * 4] = 127.5 + 127.5 * c; flow[i * 4 + 1] = 127.5 + 127.5 * d; flow[i * 4 + 2] = 127.5 - 127.5 * uy * k; flow[i * 4 + 3] = 127.5 + 127.5 * ux * k;
    }
    return { flow: flow, lines: { angle: th, strength: co, found: co > 0.28 } };
  }
  function repeats(L, w, h) {   // the strongest repeat in the autocorrelation, and mirror symmetry
    var W = w >= h ? 96 : Math.max(24, Math.round(96 * w / h)), H = w >= h ? Math.max(24, Math.round(96 * h / w)) : 96;
    var s = shrink(L, w, h, W, H), b = blur(s, W, H, 5), n = W * H, i, x, y, e = 0;
    for (i = 0; i < n; i++) { s[i] -= b[i]; e += s[i] * s[i]; } e /= n;
    var out = { pattern: { found: false, strength: 0 }, mirror: { found: false, strength: 0, x: 0.5 } };
    if (e < 2e-5) return out;
    var mx = Math.floor(W * 0.4), my = Math.floor(H * 0.4), aw = mx * 2 + 1, ac = new Float32Array(aw * (my + 1));
    for (var dy = 0; dy <= my; dy++) for (var dx = -mx; dx <= mx; dx++) {
      var t = 0, c = 0;
      for (y = 0; y < H - dy; y++) for (x = Math.max(0, -dx); x < Math.min(W, W - dx); x++) { t += s[y * W + x] * s[(y + dy) * W + x + dx]; c++; }
      ac[dy * aw + dx + mx] = t / c / e;
    }
    var best = 0, bx = 0, by = 0;
    for (dy = 0; dy < my; dy++) for (dx = -mx + 1; dx < mx; dx++) {
      var r = Math.hypot(dx, dy); if (r < 5 || (dy === 0 && dx < 0)) continue;
      var v = ac[dy * aw + dx + mx], top = true;
      for (var j = -1; j <= 1 && top; j++) for (i = -1; i <= 1; i++) { var yy = Math.abs(dy + j), xx = dy + j < 0 ? -(dx + i) : dx + i; if (Math.abs(xx) <= mx && ac[yy * aw + xx + mx] > v) { top = false; break; } }
      if (!top) continue;
      var dip = 1; for (i = 1; i < 8; i++) dip = Math.min(dip, ac[Math.round(dy * i / 8) * aw + Math.round(dx * i / 8) + mx]);
      var sc = Math.min(v, v - dip) - r * 0.002; if (sc > best) { best = sc; bx = dx; by = dy; out.pattern.strength = v; }
    }
    if (best > 0.24) { out.pattern.found = true; out.pattern.x = bx / W; out.pattern.y = by / H; }
    for (var a = Math.round(W * 0.3); a <= W * 0.7; a++) {
      var m = Math.min(a, W - a), ab = 0, aa = 0, bb = 0;
      for (y = 0; y < H; y++) for (i = 0; i < m; i++) { var p = s[y * W + a - 1 - i], q = s[y * W + a + i]; ab += p * q; aa += p * p; bb += q * q; }
      var z = ab / (Math.sqrt(aa * bb) + 1e-9); if (z > out.mirror.strength) { out.mirror.strength = z; out.mirror.x = a / W; }
    }
    out.mirror.found = out.mirror.strength > 0.42;
    return out;
  }
  function horizon(lab, w, h) {   // the row where most columns change the same way at once
    var best = 0, by = 0.5, g = Math.max(2, Math.round(h / 50)), cols = Math.min(w, 64), cum = [];
    for (var c = 0; c < cols; c++) { var a = new Float32Array((h + 1) * 3), x = Math.floor((c + 0.5) * w / cols); for (var y = 0; y < h; y++) for (var k = 0; k < 3; k++) a[(y + 1) * 3 + k] = a[y * 3 + k] + lab[(y * w + x) * 3 + k]; cum.push(a); }
    for (y = Math.round(h * 0.14); y < h * 0.86; y++) {
      var m = [0, 0, 0], ds = [];
      for (c = 0; c < cols; c++) { a = cum[c]; var d = [0, 1, 2].map(function (k) { return (a[(y + g) * 3 + k] - 2 * a[y * 3 + k] + a[(y - g) * 3 + k]) / g; }); d[1] *= 1.6; d[2] *= 1.6; ds.push(d); m[0] += d[0]; m[1] += d[1]; m[2] += d[2]; }
      var len = Math.hypot(m[0], m[1], m[2]); if (len / cols < 0.05) continue;
      var ok = 0; ds.forEach(function (d) { if ((d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / len > 0.035) ok++; });
      var s = ok / cols * Math.min(1, 0.55 + len / cols * 3); if (s > best) { best = s; by = y / h; }
    }
    return { y: by, strength: best, found: best > 0.62 };
  }
  function subject(lab, w, h) {   // where the photo differs most from itself
    var n = w * h, m = [0, 0, 0], i, k, p = [0, 1, 2].map(function (k) { var a = new Float32Array(n); for (var i = 0; i < n; i++) { a[i] = lab[i * 3 + k] * (k ? 1.5 : 1); m[k] += a[i] / n; } return blur(a, w, h, Math.max(1, Math.max(w, h) / 100)); });
    var s = new Float32Array(n), X = 0, Y = 0, T = 0, W = 0, V = 0, asp = w / h;
    for (i = 0; i < n; i++) { var x = (i % w + 0.5) / w - 0.5, y = ((i / w | 0) + 0.5) / h - 0.5, d = 0; for (k = 0; k < 3; k++) d += (p[k][i] - m[k]) * (p[k][i] - m[k]); s[i] = d * Math.exp(-(x * x + y * y) * 3.2); W += s[i]; }
    var cut = 0; W /= n; cut = W * 1.5;
    for (i = 0; i < n; i++) { var q = Math.max(0, s[i] - cut); X += q * (i % w + 0.5) / w; Y += q * ((i / w | 0) + 0.5) / h; T += q; }
    if (T < 1e-9) return { x: 0.5, y: 0.5, r: 0.35, strength: 0, found: false };
    X /= T; Y /= T;
    for (i = 0; i < n; i++) { q = Math.max(0, s[i] - cut); V += q * (Math.pow(((i % w + 0.5) / w - X) * asp, 2) + Math.pow(((i / w | 0) + 0.5) / h - Y, 2)); }
    var r = Math.sqrt(V / T), rel = r / Math.sqrt((asp * asp + 1) / 12);
    return { x: X, y: Y, r: clamp(r * 1.7, 0.16, 0.6), strength: clamp(1.15 - rel, 0, 1), found: rel < 0.78 };
  }

  /* ---------- everything ---------- */
  // rgba: bytes, w × h (about 360 on the long side)
  PH.analyze = function (rgba, w, h) {
    var n = w * h, lab = new Float32Array(n * 3), rgb = new Uint8Array(n * 3), L = new Float32Array(n), i, k;
    for (i = 0; i < n; i++) { var c = rgb2lab(rgb[i * 3] = rgba[i * 4], rgb[i * 3 + 1] = rgba[i * 4 + 1], rgb[i * 3 + 2] = rgba[i * 4 + 2]); lab[i * 3] = L[i] = c[0]; lab[i * 3 + 1] = c[1]; lab[i * 3 + 2] = c[2]; }
    // texture scales. Sizes follow the picture, so a big export matches the preview.
    var long = Math.max(w, h), planes = [0, 1, 2].map(function (k) { var a = new Float32Array(n); for (var i = 0; i < n; i++) a[i] = rgb[i * 3 + k] / 255; return a; });
    var rad = [1, long / 110, long / 34, long / 11], sizes = [1, 0.5, 0.2, 0.08], levels = [], bl = [];
    rad.forEach(function (r, j) {
      var b = planes.map(function (p) { return blur(p, w, h, r); }), W = Math.max(4, Math.round(w * sizes[j])), H = Math.max(4, Math.round(h * sizes[j])), s = j ? b.map(function (p) { return shrink(p, w, h, W, H); }) : b, o = new Uint8Array(W * H * 4);
      for (var i = 0; i < W * H; i++) { for (var k = 0; k < 3; k++) o[i * 4 + k] = clamp(Math.round(s[k][i] * 255), 0, 255); o[i * 4 + 3] = 255; }
      levels.push({ w: W, h: H, data: o }); bl.push(b[1]);
    });
    var bands = [planes[1]].concat(bl).slice(0, 4).map(function (p, j) { var q = bl[j], s = 0; for (var i = 0; i < n; i++) s += (p[i] - q[i]) * (p[i] - q[i]); return Math.sqrt(s / n); });
    var tx = new Float32Array(n); for (i = 0; i < n; i++) tx[i] = Math.abs(planes[1][i] - bl[1][i]); tx = blur(tx, w, h, Math.max(2, long / 70));
    var cols = colors(lab, n), reg = regions(lab, tx, w, h), hz = haze(rgb, w, h), st = structure(L, lab, w, h), rp = repeats(L, w, h);
    // soft region masks: RGBA = regions 1-4, then 5-6 + haze + unused
    var m0 = new Uint8Array(n * 4), m1 = new Uint8Array(n * 4), mk = [];
    for (k = 0; k < 6; k++) { var a = new Float32Array(n); for (i = 0; i < n; i++) a[i] = reg.map[i] === k ? 1 : 0; mk.push(blur(a, w, h, 1)); }
    for (i = 0; i < n; i++) { for (k = 0; k < 4; k++) m0[i * 4 + k] = mk[k][i] * 255; m1[i * 4] = mk[4][i] * 255; m1[i * 4 + 1] = mk[5][i] * 255; m1[i * 4 + 2] = hz.map[i] * 255; m1[i * 4 + 3] = 255; }
    return {
      w: w, h: h, aspect: w / h, colors: cols, regions: reg.list, regionMap: reg.map, light: light(L, w, h), haze: { air: hz.air, amount: hz.amount, found: hz.found && cols.some(function (c) { return !c.gray; }) },
      lines: st.lines, flow: st.flow, pattern: rp.pattern, mirror: rp.mirror, horizon: horizon(lab, w, h), subject: subject(lab, w, h),
      bands: bands, levels: levels, mask0: m0, mask1: m1
    };
  };
  PH.rgb2lab = rgb2lab; PH.lab2hex = lab2hex; PH.colorName = colorName;
  // which of B's colors each of A's colors turns into: alike in lightness first, then hue; big colors choose first
  PH.matchColors = function (A, B) {
    var left = B.map(function (c) { return c.share; });
    return A.map(function (a) {
      var best = 0, bd = 1e9;
      B.forEach(function (b, j) { var d = Math.abs(a.lab[0] - b.lab[0]) * 1.2 + Math.hypot(a.lab[1] - b.lab[1], a.lab[2] - b.lab[2]) * 0.5 - Math.max(-0.2, left[j]) * 0.5; if (d < bd) { bd = d; best = j; } });
      left[best] -= a.share; return best;
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
