# Passa tecknet

Ett sällskapsspel för att lära sig grunderna i svenskt teckenspråk, för en mobil
och ett helt sällskap. Mobilen går runt i gruppen, en 3D-tecknare visar ett tecken och
den som håller mobilen gissar. Tecknen ritas av en egen 3D-motor ur korta recept. Inga
filmer eller foton används.

Tesen, spelet, nybörjartrappan och källorna beskrivs i [Konceptet](docs/koncept.md).
Alla tecken är **ogranskade utkast** tills döva granskare har godkänt dem.

- [Backloggen](docs/backlogg.md), även som [CSV](docs/backlogg.csv).
- [Arbetssätt](docs/arbetssatt.md): tåget som levererar (`npm run tag`) och AI-teamet.

## Starta och testa

```sh
npm start   # http://localhost:8000/app/ är spelet, http://localhost:8000/motor/ är motorns testsida
npm test    # hela testsviten med node --test
npm run test:motor   # bara skyddsnätet för motorn och tecknen, några sekunder
```

Motorn (`motor/`) och tecknen (`data/`) är låsta av ett facit: se [Motorfacit](docs/motorfacit.md).

Koden är ren HTML och JavaScript utan byggsteg. Spelet och pluggkorten ligger i `app/`
(`index.html`, `spel.js`, `plugg.html`, `plugg.js`, `design.css`).

### Installera och helskärm

Sajten är en installerbar webbapp (`app/manifest.webmanifest` och `app/sw.js`). Installerad öppnas den i helskärm, och på iPhone utan
webbläsarens fält. `app/helskarm.js` sköter knappen för helskärm och raden Installera appen på startskärmen. Alla sidor går ut till
skärmens kanter; avståndet till klockan och strecket längst ner finns som `--topp` och `--botten` i `design.css`.
Skärmbilderna i telefonens installationsruta ritas om med `node verktyg/skarmbilder.mjs`.

### Designen

Utseendet heter Scenen: den som tecknar fyller skärmen mot en ren färg, och valen ligger på ett vitt blad nederst.
Färger, mått och gemensamma delar finns i `design.css`, sidornas utseende i `scenen.css` (laddas sist), scenens färger i `design.js` och
sidornas uppbyggnad i `scenen.js`. Loggan och appikonen är Vinken (`ikoner/vinken*`).
Bilderna i `app/scen/` (ämnena, Pluggkort, Meningar och Samtal) ritas om med `node verktyg/rita-scen.mjs`.

## Sorter

En sort ändrar hur tecknet visas under en runda. Sorterna finns i
[app/sorter.js](app/sorter.js) och har var sin `visning(t, slump)` som ger spegling,
kameravinkel och fart:

- **Vanlig**: tecknet visas framifrån i normal fart, omväxlande höger- och vänsterhänt.
- **Spegeln**: tecknet visas vänsterhänt eller från sidan, lottat en gång per runda.
- **Snabbare och snabbare**: tecknet börjar i kvarts fart och farten fördubblas tills den är normal.

## Smart läge i Pluggkort

Smart läge övar alla ord, oavsett ämne. Nya tecken kommer i ordning från vanliga och lätta till ovanliga och svåra
([app/smart.js](app/smart.js)). Hur vanligt ordet är väger 70 procent och hur svårt tecknet är 30 procent.

- Hur vanligt ett ord är står i `data/ordfrekvens.json` och gäller svensk text, inte svenskt teckenspråk.
  Kör `python3 verktyg/ordfrekvens.py` när nya tecken har lagts till.
- Svårigheten räknas ur receptet: händer, handformer och rörelser. Den är en uppskattning.

## Bokstäver, Meningar, Samtal och Möt tecknarna

- **Bokstäver** (`app/bokstaver.html`): titta på handalfabetets 29 bokstäver, bokstavera ditt namn och träna på att
  känna igen bokstäver och ord. Bokstäver du missar kommer oftare. Bokstäverna ligger i `data/handalfabet.json` och
  följer formbeskrivningarna i Svenskt teckenspråkslexikon.
- **Meningar** (`app/meningar.html`): tecknaren tecknar en hel mening ur `data/meningar.json` och du väljer ett ord
  för varje tecken. Sedan visas meningen på svenska. Missade tecken kommer först i Pluggkort nästa gång.
- **Samtal** (`app/samtal.html`): två personer pratar med varandra. Du tittar först utan text och svarar sedan på
  frågor om vad de sa. Samtalen ligger i `data/samtal.json`.
- **Möt tecknarna** (`app/personer.html`): de tio personerna berättar själva vad de heter, var de bor och vad de gör,
  med korta meningar ur `data/berattelser.json`.

Bokstäver, Meningar och Möt tecknarna spelar tecknen med [app/meningsspelare.js](app/meningsspelare.js). Samtal har en egen
spelare för två tecknare.

## Trappan och kategorierna

Tecknen lärs ut i en nivåtrappa med tio nivåer. Varje nivå har ett antal tecken och
meningar och en eller flera kategorier, från Hälsa och be om hjälp och Jag, du och andra på nivå 1
till Beskrivande ord på nivå 10. Trappan, kategorierna, räddningspaketet och limpaketet
står i [data/omfang.json](data/omfang.json), som är ett utkast som produktägaren ska
bekräfta. Räddningspaketet är orden man behöver för att klara ett samtal, som igen och tack.
Namnet är internt: i appen heter kategorin Hälsa och be om hjälp. Tanken bakom trappan beskrivs i [Konceptet](docs/koncept.md).

## Motorn

Motorn i `motor/` gör recept till rörelse och ritar en tecknare med three.js. Den är
ES-moduler utan byggsteg, globaler eller tillstånd, och körs likadant i webbläsaren och i
Node (22.12 eller senare). Uppbyggnaden beskrivs i [docs/motor.md](docs/motor.md).

| Fil | Vad |
| --- | --- |
| [motor/engine.js](motor/engine.js) | Kärnan (`motor/karna/`): recept till tidslinje (`kompilera`) och tidslinje till bildruta (`bildruta`). |
| [motor/render3d.js](motor/render3d.js) | Ritaren (`motor/rita/`): `TeckenScen` ritar figuren med three.js. |
| [motor/utseende.js](motor/utseende.js) | Tecknarnas utseende, mått och slumpning. |
| [motor/ladda.js](motor/ladda.js) | Läser och validerar recepten ur `data/tecken.json`. |
| [motor/validera.js](motor/validera.js) | Kontrollerar att recepten följer formatet. |
| [motor/kontroll.js](motor/kontroll.js) | Mäter ett tecken: räckvidd, handled, fart, kollision, bild och kontakt. |
| [motor/index.js](motor/index.js) | Alla moduler utom ritaren, samlade för import. |
| [motor/index.html](motor/index.html) | Testsidan: välj tecken och tecknare, fart, vy och närbild. |
| [motor/qa.html](motor/qa.html) | QA-arket för ett tecken: `motor/qa.html?ark=ID`. |

```js
import { TeckenScen } from './motor/render3d.js';
import { Tecken, laddaRecept } from './motor/index.js';

const { recept } = await laddaRecept();
const scen = new TeckenScen(duk, {});
const tl = Tecken.kompilera(recept.hej, { figur: scen.L.figur });
scen.visa(tl, 0.4);
```

## Recepten

Ett tecken är ett recept i ren JSON i [data/tecken.json](data/tecken.json), samma fil på
sajten och i Node. Fälten (handform, läge, riktning, steg, mun med mera) beskrivs i
[docs/receptformat.md](docs/receptformat.md). Hur man väljer mellan varianter av ett tecken
står i [docs/varianter.md](docs/varianter.md).

Hur ett nytt tecken tas fram, från lexikonet till recept, QA-ark och granskning, beskrivs
steg för steg i [docs/arbetsflode.md](docs/arbetsflode.md).

### QA-verktyg

Kräver Python, Playwright och Chrome.

```sh
npm i                                             # three.js lokalt för verktygen
python3 verktyg/look.py out/sida.png kaffe 1.0 0  # testsidan i mobilbredd
python3 verktyg/shoot.py out/ark-kaffe.jpg ark kaffe       # QA-ark för ett tecken
```

## Granskning

Varje recept renderas som QA-ark och jämförs mot Svenskt teckenspråkslexikon. Döva
granskare går sedan igenom arket och godkänner tecknet eller skickar tillbaka det med
kommentarer. Statusen för varje tecken (`utkast`, `granskat` eller `godkant`, med vem och
när) står i [data/granskning.json](data/granskning.json) och visas som etikett i appen och
på QA-arket. Ändras ett godkänt recept måste det granskas igen. Steg 6 och 7 i
[docs/arbetsflode.md](docs/arbetsflode.md) beskriver granskningen. Än så länge är alla
tecken ogranskade utkast.

## Om din data

Inga konton och ingen server. Spelet skickar ingenting från mobilen: namnen och topplistan
sparas bara i den här mobilen. En pågående match sparas i mobilens lagring (localStorage,
nyckeln `passa-tecknet-match`) så att den kan fortsättas, och raderas när matchen är slut. Det man har lärt sig går att
nollställa i Pluggkorts inställningar (`app/nollstall.js`). Inga cookies, ingen analys och inga typsnitt eller skript från andra domäner.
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
