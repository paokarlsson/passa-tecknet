# Meningsformat (D1)

En mening i `data/meningar.json` är en lista av tecken plus spår för ansikte, huvud och blick
över hela meningen. Filen är ett objekt `{ "meningar": [ ... ] }`. `motor/mening.js`
kontrollerar fälten och ger svenska fel med sökväg, till exempel
`vad-namn-du: huvud[0]: spannet 1–5 ligger utanför meningen (index 0–2, fran ≤ till)`.

`data/berattelser.json` har samma format för tecknarnas presentationer (Möt tecknarna, K8), som
`{ "personer": { "Alma": [ ... ] } }` med en lista av meningar per person och utan `niva`.

| fält | krävs | innehåll |
|---|---|---|
| `id` | ja | unikt namn på meningen |
| `svenska` | ja | meningen på svenska |
| `niva` | nej | heltal 1–10 (A9): den högsta nivån bland meningens tecken; ett tecken har kategorins nivå enligt `nivaer` i `data/omfang.json`. `test/a9-niva.test.js` kontrollerar den |
| `tecken` | ja | lista med tecken-id i ordning; varje id måste finnas i `data/tecken.json`. Ett namn kan bokstaveras med `{ "bokstavera": "ALMA" }`, se Bokstaverade namn (K8) |
| `ansikte` | nej | lista med spann; lägen ur `BRYNLAGE` (`neutral`, `lyft`, `sank`, `ihop`, `lyft+ihop`, `sank+ihop`) |
| `huvud` | nej | lista med spann; lägen ur `HUVUDLAGE` (`neutral`, `nick`, `skaka`, `luta-vanster`, `luta-hoger`, `fram`, `fram-nick`, `bak`) |
| `blick` | nej | lista med spann; lägen ur `BLICKLAGE` (`betraktare`, `upp`, `ner`, `vanster`, `hoger`, `fram-vanster`, `fram-hoger`, `hand-hoger`, `hand-vanster`, `hander`) |
| `paus` | nej | lista med pauser `{ "fore": i, "tid": s }` mellan tecken, se Rytm och pauser (D6) |
| `slut` | nej | sekunder extra håll på sista tecknet, se Rytm och pauser (D6) |
| `rollbyte` | nej | lista med `{ "plats": p, "fran": i, "till": j }`, se Rollbyte (D7) |

## Spann

Ett spann är `{ "lage": namn, "fran": i, "till": j }`. `fran` och `till` är index i `tecken`
(från 0) och båda ingår, så `fran` ≤ `till` < antal tecken. Spann i samma spår får inte överlappa.

```json
{
  "id": "jag-dricka-inte-kaffe",
  "svenska": "Jag dricker inte kaffe.",
  "tecken": ["jag", "kaffe", "dricka", "inte"],
  "huvud": [{ "lage": "skaka", "fran": 1, "till": 3 }]
}
```

## Tidslinje

`Mening.tidslinje(mening)` kedjar tecknen med `Tecken.kedja` (B13), så att de glider ihop utan
vila emellan (utom pauserna i D6). Ett spann gäller från tecknet `fran`:s slagstart till tecknet `till`:s slagslut och
tonas in och ut på 0,12 s. Inom spannet ersätter meningens läge tecknens egna lägen; utanför
behålls tecknens egna spår. Huvudets rörelselägen (`nick`, `skaka`) byggs med `Tecken.frasHuvud`
(C8) och ligger i `huvud.svang`. Tidslinjen får också `mening` (id) och `spann` med tiderna i sekunder.

Ansiktsspåret skrivs till tidslinjens `bryn`, huvudspåret till `huvud` och blickspåret till `blick`.

## Platser och referenter (D2)

En pekning kan ställa en person eller sak, en *referent*, på en plats i rummet. Senare pekningar
i samma mening anger referenten i stället för platsen och hamnar då på samma ställe.
Ett element i `tecken` är antingen ett tecken-id (text) eller ett objekt:

| form | betydelse |
|---|---|
| `"du"` | vanligt tecken |
| `{ "id": "du", "stall": "kalle", "plats": "vanster" }` | tecknet ställer referenten `kalle` på platsen `vanster` |
| `{ "id": "du", "referent": "kalle" }` | tecknet pekar på referenten `kalle`, alltså på hans plats |

Platser anges ur tecknarens synvinkel, som håll i recepten (`Mening.PLATSER`):

| plats | riktning [x, y, z] |
|---|---|
| `vanster` | [1, 0, 0] |
| `hoger` | [−1, 0, 0] |
| `fram` | [0, 0, 1] |
| `fram-vanster` | [0,71, 0, 0,71] |
| `fram-hoger` | [−0,71, 0, 0,71] |

Regler som valideringen kontrollerar:

- `stall` och `plats` anges tillsammans; `plats` måste finnas i tabellen ovan.
- `referent` måste ha ställts med `stall` i ett tidigare tecken i samma mening, annars blir
  det fel, till exempel `x: tecken[2].referent: okänd referent "lisa" (har inte ställts på någon plats tidigare i meningen)`.
- Ett tecken har antingen `stall` + `plats` eller `referent`, inte båda. Andra fält är okända.
- En referent kan ställas om; senare pekningar får då den nya platsen.

```json
{
  "id": "kaffet-dar",
  "svenska": "Kaffet där, det dricker jag inte.",
  "tecken": [{ "id": "du", "stall": "kaffet", "plats": "fram-hoger" }, "kaffe", "jag", "dricka",
             { "id": "du", "referent": "kaffet" }, "inte"]
}
```

`tidslinje` lägger listan `platser` på tidslinjen, en post per tecken som ställer eller pekar:
`{ index, id, referent, plats, riktning }`. Samma uppgifter (`referent`, `plats`, `riktning`)
läggs också på tecknets del i `delar[index].plats`. En senare pekning får alltså samma plats och
riktning som tecknet som ställde referenten.

## Riktade verb (D3)

Ett verb kan röra sig mellan två platser i rummet. Elementet i `tecken` anger då `fran` och `till`:

| form | betydelse |
|---|---|
| `{ "id": "komma", "fran": "fram-vanster", "till": "fram" }` | verbets rörelse börjar vid `fram-vanster` och slutar vid `fram` |

- `fran` och `till` krävs båda och måste vara platser ur tabellen i D2 (`Mening.PLATSER`).
  En okänd plats ger fel, till exempel `x: tecken[1].till: okänd plats "uppe", tillåtna är vanster, hoger, fram, fram-vanster, fram-hoger`.
- Ett riktat verb kan inte samtidigt ha `stall`, `plats` eller `referent`.
- `GE` finns ännu inte i `data/tecken.json`; exemplet i `data/meningar.json` använder `komma`.

I tidslinjen står högerhanden i platsens punkt (`Tecken.platsPunkt`) för `fran` vid tecknets
slagstart och i punkten för `till` vid slagslut. Däremellan följer handen den raka linjen mellan
punkterna, med tecknets egen rörelse som avvikelse från linjen. Hållet efter slaget stannar vid `till`.
Tidslinjen får listan `riktade` med `{ index, id, fran, till, franPunkt, tillPunkt }`, och samma
uppgifter ligger i `delar[index].riktning`.

```json
{
  "id": "mamma-komma-hit",
  "svenska": "Mamma kommer hit.",
  "tecken": ["mamma", { "id": "komma", "fran": "fram-vanster", "till": "fram" }]
}
```

## Bokstaverade namn (K8)

Ett namn som saknar tecken, till exempel personernas namn i `motor/personer.js` (Alma, Samir,
Ingrid, Kofi, Tage och Nora), bokstaveras. Elementet i `tecken` är då `{ "bokstavera": "ALMA" }`:

| form | betydelse |
|---|---|
| `{ "bokstavera": "ALMA" }` | ordet bokstaveras med handalfabetet, en bokstav i taget |

- `bokstavera` måste vara en icke-tom text, och varje bokstav måste finnas i `data/handalfabet.json`
  (versaler, gemener och ÅÄÖ; blanksteg hoppas över). Annars blir det fel, till exempel
  `x: tecken[1].bokstavera: handform saknas för 1 i handalfabetet`.
- Elementet har inga andra fält: inte `id`, `stall`, `plats`, `referent`, `fran` eller `till`.
- Delen är inget tecken och har ingen nivå. A9-kontrollen (`test/a9-niva.test.js`) hoppar över den,
  så meningens nivå är den högsta bland de övriga tecknen.
- Delen räknas som ett element: index i spann, `paus` och `rollbyte` räknar hela ordet som ett tecken.

I tidslinjen byggs ordet med `Bokstavera.bokstavsRecept` (`motor/bokstavera.js`, B11): ett recept per
bokstav i jämn takt, kedjat med resten av meningen. Elementets del `delar[i]` täcker hela ordet
(från första bokstavens slagstart till sista bokstavens slagslut) och har `bokstaver` (versalerna i
ordning) och `bokstavDelar` (en del per bokstav). Tidslinjen får listan `bokstaverade` med
`{ index, ord, bokstaver }`. I Node läses alfabetet från `data/handalfabet.json`; i webbläsaren
skickas det in som `val.alfabet` eller ligger i `window.Handalfabet`, och `motor/bokstavera.js`
måste vara laddad.

```json
{
  "id": "jag-namn-alma",
  "svenska": "Jag heter Alma.",
  "niva": 1,
  "tecken": ["jag", "namn", { "bokstavera": "ALMA" }]
}
```

## Rytm och pauser (D6)

Utan rytm glider tecknen ihop i jämn takt. Två fält ger meningen en mer naturlig rytm:

| fält | innehåll | tillåtet |
|---|---|---|
| `paus` | lista med `{ "fore": i, "tid": s }`: en paus på `tid` sekunder före tecknet med index `fore`, till exempel vid en frasgräns | `fore` heltal 1 till antal tecken − 1, högst en paus per index; `tid` tal större än 0 och högst 1 (`Mening.MAXPAUS`) |
| `slut` | sekunder som sista tecknet hålls extra länge innan händerna går till vila | tal 0–1 (`Mening.MAXSLUT`) |

Standardvärden när fälten saknas (`Mening.rytm(mening)` ger de värden som gäller):

- `paus`: en paus på 0,15 s (`Mening.PAUS`) före sista tecknet, alltså före sista frasen, när
  meningen har minst tre tecken. Med två tecken blir det ingen standardpaus. `"paus": []` stänger av den.
- `slut`: 0,25 s (`Mening.SLUT`). `"slut": 0` stänger av det.

Ogiltiga värden ger fel, till exempel `x: paus[0].tid: måste vara ett tal större än 0 och högst 1 sekunder, fick -0.2`.

I tidslinjen läggs en paus i slutet av föregående tecknets håll, innan övergången till nästa tecken
börjar: händerna står still i hållet under pausen, och allt efter skjuts fram. Det förlängda slutet
läggs direkt efter sista tecknets slag, så att hållet varar längre. Ansikts-, mun-, huvud- och
blickspåren skjuts fram på samma sätt. `delar` och `total` får de nya tiderna, och tidslinjen får
`rytm = { paus, slut }` med de värden som användes.

```json
{
  "id": "jag-dricka-inte-kaffe",
  "svenska": "Jag dricker inte kaffe.",
  "tecken": ["jag", "kaffe", "dricka", "inte"],
  "paus": [{ "fore": 3, "tid": 0.2 }],
  "slut": 0.35
}
```

## Rollbyte (D7)

Vid rollbyte citerar tecknaren någon som står på en plats i rummet. Spåret `rollbyte` är en lista
med spann `{ "plats": p, "fran": i, "till": j }`, där `plats` är en plats ur tabellen i D2
(`Mening.PLATSER`) och `fran`/`till` är tecken-index som i andra spann.

- En okänd plats ger fel, till exempel `x: rollbyte[0].plats: okänd plats "uppe", tillåtna är vanster, hoger, fram, fram-vanster, fram-hoger`.
- Spannet måste ligga inom meningen, och rollbyten får inte överlappa varandra.
- Rollbytet styr blicken, så ett `blick`-spann får inte överlappa ett rollbyte.
- Andra fält i spannet är okända.

I tidslinjen vrids överkroppen (spåret `kropp`, läses med `Tecken.kroppVid`) och blicken (`blick`,
läses med `Tecken.blickVid`) mot platsens sida från tecknet `fran`:s slagstart till tecknet `till`:s
slagslut, med samma intoning på 0,12 s som andra spann. Efteråt går de tillbaka till läget före.
Vridningen är platsens x gånger vridningen i `KROPPLAGE.vrid-vanster` (0,25 rad), och blicken
får `x` = 0,85 gånger platsens x; positivt är tecknarens vänster i båda (`Mening.rollLage(plats)`).
`fram` ger alltså ingen vridning. Handspåren får kroppsspåret, så axlarna följer med.
Tidslinjen får listan `rollbyte` med `{ plats, fran, till, a, b, kropp, blick }`.

```json
{
  "id": "mamma-jag-trott",
  "svenska": "Mamma säger: ”Jag är trött.”",
  "tecken": ["mamma", "jag", "trött"],
  "rollbyte": [{ "plats": "fram-vanster", "fran": 1, "till": 2 }]
}
```

## Samtal (I13)

`data/samtal.json` har listan `samtal`. Varje samtal har `id`, `titel`, `ingress`, `ikon` och:

| Fält | Betydelse |
|---|---|
| `personer` | två namn ur `motor/personer.js` |
| `repliker` | meningar i formatet ovan, i den ordning de sägs, med fältet `vem`: 0 eller 1, platsen i `personer` |
| `fragor` | `{ fraga, svar, replik }`: 2–4 svar med det rätta först (appen blandar dem) och platsen för repliken som ger svaret |

`Samtalslage.mening(replik)` tar bort `vem`, så att repliken går att validera och spela som en mening.
`Samtalslage.granska(samtal, namn)` prövar resten. Den som säger var hen bor ska bo på samma ort som i
`data/berattelser.json`.
