#!/usr/bin/env python3
"""Skriver data/ordfrekvens.json: hur vanligt varje teckens ord är i svensk text (zipf-skala).

Talen kommer ur wordfreq (Robyn Speer, data CC BY-SA 4.0) och gäller svenska ord, inte svenskt teckenspråk.
Kör om när nya tecken har lagts till:

    pip install wordfreq==3.1.1 && python3 verktyg/ordfrekvens.py
"""
import json
from pathlib import Path

from wordfreq import zipf_frequency

DATA = Path(__file__).resolve().parent.parent / 'data'

# Ord som skrivs som ett annat, vanligare ord slås upp i en böjning som bara kan betyda tecknet.
# "Får" är till exempel oftast verbet få, inte djuret.
SLA_UPP = {
    'får': 'fåren', 'val': 'valar', 'man': 'mannen', 'var': 'vart', 'banan': 'bananer',
    'tiger': 'tigrar', 'get': 'getter', 'ko': 'kor', 'bro': 'bron',
}


def main():
    recept = json.loads((DATA / 'tecken.json').read_text('utf-8'))
    zipf = {i: zipf_frequency(SLA_UPP.get(i, r.get('ord', i)), 'sv') for i, r in recept.items()}
    ut = {
        'kalla': 'wordfreq 3.1.1, Robyn Speer (https://github.com/rspeer/wordfreq)',
        'licens': 'CC BY-SA 4.0',
        'anteckning': 'Hur vanligt ordet är i svensk text, på zipf-skalan. Det är inte frekvenser ur svenskt '
                      'teckenspråk: de hör hemma i frekvens.json. Skapad av verktyg/ordfrekvens.py.',
        'zipf': dict(sorted(zipf.items(), key=lambda x: (-x[1], x[0]))),
    }
    (DATA / 'ordfrekvens.json').write_text(json.dumps(ut, ensure_ascii=False, indent=1) + '\n', 'utf-8')


if __name__ == '__main__':
    main()
