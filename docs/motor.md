# Motorn: hur den är uppbyggd

Motorn i `motor/` gör ett teckenrecept (JSON) till rörelse och ritar en tecknare som utför
den. Den är ES-moduler rakt av: inget byggsteg, inga globaler och inget tillstånd mellan
anropen. Samma filer körs i webbläsaren och i Node.

```
recept (JSON) ──► kompilera(recept, { figur }) ──► tidslinje ──► bildruta(tl, t) ──► TeckenScen.visa
                        ▲                                                                  │
          figur = Utseende.los(utseende).figur                                  three.js ritar figuren
```

## Tre lager

| Lager | Var | Vad | Känner till |
| --- | --- | --- | --- |
| Kärnan | `motor/karna/`, samlad i `motor/engine.js` | Recept till tidslinje och tidslinje till bildruta. Ren räkning. | Ingenting utanför sig själv |
| Kring kärnan | `motor/*.js` | Utseenden, validering, kontroller, meningar, bokstavering, tal, laddning | Kärnan |
| Ritaren | `motor/rita/`, ingång `motor/render3d.js` | Bygger figuren i three.js och ställer den efter en bildruta | Kärnan och three.js |

Beroendena går åt ett håll: ritaren importerar kärnan, aldrig tvärtom, och inga moduler
importerar varandra i ring. Utanför ritaren (som behöver en duk) rör bara `ladda.js`
(felrutan på sidan) och `global.js` (bryggan nedan) webbläsarens globaler.

### Kärnan

| Modul | Ansvar |
| --- | --- |
| `matte.js` | Vektorer och easing |
| `figur.js` | Koordinatsystemet, lägena på kroppen och figuren (`skapaFigur`, `GRUNDFIGUR`) |
| `hand.js` | Handformerna och handens geometri (`handGeom`) |
| `arm.js` | Armbågen (invers kinematik) och lägen på den andra armen |
| `rorelse.js` | Receptens steg (för, kontakt, cirkel, båge …) till nycklar för en hand |
| `tvahand.js` | Tvåhandssteg som byggs ut till steg för varje hand |
| `spar.js` | Spåren utöver händerna: mun, bryn, blink, huvud, kropp, blick, känslor |
| `kompilera.js` | `kompilera(recept, { figur })`: ett recept till en tidslinje |
| `kedja.js` | `kedja(lista, { figur, … })`: flera recept till en tidslinje med övergångar |
| `tidslinje.js` | `poseVid`, `bildruta(tl, t)` och spegling |

### Kring kärnan

| Modul | Ansvar |
| --- | --- |
| `utseende.js` | Tecknarnas utseende. `los(utseende)` ger allt ritaren behöver och figuren (`.figur`) |
| `personer.js` | De sex återkommande personerna och deras situationer |
| `validera.js` | Kontrollerar att ett recept följer formatet |
| `arv.js` | Löser upp `arver` mellan recept |
| `ladda.js` | `Receptbok`: läser och validerar recepten. `laddaRecept()` för en sida |
| `kontroll.js` | Mäter ett kompilerat tecken: räckvidd, handled, fart, kollision, bild, kontakt |
| `mening.js` | En mening (`data/meningar.json`) till en tidslinje |
| `bokstavera.js`, `tal.js`, `munbild.js` | Handalfabetet, tal i delar och munbild ur svenska ord |
| `index.js` | Allt ovan samlat: `import { Tecken, Utseende, Mening, … } from './motor/index.js'` |

### Ritaren

`TeckenScen` (`rita/scen.js`) äger en three.js-scen. `utseende(u)` bygger eller återanvänder
en figur, `visa(tl, t, val)` ställer den efter `bildruta(tl, t)`. Figuren byggs av
`rita/kropp.js`, `rita/huvud.js`, `rita/har.js`, `rita/mun.js` och `rita/hand.js`, med
gemensamma material och former i `rita/grund.js`. `TeckenRutnat` (`rita/rutnat.js`) ritar
fyra scener i en duk.

## Figuren är ett värde

Olika tecknare har olika axelbredd, huvud, händer och bröstdjup, och lägena på kroppen följer
med. En tidslinje gäller därför för den figur den kompilerades för. Figuren skickas alltid
med, och tidslinjen bär den i `tl.figur`:

```js
import { TeckenScen } from './motor/render3d.js';
import { Tecken, laddaRecept } from './motor/index.js';

const { recept } = await laddaRecept();
const scen = new TeckenScen(duk, { utseende });          // scen.L.figur är tecknarens figur
let tl = Tecken.kompilera(recept.hej, { figur: scen.L.figur });
scen.visa(tl, t);

scen.utseende(annanTecknare);                            // ny tecknare: kompilera om
tl = Tecken.kompilera(recept.hej, { figur: scen.L.figur });
```

Figurer är frysta: mått och lägen går inte att byta ut. Vektorerna i figuren (axelpunkter,
lägen) är däremot vanliga listor. En fryst lista gör vektorräkningen i V8 ungefär fyra gånger
långsammare, vilket märks i både kontrollerna och uppspelningen. Att ingen funktion ändrar en
vektor hålls i stället av `test/figur.test.js`, som kör motorn med helt frysta figurer.

Utan `figur` används `GRUNDFIGUR`, måtten utan tecknare. Den finns för tester och verktyg;
spelet ritar alltid med en figur ur ett utseende.

I Node läser testerna modulerna med `require` (Node 22.12 eller senare):

```js
const Tecken = require('../motor/engine.js');
const tl = Tecken.kompilera(recept, { figur: Tecken.skapaFigur() });
const { H, V, mun, huvud } = Tecken.bildruta(tl, 0.4);
```

## Sidorna

Varje sida importerar motorn i sitt modulskript. Appens äldre skript (`app/*.js`) är inga
moduler och läser sina beroenden från `window`. Två av dem behöver motorns tabeller när de
laddas, och får dem av bryggan `motor/global.js`, som är det enda stället där motorn sätter
globaler:

```html
<script type="module">import { installera } from '../motor/global.js'; installera(window);</script>
<script defer src="./egentecknare.js"></script>
```

Service workern (`app/sw.js`) listar varje modul för offlinebruk. `test/pwa.test.js` följer
importerna från varje sida och fäller bygget om en modul saknas i listan eller står där
utan att användas.

## Vad som håller det på plats

- `npm run test:motor` jämför rörelsen, kontrollerna, valideringen och ritaren med facit
  (`docs/motorfacit.md`). Facit skrevs före omskrivningen till moduler och är oförändrat.
- `test/hjalp/scen.js` ger testerna en riktig `TeckenScen` utan WebGL.
- `test/hjalp/data.js` och `test/hjalp/mening.js` ger testerna recepten och meningarna.

## Känt och kvar

- `GRUNDFIGUR` har bröst och mage längre fram än någon tecknare. Många tester mäter mot den.
  Det vore renare att förvalet var `skapaFigur()`, men det ändrar testernas siffror.
- `personer.js` är spelinnehåll (namn, situationer, rekvisita) och hör egentligen hemma i `app/`.
- Vektorräkningen är känslig för hur listorna är lagrade. Frysta listor gör den ungefär fyra
  gånger långsammare, och ett enda recept kopierat med `structuredClone` gör detsamma för
  resten av processen. Recept ur JSON och figurer ur `skapaFigur` är snabba. Kärnan kopierar
  inte vektorerna vid ingången, så den som matar motorn från annat håll får se upp.
- Blinkningen har två källor: tidslinjens blinkspår och scenens egen tickblinkning.
- Valideringen släpper igenom några recept som kärnan inte kan kompilera (listan `luckor`
  i facit).
- `data/kategorier/*.json` är samma recept som `data/tecken.json`, uppdelade per kategori.
- Appens klassiska skript är kvar som de var. Bryggan försvinner den dag de blir moduler.
