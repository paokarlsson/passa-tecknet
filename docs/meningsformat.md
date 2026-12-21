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
