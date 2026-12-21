#!/usr/bin/env python3
"""Rendera kontaktkartor av teckenmotorn.
  python3 shoot.py UT.png tecken id1,id2 [n] [cell] [vy] [zoom]
  python3 shoot.py UT.png former flat,knuten [cell]
  python3 shoot.py UT.png kanslor glad,arg|- [cell]   känsloansikten i närbild (- = alla sex)
  python3 shoot.py UT.png ark id [cell]         QA-ark för ett tecken
  python3 shoot.py UT.png fil recept.json [cell] QA-ark för ett recept ur en JSON-fil (B37);
      receptet behöver inte finnas i data/tecken.json och inget skrivs i data/
"""
import sys, json, base64, mimetypes
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE = Path(__file__).resolve().parent
out, lage = sys.argv[1], sys.argv[2]
# Läget 'fil' tar en sökväg (som kan innehålla komma), övriga lägen en kommalista med id.
ids = [sys.argv[3]] if lage == 'fil' else sys.argv[3].split(',')
recept = None
if lage == 'fil':
    with open(sys.argv[3], encoding='utf-8') as fh:
        recept = json.load(fh)
THREE = HERE.parent / 'node_modules/three/build/three.module.min.js'
def serve(route):
    url = route.request.url
    if 'cdn.jsdelivr.net/npm/three' in url:
        return route.fulfill(path=str(THREE), content_type='text/javascript')
    del_ = url.split('tecken.test/')[1].split('?')[0]
    p = HERE.parent / 'motor' / del_
    if not p.exists(): p = HERE.parent / del_   # ../data/ och ../app/ ligger bredvid motor/
    if not p.exists(): return route.fulfill(status=404, body='')
    route.fulfill(path=str(p), content_type=mimetypes.guess_type(str(p))[0] or 'text/plain')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                                                    '--ignore-gpu-blocklist', '--disable-background-networking', '--disable-sync'])
    pg = b.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') else None)
    pg.route('**/*', serve)
    pg.goto('http://tecken.test/qa.html')
    try:
        pg.wait_for_function('window.klar === true', timeout=20000)
        if lage == 'figurer':
            info = pg.evaluate('([hel,c,slump]) => window.qaFigurer(slump ? Array.from({length: slump}, (_, i) => { let x = 7 + i * 13; const r = () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; return TeckenUtseende.slumpa(r); }) : TeckenUtseende.FORVAL, c, hel)', [ids[0] == 'hel', int(sys.argv[4]) if len(sys.argv) > 4 else 260, int(sys.argv[5]) if len(sys.argv) > 5 else 0])
        elif lage == 'samma':
            info = pg.evaluate('([ids,c,t]) => window.qaSammaTecken(ids, TeckenUtseende.FORVAL, c, t)', [ids, int(sys.argv[4]) if len(sys.argv) > 4 else 200, json.loads(sys.argv[5]) if len(sys.argv) > 5 else None])
        elif lage == 'mun':
            info = pg.evaluate('([n,c]) => window.qaMun(n,c)', [ids, int(sys.argv[4]) if len(sys.argv) > 4 else 200])
        elif lage == 'kanslor':
            # Namn efter kommatecken; '-' eller tomt visar alla i KANSLA.
            namn = [] if ids == ['-'] or ids == [''] else ids
            info = pg.evaluate('([n,c]) => window.qaKanslor(n,c)', [namn, int(sys.argv[4]) if len(sys.argv) > 4 else 300])
        elif lage == 'ansikte':
            info = pg.evaluate('([id,t,c]) => window.qaAnsikte(id,t,c)', [ids[0], json.loads(sys.argv[4]), int(sys.argv[5]) if len(sys.argv) > 5 else 300])
        elif lage == 'ark':
            info = pg.evaluate('([id,c]) => window.qaArk(id,c)', [ids[0], int(sys.argv[4]) if len(sys.argv) > 4 else 220])
        elif lage == 'fil':
            info = pg.evaluate('([r,c]) => window.qaFil(r,c)', [recept, int(sys.argv[4]) if len(sys.argv) > 4 else 220])
        elif lage == 'former':
            cell = int(sys.argv[4]) if len(sys.argv) > 4 else 260
            info = pg.evaluate('([n,c]) => window.qaFormer(n,c)', [ids, cell])
        else:
            n = int(sys.argv[4]) if len(sys.argv) > 4 else 6
            cell = int(sys.argv[5]) if len(sys.argv) > 5 else 300
            val = {'vy': float(sys.argv[6]) if len(sys.argv) > 6 else 0, 'zoom': float(sys.argv[7]) if len(sys.argv) > 7 else 1}
            if len(sys.argv) > 8: val['tider'] = json.loads(sys.argv[8])
            info = pg.evaluate('([ids,n,cell,val]) => window.qa(ids,n,cell,val)', [ids, n, cell, val])
        data = pg.evaluate("document.getElementById('c').toDataURL('image/jpeg', 0.9)")
        Path(out).write_bytes(base64.b64decode(data.split(',')[1]))
        print(json.dumps(info, ensure_ascii=False))
    except Exception as e:
        print('FEL', e)
    for e in errs[:12]: print(e)
    b.close()
