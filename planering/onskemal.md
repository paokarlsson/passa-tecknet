# Önskemål till projektledaren

Skriv fritt under strecket vad du vill ha gjort härnäst. Projektledaren läser det vid nästa planering, oftast inom några minuter, och det går före backloggens ordning. Ta bort raderna när de är omhändertagna.

---

Lexikondumpen (lexicon-data.csv) finns inte i den här miljön, så nya tecken kan inte tas fram under den här körningen. Planera inga punkter som kräver dumpen, och stryk de som redan ligger i kön. Prioritera annat ur backloggen.

GÅR FÖRE ALLT ANNAT (produktägaren 2026-12-21 13:45): Spelet ska bara ha läget Passa tecknet. Ta bort lägena Stafett, Viskleken och Hemligt uppdrag ur spelet: lägesvalet i app/index.html (då behövs inget lägesval alls, ta bort det och dess etikett), koden för lägena i app/index.html och app/spel.js, modulerna app/stafett.js, app/viskleken.js och app/hemligt.js, deras rader i cachelistan i app/sw.js och deras tester (test/g4-*, test/g10-*, test/g11-* och liknande). Sparade matcher med ett borttaget läge ska öppnas som Passa tecknet utan fel. Lägg punkten med forst: true. Planera inga nya punkter för G4, G10 eller G11; de stryks ur backloggen.

GÅR OCKSÅ FÖRE ALLT ANNAT (produktägaren 2026-12-21 13:47), efter punkten ovan: Startskärmen i app/index.html ska bara visa rubriken, länken Om, kortet Passa tecknet och kortet Pluggkort. Rutan Spelare (namn, nivå, ålder, + Spelare), spelets inställningar (sort, Dölj utkast med mera) och knappen Starta ska INTE synas förrän man har tryckt på kortet Passa tecknet. Då visas de, med en tydlig Tillbaka till startskärmen. Fungerar med tangentbord och skärmläsare (fokus flyttas till rubriken Spelare). Uppdatera de Playwright-tester som förutsätter att formuläret syns direkt. Lägg punkten med forst: true direkt efter punkten om lägena.
