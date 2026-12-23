/* Phenotype — ready-made looks (they fit themselves to the photo) and the sample picture. MIT, (c) 2026 Brad Stefanov (snicker02) */
(function () {
  'use strict';
  var PH = window.PH;
  function each(T, k, f) { var o = {}; T[k === 'c' ? 'colors' : 'regions'].forEach(function (x, i) { Object.assign(o, f(x, i, k + i)); }); return o; }
  function mk(a) { var o = {}; for (var i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1]; return o; }
  PH.looks = [
    ['Oil on fire', function (T) { return Object.assign({ fa: 70, t2: 80, lc: 35, fd: 25 }, each(T, 'c', function (c, i, k) { var h = Math.atan2(c.lab[2], c.lab[1]) * 180 / Math.PI, d = ((45 + (i % 3) * 18 - h + 540) % 360) - 180; return mk([k + 'h', Math.round(d * 0.8), k + 's', 80]); })); }],
    ['Melted wax', function (T) { return Object.assign({ fa: 25, fd: 35, le: 40 }, each(T, 'r', function (r, i, k) { return mk([k + 'm', 45 + (i % 3) * 25, k + 's', 40]); })); }],
    ['Opposite world', function (T) { return Object.assign({ lt: 180, t2: 60 }, each(T, 'c', function (c, i, k) { return mk([k + 'h', 180, k + 's', 50]); })); }],
    ['Carved', function (T) { return Object.assign({ le: 95, t1: 60, t0: -60, lc: 25, fa: 12 }, each(T, 'c', function (c, i, k) { return mk([k + 's', -65]); })); }],
    ['Soft memory', function () { return { t0: -100, t1: -70, t2: 40, fa: 30, fw: 90, lz: 45, lc: -20 }; }],
    ['Neon night', function (T) { return Object.assign({ t1: 140, t2: 90, lc: 60 }, each(T, 'c', function (c, i, k) { return mk([k + 'l', c.lab[0] > 0.6 ? -45 : -20, k + 's', 180, k + 'h', i % 2 ? -40 : 30]); })); }],
    ['Whirlpool', function () { return { sw: 230, sb: 35, fa: 50, fd: 60, t2: 50 }; }],
    ['Two-tone takeover', function (T) { return Object.assign({ t2: 60, lc: 30 }, each(T, 'c', function (c, i, k) { return i < 2 ? mk([k + 'r', 80, k + 's', 90]) : {}; })); }]
  ];

  // a lake at dusk, drawn here so there is always something to try
  PH.sample = function () {
    var w = 1500, h = 1000, c = document.createElement('canvas'), x = c.getContext('2d'), hz = 610, i, j, s = 5; c.width = w; c.height = h;
    function rnd() { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9E3779B9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; }
    var g = x.createLinearGradient(0, 0, 0, hz); [[0, '#23336b'], [0.45, '#8a5a94'], [0.75, '#ee8a5d'], [1, '#ffd08a']].forEach(function (q) { g.addColorStop(q[0], q[1]); }); x.fillStyle = g; x.fillRect(0, 0, w, hz);
    for (i = 0; i < 90; i++) { var y = 60 + rnd() * 420, r = 40 + rnd() * 190; x.fillStyle = 'rgba(255,' + (150 + rnd() * 60 | 0) + ',' + (130 + rnd() * 60 | 0) + ',' + (0.03 + rnd() * 0.07) + ')'; x.beginPath(); x.ellipse(rnd() * w, y, r, r * 0.09 + 3, 0, 0, 7); x.fill(); }
    g = x.createRadialGradient(980, 520, 10, 980, 520, 330); g.addColorStop(0, 'rgba(255,244,205,1)'); g.addColorStop(0.16, 'rgba(255,226,150,.95)'); g.addColorStop(0.2, 'rgba(255,200,120,.45)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(0, 0, w, hz);
    function ridge(base, amp, col, f) { x.fillStyle = col; x.beginPath(); x.moveTo(0, hz); for (var a = 0; a <= w; a += 4) { var v = 0; for (var o = 1; o < 7; o++) v += Math.sin(a * f * o * 1.7 + o * o * f * 900) / o; x.lineTo(a, base - amp * (0.55 + v * 0.4)); } x.lineTo(w, hz); x.fill(); }
    ridge(560, 130, '#7d5a86', 0.0021); ridge(590, 100, '#54456f', 0.0034); ridge(612, 60, '#2d3a52', 0.006);
    for (i = 0; i < 150; i++) { var tx = rnd() * w, th = 24 + rnd() * 62; if (tx > 760 && tx < 1190) th *= 0.45; x.fillStyle = ['#16292e', '#1c3533', '#12222a'][i % 3]; for (j = 0; j < 5; j++) { x.beginPath(); x.moveTo(tx, hz - th + j * th * 0.16); x.lineTo(tx - th * (0.09 + j * 0.035), hz - th * 0.62 + j * th * 0.16); x.lineTo(tx + th * (0.09 + j * 0.035), hz - th * 0.62 + j * th * 0.16); x.fill(); } }
    x.save(); x.beginPath(); x.rect(0, hz, w, h - hz); x.clip(); x.translate(0, hz * 2); x.scale(1, -1); x.drawImage(c, 0, 0, w, hz, 0, 0, w, hz); x.restore();
    x.fillStyle = 'rgba(18,40,74,.42)'; x.fillRect(0, hz, w, h - hz);
    for (i = 0; i < 900; i++) { var d = Math.pow(rnd(), 1.4), yy = hz + 3 + d * (h - hz), l = 14 + d * 120, xx = rnd() * w, near = Math.exp(-Math.pow((xx - 980) / (70 + d * 170), 2)); x.fillStyle = rnd() < 0.3 + near * 0.6 ? 'rgba(255,' + (190 + near * 40 | 0) + ',140,' + (0.08 + near * 0.5) + ')' : 'rgba(14,26,56,.2)'; x.fillRect(xx - l / 2, yy, l, 1 + d * 4); }
    x.fillStyle = '#7e2f28'; x.beginPath(); x.moveTo(330, 800); x.quadraticCurveTo(520, 872, 730, 796); x.quadraticCurveTo(690, 866, 610, 872); x.lineTo(430, 872); x.quadraticCurveTo(360, 860, 330, 800); x.fill();
    x.fillStyle = '#d9643c'; x.beginPath(); x.moveTo(330, 800); x.quadraticCurveTo(520, 872, 730, 796); x.quadraticCurveTo(520, 846, 330, 800); x.fill(); x.fillStyle = 'rgba(10,16,34,.45)'; x.beginPath(); x.ellipse(520, 884, 190, 16, 0, 0, 7); x.fill();
    var im = x.getImageData(0, 0, w, h), p = im.data; for (i = 0; i < p.length; i += 4) { var q = (rnd() - 0.5) * 12; p[i] += q; p[i + 1] += q; p[i + 2] += q; } x.putImageData(im, 0, 0);
    return c;
  };
})();
