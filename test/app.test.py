# the whole app in Chrome. Needs: pip install playwright pillow numpy, Google Chrome, ffprobe
import os, io, json, base64, subprocess, tempfile, glob
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
import threading, functools, http.server
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TMP = tempfile.mkdtemp(); SHOTS = os.environ.get('SHOTS', TMP)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=D)); threading.Thread(target=srv.serve_forever, daemon=True).start(); URL = f'http://127.0.0.1:{srv.server_port}/'
rng = np.random.default_rng(3); a = np.zeros((900, 1350, 3), np.uint8); a[:380] = (90, 150, 220); a[380:] = (70, 110, 50); a[300:640, 800:1100] = (220, 60, 40); a = np.clip(a + rng.normal(0, 9, a.shape), 0, 255).astype(np.uint8)
A, B = TMP + '/a.png', TMP + '/b.jpg'; Image.fromarray(a).save(A); g = np.linspace(0, 1, 5200)[None, :, None]; b = np.repeat((np.array([250, 210, 60]) * g + np.array([60, 10, 90]) * (1 - g)), 3900, 0).astype(np.uint8); Image.fromarray(b).save(B)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []
    def page(w, h, touch=False):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, accept_downloads=True); q = c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)))
        q.route('**/*', lambda r: r.continue_() if r.request.url.startswith((URL, 'blob:', 'data:')) else r.abort()); q.goto(URL); q.wait_for_timeout(500); return q
    def load(q, f, sel='#fA'): q.set_input_files(sel, f); q.wait_for_timeout(400); q.wait_for_function("document.getElementById('busy').hidden", timeout=60000); q.wait_for_timeout(500)
    def shot(q): return np.asarray(Image.open(io.BytesIO(base64.b64decode(q.evaluate("()=>new Promise(r=>{Phenotype.render();requestAnimationFrame(()=>requestAnimationFrame(()=>r(document.getElementById('cv').toDataURL())))})").split(',')[1]))).convert('RGB')).astype(int)
    q = page(1440, 900); v = lambda i: q.evaluate("i=>Phenotype.values[i]", i); vis = lambda s: q.locator(s).first.is_visible()
    load(q, A); assert q.evaluate("Phenotype.kit().level") == 'simple'
    rail = lambda: q.evaluate("[...document.querySelectorAll('.sk-rail > .sk-ri')].filter(b=>!b.hidden).map(b=>b.querySelector('span').textContent)")
    assert rail() == ['This photo'], rail(); print('Simple shows', q.evaluate("Phenotype.state().high.map(h=>h.label)"), q.evaluate("[...document.querySelectorAll('.sk-top button')].filter(b=>b.offsetParent).map(b=>b.textContent.trim())"))
    assert not vis('.sk-lvnote'); base = shot(q)
    # drag on the red block: sideways turns only that color, one undo takes it back
    r = q.locator('#cv').bounding_box(); X, Y = r['x'] + r['width'] * 950 / 1350, r['y'] + r['height'] * 470 / 900
    q.mouse.move(X, Y); q.mouse.down(); q.mouse.move(X + 60, Y + 3, steps=4); q.mouse.move(X + 200, Y + 5, steps=6); assert vis('#chip'); chip = q.inner_text('#chip'); q.mouse.up()
    red = q.evaluate("Phenotype.traits().colors.findIndex(c=>/red/i.test(c.name))"); assert v(f'c{red}h') == 120, (red, v(f'c{red}h')); im = shot(q); s = im.shape
    d = np.abs(im - base).mean(2); assert d[int(s[0] * .5), int(s[1] * .7)] > 40 and d[int(s[0] * .1):int(s[0] * .3), :int(s[1] * .5)].mean() < 2; print('drag:', chip)
    assert not vis('.sk-lvnote'); q.locator('.sk-tb', has_text='Start over').wait_for(); undo = q.locator('.sk-top button[title*="Undo" i]').first; undo.click(); assert v(f'c{red}h') == 0; assert np.abs(shot(q) - base).max() <= 2
    # the slider in "This photo" drives the same variable, and Surprise me / Start over
    h0 = q.evaluate("Phenotype.state().high[0].id"); q.evaluate("()=>{const i=document.getElementById('h0');i.value=90;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}"); assert v(h0) == 90 and q.evaluate("i=>+document.getElementById(i).value", h0) == 90
    q.locator('.sk-tb', has_text='Surprise me').click(); q.wait_for_timeout(200); assert np.abs(shot(q) - base).mean() > 4; q.screenshot(path=SHOTS + '/simple.png'); q.locator('.sk-tb', has_text='Start over').click(); assert np.abs(shot(q) - base).max() <= 2
    # Save in Simple: one press, full size, standard name
    with q.expect_download() as dl: q.locator('.sk-tb', has_text='Save').click()
    f = dl.value; n = f.suggested_filename; f.save_as(TMP + '/o.png'); o = Image.open(TMP + '/o.png'); assert o.size == (1350, 900), o.size; print('saved', n); assert n.startswith('Phenotype 2') and n.endswith('.png'); assert np.abs(np.asarray(o.convert('RGB')).astype(int) - a).max() <= 2
    # My setup starts as Simple and can take single settings
    q.wait_for_timeout(300); q.click('.sk-lv [data-lv=my]'); assert vis('.sk-lvp'); assert rail() == ['This photo']
    q.locator('.sk-lvp input[data-key="lc"]').check(); assert 'Light' in rail(); q.locator('.sk-lvp button', has_text='Done').click(); q.screenshot(path=SHOTS + '/my.png')
    q.evaluate("Phenotype.kit().openSection('light')"); q.wait_for_timeout(300); assert q.evaluate("[...document.querySelectorAll('.sk-pal[data-sec=light] .sk-cell')].filter(c=>c.offsetParent).length") == 1
    q.click('.sk-lv [data-lv=full]'); assert len(rail()) == 9
    for sec in ['photo', 'colors', 'regions', 'light', 'texture', 'structure', 'second', 'anim', 'view']:
        q.evaluate("s=>Phenotype.kit().openSection(s)", sec); q.wait_for_timeout(250)
        bad = q.evaluate("s=>[...document.querySelectorAll('.sk-pal[data-sec='+s+'] .sk-cell')].filter(c=>c.offsetParent).filter(c=>{const l=c.querySelector('.sk-lab');return !l.textContent.trim()||l.scrollWidth>l.clientWidth+1}).map(c=>c.textContent)", sec); assert not bad, (sec, bad)
        q.screenshot(path=f'{SHOTS}/full_{sec}.png')
    # second photo (5200 x 3900): traits cross over, swap works
    load(q, B, '#fB'); assert v('bc') == 100; bright = shot(q); assert np.abs(bright - base).mean() > 10; q.evaluate("Phenotype.kit().openSection('second')"); q.wait_for_timeout(400); q.screenshot(path=SHOTS + '/second.png')
    for t in ['ba', 'bl', 'bt', 'bf', 'bm']: q.evaluate("t=>{Phenotype.setAll(PH.defaults());Phenotype.set(t,100)}", t); assert np.abs(shot(q) - base).mean() > 0.3, t
    q.click('#bSwap'); q.wait_for_timeout(500); q.wait_for_function("document.getElementById('busy').hidden", timeout=60000); q.wait_for_timeout(400); assert q.evaluate("Phenotype.traits().aspect") > 1.3 and v('bm') == 100
    # a large export matches the preview
    q.evaluate("Phenotype.setAll(Object.assign(PH.defaults(),{fa:50,sw:90,t2:60,c0h:80}))"); small = Image.fromarray(shot(q).astype(np.uint8))
    with q.expect_download(timeout=120000) as dl: q.evaluate("Phenotype.kit().setLevel('simple')"); q.locator('.sk-tb', has_text='Save').click()
    dl.value.save_as(TMP + '/big.png'); big = Image.open(TMP + '/big.png').convert('RGB'); assert max(big.size) == 4096, big.size; dd = np.abs(np.asarray(big.resize(small.size, Image.LANCZOS)).astype(int) - np.asarray(small).astype(int)).mean(); print('4096 export vs preview, mean difference', round(dd, 2)); assert dd < 2.5
    # animation: the loop closes, video files are real
    load(q, A); q.evaluate("Phenotype.kit().setLevel('full')"); q.evaluate("Phenotype.kit().openSection('anim')"); q.click('#bAuto'); q.wait_for_timeout(500); f1 = shot(q); q.wait_for_timeout(500); assert np.abs(shot(q) - f1).mean() > 0.2
    q.evaluate("()=>{const l=document.getElementById('aLen');l.value=2;l.dispatchEvent(new Event('input',{bubbles:true}))}"); q.screenshot(path=SHOTS + '/anim.png')
    for fmt in ['MP4', 'WebM']:
        q.locator('.sk-tb', has_text='Export').click(); q.wait_for_timeout(200)
        if fmt == 'MP4': q.screenshot(path=SHOTS + '/export.png')
        try:
            with q.expect_download(timeout=280000) as dl: q.locator('.sk-xp .sk-btn', has_text=fmt).click()
        except Exception as e: print(fmt, 'FAILED', q.evaluate("[...document.querySelectorAll('.sk-toast')].map(t=>t.textContent)")); raise
        f = dl.value; path = TMP + '/v.' + fmt.lower(); f.save_as(path); print(f.suggested_filename, subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,width,height,nb_read_frames', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout.strip()); q.wait_for_timeout(500)
    # traits file round trip
    q.click('#bStop'); q.evaluate("()=>{Phenotype.setAll(Object.assign(PH.defaults(),{fa:33,c0h:-50}));Phenotype.commit();Phenotype.kit().openSection('photo')}"); q.wait_for_timeout(300)
    with q.expect_download() as dl: q.click('#bSaveT')
    dl.value.save_as(TMP + '/t.json'); q.evaluate("Phenotype.setAll(PH.defaults())"); q.set_input_files('#fT', TMP + '/t.json'); q.wait_for_timeout(300); assert v('fa') == 33 and v('c0h') == -50
    # themes
    for t in ['light', 'sepia', 'contrast']: q.evaluate("t=>{localStorage['snicker02.theme']=t}", t); q.reload(); q.wait_for_timeout(500); load(q, A); q.evaluate("Phenotype.kit().openSection('colors')"); q.wait_for_timeout(300); q.screenshot(path=f'{SHOTS}/theme_{t}.png'); assert (q.evaluate("getComputedStyle(document.querySelector('.sk-pal[data-sec=colors]')).backgroundColor") != 'rgb(23, 24, 28)'), t
    # phones
    for w, h in [(390, 844), (844, 390)]:
        m = page(w, h, True); m.screenshot(path=f'{SHOTS}/phone0_{w}.png'); load(m, A); m.screenshot(path=f'{SHOTS}/phone_{w}.png'); c = m.locator('#cv').bounding_box(); m.touchscreen.tap(c['x'] + c['width'] / 2, c['y'] + c['height'] / 3); m.wait_for_timeout(200); assert m.locator('#chip').is_visible()
        m.evaluate("Phenotype.kit().setLevel('full')"); m.wait_for_timeout(400); m.evaluate("Phenotype.kit().openSection('colors')"); m.wait_for_timeout(300); m.screenshot(path=f'{SHOTS}/phonef_{w}.png'); assert m.evaluate("document.documentElement.scrollWidth") <= w
    assert not errs, errs; print('ok app'); br.close()
