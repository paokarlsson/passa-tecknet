# Meningsformat (D1)

En mening i `data/meningar.json` är en lista av tecken plus spår för ansikte, huvud och blick
över hela meningen. Filen är ett objekt `{ "meningar": [ ... ] }`. `motor/mening.js`
kontrollerar fälten och ger svenska fel med sökväg, till exempel
`vad-namn-du: huvud[0]: spannet 1–5 ligger utanför meningen (index 0–2, fran ≤ till)`.

| fält | krävs | innehåll |
|---|---|---|
| `id` | ja | unikt namn på meningen |
| `svenska` | ja | meningen på svenska |
| `tecken` | ja | lista med tecken-id i ordning; varje id måste finnas i `data/tecken.json` |
| `ansikte` | nej | lista med spann; lägen ur `BRYNLAGE` (`neutral`, `lyft`, `sank`, `ihop`, `lyft+ihop`, `sank+ihop`) |
| `huvud` | nej | lista med spann; lägen ur `HUVUDLAGE` (`neutral`, `nick`, `skaka`, `luta-vanster`, `luta-hoger`, `fram`, `fram-nick`, `bak`) |
| `blick` | nej | lista med spann; lägen ur `BLICKLAGE` (`betraktare`, `upp`, `ner`, `vanster`, `hoger`, `fram-vanster`, `fram-hoger`, `hand-hoger`, `hand-vanster`, `hander`) |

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
vila emellan. Ett spann gäller från tecknet `fran`:s slagstart till tecknet `till`:s slagslut och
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
