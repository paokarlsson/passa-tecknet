# Receptformat: rörelsesteg

Ett recept i `data/tecken.json` har `form`, `rikt`, `vrid`, valfri `start` och en lista `steg`.
Varje steg har en `typ`. Håll skrivs som namn (`upp`, `ned`, `fram`, `in`, `höger`, `vänster`),
som en lista som summeras (`["fram", "höger"]`) eller som `[x, y, z]`. Längder är i meter.
`motor/validera.js` kontrollerar fälten och ger svenska fel med sökväg, till exempel
`x: steg[0].antal: måste vara ett heltal som är minst 1, fick 0`.

| typ | obligatoriska fält | valfria fält | rörelse |
|---|---|---|---|
| `håll` | – | `tid` | handen står still |
| `för` | `hall` | `langd`, `bage`, `bagHojd`, `rikt`, `vrid`, `form`, `tid`, `mjuk` | rak rörelse, eller båge med `bage` |
| `kontakt` | `mot` eller `kontakt` | `del`, `flytt`, `tid` | en handdel förs till ett läge |
| `slå` | `hall` | `grader`, `form`, `flytt`, `tid` | handen vrids kring handleden |
| `vrid` | `till` | `form`, `tid` | underarmen vrids |
| `form` | `till` | `tid`, `mjuk` | handformen byts |
| `cirkel` | `u`, `w` | `radie`, `varv`, `tid` | cirkel som börjar åt `u` och går mot `w` |
| `sicksack` | `hall`, `tvär`, `antal` | `langd`, `bredd`, `tid` | se nedan |
| `spiral` | `u`, `w`, `radie`, `slutradie` | `varv`, `fram`, `langd`, `tid` | se nedan |
| `båge` | `hall`, `bukt` | `langd`, `hojd`, `till`, `tid` | se nedan |
| `upprepa` | `steg` | `n`, `krymp` | stegen körs `n` gånger (standard 2) |

## Nya steg i sprint 19 (B8)

- **`sicksack`** går `langd` (standard 0,1) längs `hall` i `antal` delsträckor, en nyckel per hörn.
  Hörnen växlar ±`bredd`/2 (standard 0,03) längs `tvär`, och sista nyckeln landar på linjens slut.
  Rörelsen är jämn (`lin`). `antal` måste vara ett heltal ≥ 1.
- **`spiral`** är en cirkel där radien går jämnt från `radie` till `slutradie` under `varv` varv
  (10 nycklar per varv). Mindre slutradie ger en spiral inåt, större en spiral utåt. Med `fram`
  (ett håll) och `langd` flyttas mittpunkten samtidigt framåt, som en skruv. Radierna måste vara > 0.
- **`upprepa` med `krymp`** (0 till under 1): varje varv skalar `langd`, `radie`, `slutradie`,
  `bredd` och `bagHojd` med (1 − krymp)^i, där i är varvets nummer från 0. Utan `krymp` är
  upprepningen exakt som förut.

## Nytt i sprint 20 (B8 och C1)

- **`båge`** för handen från där den står till ett mål: `langd` (standard 0,1) längs `hall`, eller
  till läget `till` om det anges. Banan är en kvadratisk Bézierkurva i 6 nycklar som buktar ut åt
  `bukt` (görs vinkelrät mot den raka linjen). Mitt på banan är avståndet från linjen `hojd`
  (standard 0,04). Rörelsen är jämn (`lin`) och standardtiden 0,3 s.
- **`upprepa` med `krymp`** skalar nu också standardvärden som inte står utskrivna: `langd` i
  `för`, `sicksack` och `båge`, `bagHojd` i `för` med `bage`, `radie` i `cirkel` och `spiral`,
  spiralens `langd` framåt, bågens `hojd` och `flytt` i `slå`. `kontakt` går till fasta lägen och
  krymper inte.
- **`bryn`** (receptfält, likt `mun`) ger ögonbrynen ett eget spår: `"bryn": ["lyft"]` eller
  `"bryn": { "forlopp": ["lyft", "ihop"] }`. Lägen: `neutral`, `lyft`, `sank`, `ihop`,
  `lyft+ihop` och `sank+ihop`. Lägena delar slaget lika, tonas in och ut på 0,12 s och är
  neutrala före och efter. `Tecken.brynVid(tl.bryn, t)` ger `{ lyft: -1..1, ihop: 0..1 }`.
  Tecknaren lyfter och sänker brynen och drar ihop dem mot mitten. Okända lägen ger fel i
  valideringen. Lägena är egna utkast och inte granskade.
- **`huvud`** (receptfält, byggt likt `bryn`) ger huvudet ett eget spår: `"huvud": ["nick"]` eller
  `"huvud": { "forlopp": ["luta-hoger", "fram"] }`. Lägen: `neutral`, `luta-vanster`,
  `luta-hoger`, `fram` och `bak`. Rörelser: `nick` (upprepad nedåtrörelse) och `skaka`
  (upprepad sidovridning), som svänger 2,5 gånger över sin del av slaget och tonas in och ut.
  `Tecken.huvudVid(tl.huvud, t)` ger `{ nick, vrid, luta, fram }` i radianer och meter och är
  neutralt före och efter slaget. Tecknaren vrider huvudet högst ca 25 grader. Vid
  vänsterhänt visning speglas vrid och luta. Okända lägen ger fel i valideringen. Lägena är
  egna utkast och inte granskade. Fraslång skakning (C8) kommer senare.
  Läget `fram-nick` (C7) är huvudet fram med en lätt nick framåt.
- **`kropp`** (receptfält, C5, byggt likt `huvud`) ger överkroppen ett eget spår:
  `"kropp": ["ryck"]` eller `"kropp": { "forlopp": ["luta-hoger", "vrid-vanster"] }`. Lägen i
  `Tecken.KROPPLAGE`: `neutral`, `luta-vanster`, `luta-hoger`, `vrid-vanster`, `vrid-hoger` och
  `ryck` (axelryck). `Tecken.kroppVid(tl, t)` (tidslinjen eller spåret `tl.kropp`) ger
  `{ luta, vrid, axlar }`: luta och vrid i radianer kring höften, axlar 0..1. Spåret är neutralt
  före och efter slaget. Med `kropp` i receptet ger `Tecken.poseVid` även `S`, axelpunkten
  (`FIG.axel`) flyttad efter kroppen: högre vid axelryck och åt motsatta håll i djupled vid
  vridning, så att armen kan följa med. Recept utan `kropp` ger samma poser som förut.
  Ritningen i render3d kommer i en senare punkt. Okända lägen ger fel i valideringen. Lägena är
  egna utkast och inte granskade.
- **`blick`** (receptfält, byggt likt `bryn`) ger ögonen ett eget spår: `"blick": ["hoger"]` eller
  `"blick": { "forlopp": ["upp", "hand-hoger"] }`. Fasta lägen: `betraktare`, `upp`, `ner`,
  `vanster`, `hoger`, `fram-vanster` och `fram-hoger`. Handlägen (C3): `hand-hoger` och
  `hand-vanster` följer den egna handen och `hander` tittar mot mitten av båda händerna.
  `Tecken.blickVid(tl.blick, t, pose)` ger `{ x, y }` i −1..1, där x > 0 är åt +x i världen
  (betraktarens höger) och y > 0 uppåt. För handlägena är `pose = { H, V }` från
  `Tecken.poseVid` vid samma t (valfritt `huvud` från `huvudVid`): handens position minus
  ögonens mitt i huvudets koordinater (huvudets nick, vridning och lutning räknas bort), x = dx / 0,25
  och y = dy / 0,2, begränsat till −1..1.
  Utan pose används reservvärden (som `fram-hoger` och `fram-vanster`), så att äldre anrop
  fungerar som förut. render3d skickar med posen och speglar blicken vid vänsterhänt visning.
  Okända lägen ger fel i valideringen. Lägena är egna utkast och inte granskade.
- **`ansikte`** (receptfält, C7) ger ett frågeansikte: `"ansikte": "fraga-jn"` eller
  `"ansikte": { "forlopp": ["fraga-jn", "fraga-ord"] }`. Förval i `Tecken.ANSIKTE`:
  `fraga-jn` (ja/nej-fråga: bryn `lyft`, huvud `fram-nick`) och `fraga-ord` (frågeordsfråga:
  bryn `sank+ihop`, huvud `fram`). Fältet blir bryn- och huvudspår om receptet saknar egna
  `bryn` respektive `huvud`. Egna spår går alltid före. Okända namn ger fel i valideringen och
  i `kompilera`. Ansiktena är **ogranskade utkast – kontroll mot källa och tecknare (F1)
  återstår**, och QA-arket visar det märket.

Exempel (påhittade rörelser, inget riktigt tecken):

```json
{ "typ": "sicksack", "hall": "ned", "tvär": "höger", "antal": 4, "langd": 0.12, "bredd": 0.04 }
{ "typ": "spiral", "u": "höger", "w": "upp", "varv": 2, "radie": 0.05, "slutradie": 0.01 }
{ "typ": "båge", "hall": "höger", "bukt": "upp", "langd": 0.12, "hojd": 0.05 }
{ "typ": "upprepa", "n": 3, "krymp": 0.4, "steg": [{ "typ": "för", "hall": "höger", "langd": 0.08 }] }
```

Inga tecken i `data/` använder de nya stegen än. Tecken som gör det är ogranskade utkast
tills döva granskare har godkänt dem.

## Tempo och krympande upprepning (B15)

- **`tempo`** (receptfält, valfritt): `"lugn"`, `"snabb"` eller `"betonad"`. Det verkar i
  `kompilera` på båda händernas nycklar.
  - `lugn` sträcker ut slagets tider ×1,3.
  - `snabb` kortar slagets tider ×0,75.
  - `betonad` behåller tiderna men lägger en kort paus (0,08 s) först i slaget, ger ett hårdare
    stopp (easing `in`, full fart in i sista nyckeln) och en längre hållning efter slaget (×1,5).
  Andra värden ger fel i valideringen och i `kompilera`. Utan `tempo` är tidslinjen exakt som förut.
- **Krympande upprepning** anges med `krymp` på steget `upprepa` (se B8 ovan): varje nytt varv
  får (1 − krymp) gånger förra varvets utslag, så sista varvet är minst.

```json
{ "tempo": "lugn", "steg": [{ "typ": "upprepa", "n": 3, "krymp": 0.3, "steg": [{ "typ": "för", "hall": "ned" }] }] }
```

## Lägen på kroppen och den andra armen (B9)

Lägena används i `start.lage`, `start.kontakt`, `mot`/`kontakt` i kontaktsteg och `till` i `båge`.

- **Fasta kroppslägen**: `axel` (axelns framsida) och `höft` (höftens framsida). Båda ligger på
  samma sida som handen och speglas för vänsterhanden, som `kind` och `bröstsida`. De följer
  figurens mått (`sattFigur`: axelbredd, bålbredd och magdjup).
- **Lägen på den andra (passiva) armen**: `överarm`, `armbåge`, `underarm`, `handled` och
  `handrygg`. De är inga fasta punkter utan räknas ur den andra armens pose
  (`Tecken.armLage(namn, pose, sida)`, listan i `Tecken.ARMLAGEN`):
  - `överarm`: mitt mellan axel och armbåge, 4 cm ut från armens axel åt det håll som ligger närmast framåt.
  - `underarm`: mitt mellan armbåge och handled, 3,2 cm ut på samma sätt.
  - `armbåge`: armbågsspetsen, 3 cm utanför leden på böjens utsida.
  - `handled`: handleden (`handled` i `handGeom`).
  - `handrygg`: handryggen (`rygg` i `handGeom`).

  Högerhanden siktar på vänsterarmen. Har receptet en vänsterhand (`V` eller `hander: "båda"`)
  används dess pose, och med egna steg (`stegV`) vid nyckelns tid, så att läget följer armen när den
  rör sig. Utan vänsterhand ligger vänsterarmen i vila. Vänsterhandens egna lägen räknas mot
  högerarmen i vila.

```json
{ "form": "flat", "rikt": "upp", "vrid": "in", "V": { "form": "flat", "rikt": "höger", "vrid": "ned" },
  "start": { "lage": "neutral" }, "steg": [{ "typ": "kontakt", "mot": "underarm", "del": "flata" }] }
```

## Synonymer (A11)

Fältet `synonymer` är valfritt. Det är en lista med svenska ord som också räknas som rätt
svar för tecknet, förutom glosan i `ord`: `"ord": "bil", "synonymer": ["personbil", "automobil"]`.

- Det måste vara en lista med icke-tomma strängar.
- Ingen synonym får vara samma ord som glosan, och ingen får förekomma två gånger. Jämförelsen
  struntar i skiftläge och blanksteg i kanterna (`Bil` och `bil` är samma ord).
- `motor/validera.js` ger fel med sökväg, till exempel `x: synonymer[1]: dubblett 'Bil'`.
- Svarsalternativen blir inte tvetydiga: i `valjAlternativ` och `rangordnaFelsvar` (`app/spel.js`)
  och i `fyraAlternativ` (`app/pluggriktning.js`) väljs aldrig ett felsvar vars ord eller
  synonym är lika med det rätta svarets ord eller synonymer (skiftläge oväsentligt).

## Munformer som inte kommer från svenskan (C6)

Fältet `mun` tar sex nya namn ur `MUNFORM` i `motor/engine.js`, för munformer som används i
teckenspråket men inte kommer från svenska ord. De används som de andra munformerna, till
exempel `"mun": { "segment": ["insugna"] }` eller ett segment som `{ "form": "luftpust", "styrka": 0.7 }`.

| namn | munform |
|---|---|
| `spända` | spända läppar, dragna utåt |
| `spetsade` | spetsade läppar, framskjutna i en liten spets |
| `sammanpressade` | sammanpressade läppar, smala och med mungiporna något nedåt |
| `tungspets` | tungspetsen mellan tänderna |
| `luftpust` | luftpust genom en smal öppning, kinderna lätt fyllda |
| `insugna` | insugna kinder (`ki` under 0) |

Den äldre formen `kinder` är uppblåsta kinder. `motor/qa.html` visar alla munformer i närbild
när `qaMun` anropas utan namn. Insugna kinder ritas ännu inte i närbilden (`render3d.js` ritar
bara kinder när `ki` är över 0); läpparna gör det.

## Munbild som utkast (A11)

- **`munKalla`** (receptfält, valfritt) är `"auto"` när `mun` är ett utkast som `verktyg/munbild-fyll.mjs`
  har gjort ur receptets glosa med `Munbild.franOrd` (`motor/munbild.js`). Granskarna ser på fältet att
  munbilden inte är kontrollerad av döva granskare. När någon sätter en egen `mun` tas `munKalla` bort.
  Recept med handgjord `mun` har inget `munKalla`.
- Skriptet ger bara `mun` åt recept som saknar den, och rör aldrig en befintlig `mun`. Det går att köra
  igen utan att något ändras, och det delar om `data/kategorier/` med `verktyg/dela-tecken.mjs`.
  Körs med `node verktyg/munbild-fyll.mjs`.
- `munKalla` är ett tillåtet receptfält i `motor/validera.js` och läses inte av motorn.

## Tecken i följd (B13)

`Tecken.kedja(recept[], val)` kompilerar flera recept till en tidslinje. Händerna går direkt
från slutposen i ett tecken till startposen i nästa, utan vila emellan. Vila finns bara i
början och slutet. Receptet får inga nya fält. Valet tas emot i anropet:

- `val.overgang`: övergångens längd i sekunder. Standard är 0,2 och värdet begränsas till 0,15–0,25.

Tidslinjen har samma fält som från `kompilera` (`H`, `V`, `mun`, `bryn`, `huvud`, `blick`,
`total`) plus `overgang` och `delar`: en lista med `ord`, `start`, `slagStart` och `slagSlut`
för varje tecken. Ett enda recept ger samma tidslinje som `kompilera(r)`.

## Arv mellan recept (B16)

Ett recept kan ta ett annat som grund med det valfria fältet `arver` (id för grundreceptet)
och bara ange det som skiljer, till exempel handform, läge eller rörelse:

```json
"ja2": { "arver": "ja", "ord": "ja2", "form": "flat", "start": { "lage": "panna" } }
```

- Det färdiga receptet är grunden med ärvarens fält pålagda. Objekt (`start`, `V`, `mun` ...)
  slås ihop fält för fält, listor (`steg`, `stegV` ...) och andra värden ersätts helt, och
  `null` tar bort ett fält ur grunden.
- Arv i flera led går bra (c ärver b som ärver a).
- Arvet löses upp när recepten laddas (`TeckenArv.losUppArv` i `motor/signs.js`). Resten av
  motorn ser bara färdiga recept utan `arver`.
- Valideringen (`valideraAlla` och `delaUpp`) löser upp arvet och validerar det färdiga
  receptet. Okänt grundrecept (`x: arver: okänt grundrecept 'y'`) och cirkulärt arv
  (`p: arver: cirkulärt arv p -> q -> p`) ger fel, och receptet tas bort. Ett recept som ärver
  ett trasigt recept tas också bort.
- Tänk på att `ord`, `lex` och `variant` också ärvs om ärvaren inte anger egna.

## Attityd från lexikonet

### Teamets val 2026-12-20 (teamets val, kan ändras av produktägaren)

Valet gjordes i sprint 33 (B24) av teamet enligt produktägarens standardbeslut.

- **Tabellen nedan per handformsgrupp gäller** för hur lexikonets attityd skrivs som `rikt` och
  `vrid` i nya och rättade recept.
- **Kaffe (02042) får lexikonets attityd:** båda händerna framåtriktade (`rikt: "fram"`), aktiv
  hand vänstervänd (`vrid: "vänster"`) och passiv hand högervänd (`V.vrid: "vänster"`, eftersom
  motorn speglar V). Passiva handens `flytt` är ändrad från `[-0.105, 0.02, -0.045]` till
  `[-0.013, 0.02, -0.045]` så att händerna hamnar mitt framför bröstet (mitten mellan händerna
  ligger inom 2 cm från mittlinjen, se `test/recept.test.js`). Kontrollen (`motor/kontroll.js`)
  ger inga fel för standardtecknaren.
- **Kaffes cirkelriktning (för B26):** lexikonets transkription har U+10C989 och attitydtexten
  säger *inåtgående cirklar*. Receptet har `{ typ: "cirkel", u: "fram", w: "vänster" }`: cirkeln
  ligger i det vågräta planet, börjar framåt och går mot vänster, alltså inåt mot mittlinjen för
  den aktiva högerhanden, moturs sett ovanifrån. Två varv, radie 0,022 m, oförändrat. B26 ger
  U+10C989 den här riktningen.
- **Underlag:** lexikonets film för 02042 (teckensprakslexikon.su.se, Stockholms universitet,
  CC BY-NC-SA 4.0) hämtades tillfälligt till scratchpad som referens och jämfördes med
  attitydtexten: *Knutna handen, framåtriktad och vänstervänd, förs i inåtgående cirklar med
  bibehållen kontakt ovanpå knutna handen, framåtriktad och högervänd*. Filmen visar knutna,
  staplade händer mitt framför bröstet. Filmen är inte incheckad.
- Receptet är fortfarande ett ogranskat utkast tills döva granskare godkänt det.

Tabellen visar hur lexikonets attityd
(teckensprakslexikon.su.se, Stockholms universitet, CC BY-NC-SA 4.0) kan översättas till
receptets `rikt` och `vrid`. Lexikonet beskriver en högerhänt tecknare: *-riktad* är åt vilket
håll handens längdaxel pekar och *-vänd* är åt vilket håll handflatan är vänd. I motorn är
`rikt` handens längdaxel och `vrid` handflatans normal. Den passiva handen (`V`) speglas av
motorn (`vänster` blir tecknarens höger), så lexikonets *högervänd* för den passiva handen skrivs
`vrid: "vänster"` i `V`.

| handformsgrupp | lexikonets attitydriktning | lexikonets attitydvändning | motorns `rikt` | motorns `vrid` |
|---|---|---|---|---|
| flat | fingrarnas riktning | handflatans håll | fingrarnas håll, t.ex. `fram` | handflatans håll, t.ex. `ned` |
| knuten | mellanhandens riktning, dit fingrarna skulle peka om de sträcktes | handflatans håll | mellanhandens håll | handflatans håll |
| pek (pek, krokfinger) | pekfingrets riktning (som för flat) | handflatans håll | pekfingrets håll | handflatans håll |
| T | mellanhandens riktning, inte tummens (öppen fråga till granskarna) | handflatans håll | mellanhandens håll | handflatans håll |
| exempel: kaffe före B24 (sprint 32) | – | – | aktiv `["vänster","vänster","vänster","fram","upp"]`, passiv samma (speglad) | aktiv `in`, passiv `in` |
| exempel: kaffe enligt lexikonet | framåtriktad (båda) | aktiv vänstervänd, passiv högervänd | `fram` för båda | aktiv `vänster`, passiv `V.vrid: "vänster"` (speglas till höger) |

Skillnaden för kaffe är 90° kring den lodräta axeln för båda händerna: före B24 pekade knogarna mot
mitten och handflatorna mot kroppen, i lexikonet pekar händerna framåt och handflatorna mot
mitten. Kontakten `lillsida` mot `peksida` gäller i båda varianterna (den övre handens
lillfingersida ovanpå den undre handens pekfingersida), så den behövde inte rättas.

Bilder: båda varianterna är renderade med B37:s filläge (`window.qaFil`, Node-Playwright
eftersom Pythons playwright saknades). Recept och bilder ligger i scratchpad, inte i repot:
`b24/kaffe-nu.json` och `b24/kaffe-nu.png` (dagens recept, oförändrat) samt
`b24/kaffe-lex.json` och `b24/kaffe-lex.png` (lexikonets attityd). Bilderna visar framifrån och
från sidan att lexikonvarianten har knutna händer som pekar framåt, staplade med kontakt, medan
dagens recept har händerna korsade framför bröstet med knogarna inåt. Båda renderas utan fel.
I lexikonvarianten hamnar händerna något åt tecknarens vänster, eftersom den passiva handens
`flytt` är oförändrad; det tas med i valet i nästa sprint. `data/tecken.json` är oförändrad.
Lexikonfilmen hämtades inte i den här sprinten; underlaget är lexikonets attitydtext för
kaffe (02042). Inget från lexikonet är incheckat.
