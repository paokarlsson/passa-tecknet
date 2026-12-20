# Regler för varianter (A8)

**Status: ogranskat AI-utkast.** Döva granskare (F1) har inte tyckt till än.

Många tecken i svenskt teckenspråk har flera varianter. Spelet visar bara en
variant per tecken, så att den som lär sig inte blandar ihop dem. Vilken variant
vi väljer ska gå att förklara, och förklaringen skrivs med egna ord. Vi
kopierar aldrig text, bilder eller beskrivningar ur lexikon, kurser eller filmer.

## Reglerna i prioritetsordning

Reglerna finns också som data i `data/omfang.json` under `variantregler`.

1. **granskarval** – Döva granskare har sista ordet. Deras val gäller före alla
   andra regler, även om en annan variant är vanligare.
2. **vanligast** – Välj den variant som är vanligast i korpusen, när verifierad
   korpusdata finns (A2, `data/frekvens.json`).
3. **regionsneutral** – Välj hellre en variant som förstås i hela landet än en
   som hör till en viss region eller skola.
4. **tydlig-3d** – Välj den variant som syns tydligt i 3D på en liten
   mobilskärm, utan rörelser som döljs av kroppen eller kameravinkeln.
5. **inte-takk** – Spelet lär ut svenskt teckenspråk (STS), inte TAKK. En
   variant som bara används inom TAKK väljs aldrig.

## Dataformat

Ett recept i `data/tecken.json` får ha ett valfritt fält `variant`:

```json
"variant": { "regel": "regionsneutral", "varfor": "Egen motivering.", "granskad": false }
```

- `regel` är ett id ur `variantregler` (den regel som avgjorde valet).
- `varfor` är en kort motivering med egna ord.
- `granskad` är `false` tills en döv granskare har godkänt valet.

Fältet är valfritt tills batcherna E3 och senare fyller i det. Befintliga recept
har inget variantfält, eftersom vi inte hittar på påståenden om varianter.
`motor/validera.js` ger fel om fältet har fel form eller pekar på en regel som
inte finns, och testerna i `test/validera.test.js` och `test/omfang.test.js`
kontrollerar detta.
