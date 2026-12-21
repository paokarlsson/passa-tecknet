# Motorfacit: skyddsnätet för motorn och tecknen

Motorn i `motor/` och recepten i `data/` är det som är svårt att bygga om. Facit låser vad de
gör, så att koden kan skrivas om utan att ett tecken ändras av misstag.

```sh
npm run test:motor        # jämför motorn med facit, tar några sekunder
npm run facit -- --kolla  # samma jämförelse, utan testramverket
npm run facit             # skriver om facit och säger vilka poster som ändrades
```

## Vad som är låst

Facit ligger i `test/fixtur/facit/`, en post per rad så att en diff går att läsa.

| Fil | Innehåll |
|---|---|
| `tecken.json` | Varje tecken i `data/tecken.json` uppspelat med standardfiguren och med en av de förvalda tecknarna. |
| `prov.json` | Provrecepten i `test/fixtur/provrecept.json`: varje stegtyp och receptfält som motorn läser, även de som inget tecken använder än. Här finns också kedjor, bokstavering och spegling. |
| `meningar.json` | Varje mening i `data/meningar.json` uppspelad. |
| `motor.json` | Tabellerna (handformer, munformer, lägen), handens geometri för varje handform, tecknarnas mått, slumpade tecknare, talen och munbilderna. |
| `kontroll.json` | Kontrollens mått och fel för varje tecken och provrecept. |
| `validering.json` | Varje provrecept förstört på alla sätt och vilka fel och varningar det ger, plus några gränsfall. |
| `scen.json` | Ritaren: figurerna del för del och var delarna står i uppspelade bildrutor. |
| `data.json` | Glosa, lexikon-id, synonymer, kategori och nivå per tecken, meningarnas svenska och ordningen i varje kategori. |

En uppspelning sparar det som ritaren behöver i varje bildruta: axlar, armbåge, handled,
fingertoppar, handform, mun, bryn, huvud, blick, blinkning och kropp. Det är alltså rörelsen
som är låst, inte nycklarna i tidslinjen eller hur koden är uppdelad.

## Tolerans

Mått sparas som heltal i enheten 0,1 mm (0,0001 rad för vinklar) och jämförelsen tål en enhet.
Omflyttad kod som ger flyttalsbrus slår inte ut, men en ändrad rörelse gör det. Allt annat
(namn, antal, färger, tabellvärden, felmeddelanden) måste stämma exakt.

## Vid en omskrivning

- Ändra koden och kör `npm run test:motor`. Felrapporten säger vilka tecken som rör sig
  annorlunda, i vilken kanal, vid vilken tid och hur mycket.
- Byter motorn gränssnitt ändras bara adaptern i `verktyg/facit.mjs` (`laddaMotor`, `bildruta`
  och `spela`). Fixturerna ska då vara oförändrade. Så gjordes när motorn blev ES-moduler
  med uttrycklig figur (`docs/motor.md`): adaptern skrevs om och ingen fixtur ändrades.
- Är en ändrad rörelse avsedd: kör `npm run facit` och granska diffen innan den checkas in.

## Känt och låst som det är

- `validering.json` har en lista `luckor`: recept som valideringen godkänner men som motorn
  inte kan kompilera, till exempel en vänsterhand `V` utan `form`, `rikt` eller `vrid`. De är
  låsta för att synas, inte för att de är rätt.
- Den äldre fixturen `test/fixtur/tecken-snapshot.json` (`npm run snapshot`) låser nycklarna i
  tidslinjen och är därför bunden till hur motorn är skriven inuti. Den är dessutom tagen med
  måtten utan tecknare (`GRUNDFIGUR`), vilket spelet aldrig använder. Den överlevde
  omskrivningen till moduler: nycklarna är desamma, och tidslinjens nya fält `figur` räknas
  inte in. Byter tidslinjen form kan den tas bort. Facit täcker samma sak utifrån.
