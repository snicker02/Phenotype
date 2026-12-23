// every shader through glslangValidator
delete globalThis.window;
global.window = undefined; require('../engine/renderer.js'); const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ph-'));
for (const [n, s] of Object.entries(globalThis.PH.shaders)) { const f = path.join(d, n + (n === 'vert' ? '.vert' : '.frag')); fs.writeFileSync(f, '#version 100\n' + s); execFileSync('glslangValidator', [f], { stdio: 'inherit' }); }
console.log('ok shaders');
