# Passa tecknet

Ett sällskapsspel för att lära sig grunderna i svenskt teckenspråk, för en mobil
och ett helt sällskap. Tecknen ritas av en egen 3D-motor ur korta recept. Inget
material är filmat eller kopierat.

Projektet är i idéstadiet. Motorn och en testsida finns, spelet är inte byggt än.

- [Konceptet](docs/koncept.md): tesen, spelet, nybörjartrappan och källor.
- [Backloggen](docs/backlogg.md): 137 uppgifter i 16 epos, även som [CSV](docs/backlogg.csv).
- [Arbetssätt](docs/arbetssatt.md): tåget som levererar var tionde minut (`npm run tag`), AI-teamet, deploy till main och tokenprognoser i [planering/](planering/).

## Motorn

| Fil | Vad |
| --- | --- |
| `motor/engine.js` | Recept till rörelse: handformer, lägen, armar (IK), mun och tidslinje. Global `Tecken`. |
| `motor/signs.js` | Laddar teckenrecepten ur `data/tecken.json` (fetch i webbläsaren, require i Node). Globala `TeckenRecept` och löftet `TeckenLaddning`. |
| `motor/utseende.js` | Tecknarens utseende, tio färdiga tecknare och slumpning. Global `TeckenUtseende`. |
| `motor/render3d.js` | Ritar figuren med three.js (ES-modul). |
| `motor/index.html` | Testsidan: välj tecken och tecknare, fart, vy och närbild. |
| `data/tecken.json` | Teckenrecepten (hej, tack, bil, äta, dricka, kaffe) som ren JSON. Enda källan, används på sajten och i Node. |

Ett recept är ren data, till exempel:

```json
{
  "ord": "tack",
  "mun": { "segment": [{ "form": "öppen", "vikt": 1.2 }, { "form": "glipa", "vikt": 1 }], "start": 0, "langd": 0.6 },
  "form": "T", "rikt": "fram", "vrid": "vänster",
  "start": { "lage": "neutralhög", "flytt": [-0.03, -0.075, -0.07] },
  "steg": [
    { "typ": "håll", "tid": 0.08 },
    { "typ": "för", "hall": "fram", "langd": 0.13, "tid": 0.34, "mjuk": "ut" },
    { "typ": "håll", "tid": 0.1 }
  ]
}
```

## Köra lokalt

```sh
npm start            # öppna http://localhost:8000/motor/
```


### QA-verktyg

Kräver Python, Playwright och Chrome.

```sh
npm i                                             # three.js lokalt för verktygen
python3 verktyg/look.py out/sida.png kaffe 1.0 0  # testsidan i mobilbredd
python3 verktyg/shoot.py out/ark.jpg samma hej,kaffe 250   # tecken på alla tecknare
python3 verktyg/shoot.py out/ark-kaffe.jpg ark kaffe       # QA-ark för ett tecken
```

QA-arket för ett tecken går också att öppna direkt: `motor/qa.html?ark=ID`.
Hur ett nytt tecken tas fram steg för steg står i [docs/arbetsflode.md](docs/arbetsflode.md).

## Om din data

Inga konton och ingen server. Spelet skickar ingenting från mobilen: namnen och topplistan
sparas bara i den här mobilen. En pågående match sparas i mobilens lagring (localStorage,
nyckeln `passa-tecknet-match`) så att den kan fortsättas, och raderas när matchen är slut. Inga cookies, ingen analys och inga typsnitt eller skript från andra domäner.
Allt hämtas med relativa sökvägar från samma sajt. Det kontrolleras av
`test/integritet.test.js`. Appen har samma text under Om din data på startskärmen.

## Licens och ursprung

Recepten i `data/tecken.json` bygger på Svenskt teckenspråkslexikon (Stockholms universitet),
vars data har licensen CC BY-NC-SA 4.0. Lexikonets data får användas som underlag och läsas in
maskinellt, med erkännande av Stockholms universitet. Teckendatat i `data/` släpps under samma
licens, CC BY-NC-SA 4.0, se [data/LICENS.md](data/LICENS.md). Koden har MIT-licens, se
[LICENSE](LICENSE). Appen är icke-kommersiell.

Inget annat kopieras: ingen text, bild eller rörelsebeskrivning från kurser, filmer eller andra
lexikon, och inga filmer eller foton från lexikonet checkas in. Varje recept renderas som QA-ark
och jämförs mot lexikonet; avvikelser skrivs ner och rättas. Hela flödet beskrivs i
[docs/arbetsflode.md](docs/arbetsflode.md).

Alla tecken är ogranskade utkast tills döva granskare har godkänt dem.

## Viktigt

- Det här är svenskt teckenspråk (STS), inte TAKK eller tecken som stöd.
- Ingen tecknare har granskat tecknen än. Inget här är ett läromedel.
- Svenskt teckenspråkslexikon används som underlag och facit, med erkännande av Stockholms universitet.
