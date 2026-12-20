#!/usr/bin/env python3
"""En titt på sidan i mobilbredd. python3 look.py UT.png [tecken] [t] [vy]"""
import sys, mimetypes
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).resolve().parent
THREE = HERE.parent / 'node_modules/three/build/three.module.min.js'
def serve(route):
    url = route.request.url
    if 'cdn.jsdelivr.net/npm/three' in url: return route.fulfill(path=str(THREE), content_type='text/javascript')
    if 'tecken.test/' not in url: return route.abort()
    p = HERE.parent / 'motor' / (url.split('tecken.test/')[1].split('?')[0] or 'index.html')
    route.fulfill(path=str(p), content_type=mimetypes.guess_type(str(p))[0] or 'text/plain')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-networking'])
    pg = b.new_page(viewport={'width': 390, 'height': 800}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type == 'error' else None)
    pg.route('**/*', serve)
    pg.goto('http://tecken.test/index.html')
    pg.wait_for_function('window.__sida', timeout=20000)
    tecken = sys.argv[2] if len(sys.argv) > 2 else 'tack'
    pg.click(f'#tecken [data-id="{tecken}"]')
    pg.evaluate('([t, vy]) => { __sida.lage.spelar = false; __sida.lage.vy = vy; __sida.satt(t); }', [float(sys.argv[3]) if len(sys.argv) > 3 else 1.0, float(sys.argv[4]) if len(sys.argv) > 4 else 0])
    if len(sys.argv) > 5 and sys.argv[5] == 'nara': pg.click('#narbild')
    if len(sys.argv) > 5 and sys.argv[5].startswith('person:'):
        pg.wait_for_timeout(1500)
        pg.click(f'#galleri [data-namn="{sys.argv[5][7:]}"]')
        pg.click('#anpassa summary')
        if len(sys.argv) > 6: pg.click('#' + sys.argv[6])
    pg.wait_for_timeout(300)
    pg.screenshot(path=sys.argv[1], full_page=True)
    print('scroll', pg.evaluate('[document.documentElement.scrollWidth, document.documentElement.clientWidth, document.documentElement.scrollHeight]'))
    for e in errs[:10]: print(e)
    b.close()
