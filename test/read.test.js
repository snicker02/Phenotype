// the reader on pictures whose answers are known
require('../engine/analyze.js'); require('../engine/params.js'); const A = require('assert'), PH = globalThis.PH;
const make = (w, h, f) => { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x / w, y / h, x, y), i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } return PH.analyze(d, w, h); };
let T = make(240, 160, x => x < 0.7 ? [30, 60, 200] : [230, 120, 20]);
A.strictEqual(T.colors.length, 2); A(/blue/i.test(T.colors[0].name) && Math.abs(T.colors[0].share - 0.7) < 0.03); A(/orange/i.test(T.colors[1].name));
T = make(240, 160, (x, y) => y < 0.4 ? [250, 180, 90] : [20, 40, 80]); A(T.horizon.found && Math.abs(T.horizon.y - 0.4) < 0.03); A(!T.pattern.found);
T = make(240, 240, (x, y, X, Y) => ((X >> 4) + (Y >> 4)) & 1 ? [240, 240, 240] : [20, 20, 20]); A(T.pattern.found, 'checker repeats'); A(T.mirror.found);
T = make(240, 160, x => { const v = 40 + 170 * x; return [v, v, v]; }); A(T.light.found && Math.abs(T.light.dir) < 0.05, 'light from the right');
T = make(240, 160, (x, y) => Math.hypot((x - 0.7) * 1.5, y - 0.4) < 0.15 ? [230, 40, 30] : [120, 140, 120]); A(T.subject.found && Math.abs(T.subject.x - 0.7) < 0.04 && Math.abs(T.subject.y - 0.4) < 0.04);
T = make(240, 160, (x, y, X, Y) => { const v = 128 + 90 * Math.sin((X + Y) * 0.35); return [v, v, v]; }); A(T.lines.found); A(Math.abs(Math.abs(Math.cos(T.lines.angle - 3 * Math.PI / 4)) - 1) < 0.02, 'diagonal lines');
for (const c of [[128, 128, 128], [0, 0, 0], [255, 255, 255]]) { T = make(200, 90, () => c); A(T.colors.length >= 1); const av = PH.available(T, null); A(!av.pb && !av.sy && !av.hz && !av.lt); PH.highlights(T); for (let i = 0; i < 20; i++) check(PH.surprise(T), T); }
make(3, 300, (x, y) => [y * 255, 0, 90]); make(300, 2, x => [x * 255, 0, 90]); make(1, 1, () => [9, 9, 9]);
function check(v, T) { PH.params.forEach(p => A(v[p.id] >= p.min && v[p.id] <= p.max, p.id)); for (const [k, u] of Object.entries(PH.uniforms(v, T, null, 0))) (typeof u === 'number' ? [u] : Array.from(u)).forEach(x => A(Number.isFinite(x), k)); }
A.strictEqual(new Set(PH.params.map(p => p.id)).size, PH.params.length);
console.log('ok reader');
