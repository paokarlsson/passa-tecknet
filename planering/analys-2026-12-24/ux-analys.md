# UX-analys av Passa tecknet

Analysen gäller appen som den såg ut i commit `6751e5c` (2026-12-22). Den är en expertgranskning, inte ett användartest. Läs [README.md](README.md) först för metod, skalor och gemensamma slutsatser.

## Sammanfattning

Kärnan i Passa tecknet är bra. En tur tar tre tryck, tecknaren och de fyra svaren ryms på en skärm, och det syns tydligt om svaret var rätt eller fel. Formen är glad och genomarbetad, och ambitionen i tillgänglighet är hög.

Problemen ligger runt kärnan. Spelet förklarar aldrig sina regler. Bomben, som är spelets motor, syns nästan inte och varken hörs eller känns med standardinställningarna. Under en match finns ingen knapp för att pausa eller avsluta. Pluggkorts startsida är tre skärmar lång och använder ord som inte förklaras. Några saker är trasiga eller tomma men går ändå att välja, till exempel sorten Hur många? och kryssrutan Dölj utkast.

Det mesta går att rätta med små insatser. Av 25 fynd bedömer jag 17 som en dags arbete eller mindre.

**Samlat betyg: 3 av 5.** Bra kärna, tydliga luckor i ramen runt den.

## Metod och avgränsningar

- Appen kördes i Chromium utan skärm, med mobilmått (mest 390 × 844, även 320 × 568, 360 × 640, 844 × 390, 768 × 1024 och 1280 × 800), i ljust och mörkt läge. Runt 850 skärmbilder togs, och koden lästes parallellt.
- Bedömningen följer Nielsens tio heuristiker (Nielsen 1994) och en kognitiv genomgång av de viktigaste uppgifterna: starta en match, spela en tur, avsluta, plugga en omgång. Tillgängligheten är prövad mot WCAG 2.2 nivå AA med axe-core 4.14 och egna mätningar.
- Inte gjort: test på riktiga telefoner, test med skärmläsare, test med människor. Inga provspel finns än (backloggens N2). Det som rör hur något känns är därför hypoteser.
- Jag bedömer inte om tecknen är rätt tecknade. Det kan bara döva granskare göra.

Varje fynd har tre mått:

| Mått | Skala |
|---|---|
| Allvar | 1 kosmetiskt, 2 litet, 3 stort, 4 kritiskt (rätta före provspel) |
| Säkerhet | hög (sett i körning och i kod), medel (bara det ena), låg (tolkning) |
| Insats | S högst en dag, M två till fem dagar, L en till två veckor |

## Betygskort

| Område | Betyg | Kort motivering |
|---|---|---|
| Första intryck och väg in | 3 | Tre tryck till första tecknet, men inga regler och inget som säger vad som ska hända |
| Turens flöde | 4 | Tre tryck, en skärm, stora knappar |
| Återkoppling på svar | 4 | Text, ikon och ram, inte bara färg |
| Systemets status (bomben, läget i matchen) | 2 | Bomben syns som en 3 px ring och inte alls vid överlämningen |
| Kontroll och frihet | 2 | Ingen paus, inget avslut, bakåt lämnar appen |
| Konsekvens och språk | 3 | Enhetlig ton, men flera ord betyder olika saker |
| Fel och tysta undantag | 3 | Matchen sparas alltid, men trasiga val går att välja |
| Pluggkorts kortvy | 4 | Avskalad, ryms utan rullning |
| Pluggkorts startsida och begrepp | 2 | 3 116 px hög, tre oförklarade begrepp |
| Tillgänglighet | 3 | Starkt i grunden, luckor i tid, fokus, liggande läge och större text |
| Visuell form | 4 | Tydlig egen stil som håller i ljust och mörkt läge |

## Styrkor att bevara

1. **Snabb väg in.** Startskärmen ryms på en skärm och har två val. Inget konto, inget samtycke, ingen inloggning (`app/index.html:143-157`).
2. **Turen.** Överlämning med en knapp, fyra svarsknappar på 167 × 64 px med 12 px mellanrum, sedan Nästa. Allt ryms i stående läge ända ner till 320 × 568.
3. **Överlämningsskärmen.** Gul helskärm med stor initial och texten "Ge mobilen till Bo". Tecknet startar först när rätt person har tryckt. Inget avslöjas i förväg.
4. **Återkopplingen.** "Fel, det var «oss»" med kryss och streckad röd ram på det valda svaret och bock och dubbel grön ram på det rätta. Textkontrasten ligger mellan 5,4:1 och 13:1.
5. **Inget går förlorat.** Matchen sparas efter varje steg och kan fortsättas efter omladdning, med bomben pausad tills spelaren trycker (`app/spel.js:326-417`). Pluggkort sparar varje svar direkt.
6. **Robust namnhantering.** Tomma namn, dubbletter, långa namn och specialtecken hanteras utan att layouten går sönder.
7. **Tillgänglighet i grunden.** Hela spelflödet går att köra med tangentbord. axe-core ger noll fel på 15 av 16 skärmlägen. Minskad rörelse stänger av effekter men behåller tecknen. Rubriker, landmärken och live-regioner finns.
8. **Fungerar utan nät.** Efter ett besök går både spel och pluggkort att köra offline.
9. **Ärlighet om utkast.** Märket Utkast finns på varje tecken, och lexikonlänken visas efter svaret.

![Spelvyn: tecknet visas, efter fel svar, slutskärm](bilder/02-spelvy.png)

## Fynd

### A. Första mötet och upplägget

**U1. Reglerna förklaras aldrig.** Allvar 4 · säkerhet hög · insats S

Upplägget säger bara: "Ett sällskapsspel med en mobil. En tecknare visar ett tecken, och ni gissar i tur och ordning vad det betyder." Bomben, de tre liven, poängen (2 eller 1), frikortet och att matchen är tio frågor per spelare nämns inte före första frågan (`app/index.html:162-169`). Bomben står bara som "Tidsgräns (bomben)" i en hopfälld ruta. Första gången bomben smäller förstår spelarna inte vad som hände eller varför just den personen förlorade ett liv.

*Förslag:* Lägg en hopfällbar ruta "Så spelar man" på upplägget, som i Passa flaggan, och en kort rundstart före första frågan. Se [inspiration.md](inspiration.md), lån D1 och D2.

**U2. "Spela själv" utlovas men går inte att nå, och spelare kan inte tas bort.** Allvar 2 · hög · S

Texten säger "eller spela själv", men formuläret har alltid två rader. En tom rad blir "Spelare 2" (`app/index.html:927, 950`). Logiken för en ensam spelare finns och fungerar, men nås inte. Det finns heller ingen knapp för att ta bort en rad.

*Förslag:* En ta bort-knapp per rad när det finns fler än en. Kluriga kartan har redan mönstret. Ta annars bort löftet ur texten.

**U3. Starta ligger under första skärmen och sorterna är gömda i en rullista.** Allvar 2 · hög · S–M

Upplägget är 1 267 px högt på en 844 px hög skärm, och Starta börjar vid 1 041 px. Med åtta spelare ligger knappen två skärmar ner. De elva sorterna ligger i en `<select>`, och man måste välja en sort för att kunna läsa vad den är. Ordet "sort" förklaras inte.

*Förslag:* Visa sorterna som färgade brickor i ett rutnät och lägg Starta direkt under, som i systerspelen. Se bilden nedan och inspiration D1.

![Upplägget i Passa tecknet, Passa flaggan och Kluriga kartan](bilder/01-upplagg-jamforelse.png)

**U4. Sorten Hur många? går att välja men blir tyst en vanlig runda.** Allvar 3 · hög · S

Sorten beskrivs som "Tecknaren tecknar ett tal. Välj rätt tal bland fyra." Det finns inga sifferrecept, så alla frågor blir vanliga ordfrågor, utan besked (`app/sorter.js:352-360`). Återfallet är avsiktligt enligt testet, men spelaren upplever det som ett fel.

*Förslag:* Dölj sorten tills B12 är klar, eller visa den som "kommer snart" och ovalbar.

**U5. Dölj utkast gör ingenting, men raden säger "utkast dolda".** Allvar 2 · hög · S

Alla 215 tecken är utkast. Kryssar man i rutan används ändå alla tecken, och sammanfattningsraden påstår att utkasten är dolda (`app/spel.js:689-695`, `app/index.html:827`).

*Förslag:* Dölj kryssrutan tills det finns granskade tecken.

**U6. Vald sort glöms, och en pausad match tappar sin sort.** Allvar 2 · hög · S

Tema, fart, tidsgräns och nivå per namn sparas, men inte sorten. En sparad match i Pussla meningen fortsätter som vanliga frågor (`app/index.html:1556`). I rundsorterna går turen dessutom till första spelaren efter Fortsätt match, så samma person får två frågor i rad (`app/spel.js:376-378`).

*Förslag:* Spara sorten i matchen och visa den på kortet Pausad match.

### B. Under matchen

**U7. Bomben syns nästan inte, och med standardval varken hörs eller känns den.** Allvar 4 · hög · M

Bombens enda signal är en 3 px ring som blinkar i 150 ms runt en pill på 51 × 35 px. Det är 0,16 % av skärmens yta. På överlämningsskärmen syns ingenting alls, fast bomben tickar och kan smälla där. Bomben har inget ljud. Vibrationen går bara när ljudet är på, och ljudet är av från början (`app/index.html:1073`). Ljudknappen finns bara i spelvyn.

Konceptet säger att pulsen "syns i skärmens kant och vibrerar". Ramen runt skärmen togs bort i sprint 75 (kommentaren i `app/design.css:205-208`). Backloggens M1, "Spelbart helt utan ljud. Allt som hörs syns också", står som Klar. Det stämmer formellt, eftersom inget hörs, men spelets viktigaste signal når inte fram.

Det här väger extra tungt i ett spel om teckenspråk. Spelet ska kunna spelas tyst och tillsammans med döva. Då måste bomben kännas genom bild och vibration.

*Förslag:* Ta tillbaka en tydlig puls i skärmens kant, visa bomben också på överlämningsskärmen, låt vibrationen ha en egen inställning som är på från början, och ge smällen en egen helskärm. Se inspiration D3 och D5.

![Smällen i Passa tecknet jämfört med Passa flaggans skärmar](bilder/03-bomb-jamforelse.png)

**U8. Det går inte att pausa eller avsluta en match.** Allvar 3 · hög · S–M

Spelvyn har ljudknapp, tre prickar, Se igen, Frikort och svaren. Överlämningsskärmen har en knapp. Det finns ingen paus och inget avslut (sökning på "paus" i `app/index.html` ger bara den sparade matchen). Backloggens R7 beskriver en pausknapp i toppremsan, men den finns inte i appen. Webbläsarens bakåtknapp lämnar appen helt, eftersom spelet inte lägger något i historiken. Startar man en ny match skrivs en sparad match över utan fråga (`app/index.html:920-923`).

*Förslag:* En pausknapp som alltid syns, med valen Fortsätt, Ljud och vibration samt Avsluta match. Låt bakåtknappen öppna samma ruta. Fråga innan en sparad match skrivs över.

**U9. Ordet nivå betyder två saker på samma skärm.** Allvar 2 · hög · S

Toppraden visar spelarens nivå, till exempel "Nivå 4". Raden efter svaret visar tecknets nivå, till exempel "Nivå 1 · Räddning" (`app/index.html:964, 1425`). Siffrorna säger emot varandra och förklaras inte.

*Förslag:* Visa spelarens val med ord (Lätt, Medel, Svår) och behåll siffran bara för tecknet, eller ta bort den.

**U10. Se igen kostar en poäng, men det står inte.** Allvar 2 · hög · S

Den synliga texten är "Se igen · halv fart". Att rätt svar då ger 1 poäng står bara i `aria-label` och `title` (`app/index.html:255`). Det ger också appens enda axe-fel: det tillgängliga namnet skiljer sig från den synliga texten (WCAG 2.5.3, nivå A).

*Förslag:* Skriv "Se igen (ger 1 p)" i knappen, eller ta bort kostnaden. Se spelrapportens fynd S8.

**U11. Rutan Tecknet ser fel ut kan låsa skärmen.** Allvar 3 · medel · S

Bomben tickar medan rutan är öppen. Smäller den då visas överlämningsskärmen, men den går inte att trycka på förrän rutan stängs med Escape. På en telefon finns ingen Escape. Felet är sett i två körningar i Chromium utan skärm, inte på telefon. Knappen Stäng i samma ruta är 50,8 × 21 px, eftersom stilklasserna bara finns i `app/plugg.html:62-64`.

*Förslag:* Pausa bomben när rutan öppnas och stäng rutan när vyn byts. Flytta stilklasserna till `design.css`.

**U12. Pussla meningen har trasig layout på mobil.** Allvar 3 · hög · S

Pusslet saknar egen stil och hamnar i svarsytans rutnät med två kolumner. Ångra blir 51 px bred med bokstäverna staplade på höjden, och Kolla ordningen bryts mitt i ordet. Med fyra bitar eller fler hamnar bitar under skärmens kant (`app/design.css:273`). Lagda bitar ser dessutom lika aktiva ut som olagda.

*Förslag:* Egen layout för pusslet. Dölj sorten tills den är lagad.

**U13. Sortens regler står bara i upplägget.** Allvar 2 · hög · S

Under rundan står oftast bara "Sort: namn". Överlämningsknappen säger alltid "visa tecknet", även när det är en mening, ett bokstaverat ord eller en mun. I Udda fågeln sägs inte i rundan att det är handformen som avgör.

*Förslag:* En rad med uppgiften i varje sort, och en knapptext som stämmer.

### C. Efter matchen

**U14. Slutskärmen säger inte varför vinnaren vann och leder ingenstans.** Allvar 2 · hög · S–M

Vinnaren utses efter liv, men listan lyfter fram poäng. I en körd match stod "Bo vann!" med 8 poäng mot Adas 18 (`app/spel.js:626-630`). Skärmen listar inte vilka tecken som missades och har ingen länk till Pluggkort. Nya spelare ligger under första skärmen. Spelfrågan bakom detta tas upp i spelrapporten (S2), lärfrågan i lärrapporten (L6).

*Förslag:* Skriv ut vinstskälet ("flest liv kvar"), lista tecknen att öva och lägg en knapp till Pluggkort.

**U15. Flera texter stämmer inte med appen.** Allvar 2 · hög · S

| Texten säger | Så är det |
|---|---|
| "Namnen och topplistan sparas bara i den här mobilen" (`app/om.html:51`) | Ingen topplista sparas. Statistik per tecken, lådor, feedback och enkätsvar sparas men nämns inte. |
| Bombvalet finns "på startskärmen" (`app/om.html:65`) | Det ligger under Fler inställningar i upplägget. |
| "fokus flyttas till det som är nytt på skärmen" (`app/om.html:60`) | Fokus hamnar på `BODY` när spelvyn öppnas. Se U21. |
| "Knappar och andra mål är minst 24 × 24 pixlar" (`app/om.html:61`) | Stäng i feedbackrutan är 50,8 × 21 px. |
| "Kontakta oss … Hör av dig till projektet" (`app/om.html:77-79`) | Ingen adress, länk eller formulär finns. |
| "Lätt börjar med vanliga tecken" (`app/index.html:169`) | Alla nivåer får samma tecken, och frekvenslistan är tom. Se lärrapporten L1. |

En tillgänglighetsredogörelse som inte stämmer skadar förtroendet mer än en som saknas.

*Förslag:* Rätta texterna i samma ändring som felen, och ge Kontakta oss en verklig väg.

### D. Pluggkort

**U16. Startsidan är 3 116 px hög och knappen ligger längst ner.** Allvar 3 · hög · S–M

Med tretton ämneskort ligger Starta omgång 3,2 skärmar ner, eller 31 tryck på Tab från sidans början. Efter Sluta hamnar man längst ner och ser inte sina framsteg. Backloggens R8 säger att knappen "följer med när man skrollar", men den är inte fäst i vyn.

*Förslag:* Gör ämnena till kompakta rader med kryssruta och en framstegsstapel, och lägg knappen så att den alltid syns. Kluriga kartans startsida ryms på en skärm. Se inspiration D6.

![Pluggkorts startsida i Passa tecknet och i Kluriga kartan](bilder/05-pluggstart-jamforelse.png)

**U17. "Sitter", "på tur" och "nya" förklaras inte och räknas olika på samma skärm.** Allvar 3 · hög · S–M

Räknaren överst ("N tecken sitter") räknar kort i låda 2 eller högre. Brickorna per ämne räknar alla tecken som inte är på tur just nu (`app/plugg.js:156-169, 268-288`). Efter första omgången stod därför "0 tecken sitter" överst och "3 sitter" och "4 sitter" i brickorna. "På tur" visas med tre olika tal: brickorna, summeringen och hjälptexten "20 kort på tur", som alltid säger 20. Schemat med lådor och dagar förklaras ingenstans.

*Förslag:* En definition per ord, en mening som förklarar schemat och ett enda tal: "Du kan N av 215 tecken."

**U18. Omgången slutar utan sammanfattning, och räknaren hoppar.** Allvar 2 · hög · S

Efter 20 kort står bara "Du har övat 20 kort. Vila en stund eller fortsätt." Inget antal rätt och fel och inga missade tecken. "Kort X av N" räknar om N när kön fylls på, så det kan stå "Kort 4 av 4" och sedan "Kort 5 av 5".

*Förslag:* "12 rätt och 8 fel. Du kan 14 av 215 tecken." samt de missade tecknen. Byt räknaren mot "Kort 5 · 3 rätt · 1 fel".

**U19. På ordkorten skiljs fel val från rätt svar bara med färg.** Allvar 2 · hög · S

Knapparna är korall och mint med samma kant och utan ikon. Färgerna har kontrasten 1,51:1 mot varandra (`app/plugg.html:76-77`). Spelet gör detta rätt med bock, kryss och olika ramar.

*Förslag:* Återanvänd spelets markering.

### E. Skärmar och tillgänglighet

**U20. Liggande mobil fungerar inte, och tecknaren blir liten på små och stora skärmar.** Allvar 2 · hög · M

I 844 × 390 syns två av fyra svar, och toppraden med bomben hamnar utanför bild. Tecknarens duk krymper till 176 × 176 px på 320 × 568 och växer aldrig över 374 px, så på surfplatta och dator ligger allt i en smal mittkolumn (`app/index.html:39`, `app/design.css:94`). Det spelar roll för lärandet: munnen är redan vid full storlek omkring 16 px bred.

*Förslag:* Lås stående läge i manifestet eller gör en layout för liggande läge med tecknaren till vänster och svaren till höger. Låt duken växa på stora skärmar. Det behövs ändå för klassrummet (P5).

**U21. Fokus hamnar fel när frågan visas.** Allvar 2 · hög · S

När spelvyn öppnas ligger fokus på `BODY`. Det krävs fem tryck på Tab för att nå första svaret, medan bomben tickar. I mörkt läge är fokusringen 1,56:1 mot den ljusa duken, och platshållartexten i namnfälten är 3,14:1.

*Förslag:* Sätt fokus på första svarsknappen eller på duken. Ge ringen en mörk ytterkant.

**U22. Tidsgränsen går bara att ändra före matchen, i en hopfälld ruta.** Allvar 2 · medel · S

Valen Vanlig, Mer tid och Bomb av finns, så kravet i WCAG 2.2.1 är sannolikt uppfyllt. Men den som märker under matchen att tiden inte räcker kan inte göra något åt det.

*Förslag:* Lägg samma val i pausrutan (U8) och visa dem öppet i upplägget.

**U23. Större text ger vågrät rullning.** Allvar 2 · medel · S

Med 150 % textstorlek blir spelvyn 482 px bred, och Frikort hamnar delvis utanför bild. Vid 200 % ligger knappen helt utanför. Raden har `white-space:nowrap`. Mätningen är en simulering via rotens teckenstorlek. Backloggens M3 står som Klar.

*Förslag:* Låt raden bryta. Lägg till ett test vid 200 %.

**U24. De automatiska testerna missar ett verkligt fel.** Allvar 2 · hög · S

Axe-testerna kör taggarna `wcag2a`, `wcag2aa`, `wcag21aa` och `wcag22aa`, men inte `wcag21a` (`test/m6-axe.test.js:35`). Felet i U10 slinker därför igenom. Testerna kör bara ljust läge och bara 390 × 844.

*Förslag:* Lägg till `wcag21a`, mörkt läge och spelvyn före svar.

**U25. Sidor som behövs är svåra att hitta, och granskningssidan är inte redo för granskare.** Allvar 3 · hög · M

Svåraste tecknen nås bara från Om-sidans sidfot, Tyck till bara därifrån, och Möt tecknarna bara från Pluggkorts sidfot. Granskningssidan (`app/granska.html`) är inte länkad alls. Den är helt på skriven svenska, saknar reglage för fart, paus och vinkel, och sparar bedömningarna i webbläsaren utan väg in i `data/granskning.json`.

Granskarna är också användare. De är döva, och för många döva är svenska ett andraspråk. Hela projektet väntar på deras arbete (F1). Sidan bör därför vara lika genomarbetad som spelet.

*Förslag:* Länka Tyck till från slutskärmen inför provspelen. Ge granskningssidan fart, paus, vinkel, stora knappar och en export som går att läsa in.

**Mindre iakttagelser.** Första laddningen är 1,4 MB utan laddindikator, och i mätning med strypt processor tog det 3,2 s innan startkorten syntes. Offline-stödet slås bara på från startsidan, så den som öppnar Pluggkort först får ingen cache. Appen säger inte till när en ny version har hämtats. Ingen av dessa är brådskande.

## Prioriterad åtgärdslista

**Före provspel (N2):**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 1 | Så spelar man på upplägget och en rundstart | U1 | S |
| 2 | Synlig bomb: kantpuls, bomb på överlämningsskärmen, vibration på från början, egen smällskärm | U7 | M |
| 3 | Pausknapp med Fortsätt, Ljud och vibration, Avsluta. Fråga före överskrivning | U8, U22 | S–M |
| 4 | Dölj eller laga det som är trasigt: Hur många?, Pussla meningen, Dölj utkast | U4, U5, U12 | S |
| 5 | Laga låsningen i rutan Tecknet ser fel ut | U11 | S |
| 6 | Länka Tyck till från slutskärmen | U25 | S |

**Därefter:**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 7 | Pluggkorts startsida på en skärm, med ett begrepp och ett tal | U16, U17 | M |
| 8 | Sammanfattning efter omgång och match | U14, U18 | S–M |
| 9 | Upplägget: sorter som brickor, Starta nära, ta bort spelare, spara sorten | U2, U3, U6 | M |
| 10 | Rätta texterna i Om och hjälptexterna | U15, U9, U10, U13 | S |
| 11 | Tillgänglighet: fokus, kontrast, större text, testtaggen | U19, U21, U23, U24 | S |

**Senare:**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 12 | Liggande läge och större tecknare på stora skärmar | U20 | M |
| 13 | Granskningssidan för döva granskare | U25 | M |

## Frågor till provspelen

1. Förstår ett nytt sällskap reglerna utan att någon förklarar? Vad frågar de varandra under första rundan?
2. Märker spelarna bombens puls? När upptäcker de att bomben finns?
3. Hittar de sorterna, och förstår de vad en sort är?
4. Vad gör de när någon måste gå ifrån mitt i en match?
5. Hur länge letar en ny användare efter Starta omgång i Pluggkort?
6. Kan någon förklara med egna ord vad "sitter" och "på tur" betyder?
7. Hur fungerar spelet med mobilen liggande, eller lutad mot ett glas på bordet?

## Det här har jag inte kunnat bedöma

- Hur appen fungerar på riktiga telefoner: prestanda, vibration, ljud, hack i skärmen, tangentbord som täcker fält (L3).
- Skärmläsare. Om-sidan redovisar själv att det inte är testat.
- Om texterna är begripliga för den som har svenska som andraspråk.
- Allt som rör känsla: tempo, stress, glädje. Det kräver provspel.

## Källor

- Nielsen, J. (1994). *Usability Engineering*. Morgan Kaufmann. De tio heuristikerna.
- W3C (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*.
- Projektets egna dokument: `docs/koncept.md`, `docs/backlogg.md`, `app/om.html`.
