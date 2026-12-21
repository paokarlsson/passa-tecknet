# Backloggsavstämning 2, 2026-12-21

Efter körning 20261221-1307 och 20261221-1418 stämdes de 47 öppna raderna av mot repot på samma sätt som i första avstämningen (planering/backloggsavstamning-2026-12-21.md): sex agenter bedömde varsin grupp, och en granskare per grupp försökte motbevisa varje föreslagen ändring.

Status efter avstämningen: Klar 114, Struken 28, AI klar 18, Pågår 15, Att göra 11.

## Ändrade statusar

| ID | Uppgift | Före | Efter | Kvar |
|---|---|---|---|---|
| A11 | Svenskt ord och munbild per tecken | Att göra | Pågår | Fylla i synonymer som räknas som rätt för de tecken där det finns sådana (inget recept har dem i dag). Döva granskare ska sedan kontrollera de 209 automatiska munbilderna. |
| A9 | Meningslistan med nivåkontroll | Pågår | Klar | – |
| D7 | Rollbyte, att känna igen | Pågår | AI klar | Visuell kontroll av döva/tecknare: känns rollbytet igen? |
| B11 | Handalfabetet och sorten Bokstavera | Att göra | AI klar | handalfabet.json är märkt 'Ogranskat utkast': riktningar, Q/Å/Ä/Ö och banorna för J och Z är gissade utkast. En person som kan svenska handalfabetet behöver granska varje bokstav i närbild (M-038). M- |
| C5 | Axlar och överkropp | Pågår | Klar | Inget krav kvar enligt Klart när. Den visuella kontrollen som förra avstämningen nämnde är frivillig, men en snabb blick i motor/index.html vore rimlig. |
| C9 | Känsloansikten | Pågår | AI klar | En människa bedömer om de sex ansiktena går att läsa utan text (M-019, obesvarad) och säger vilka som behöver justeras. |
| K7 | Spelarens egen tecknare | Pågår | Klar | – |
| I11 | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | Pågår | AI klar | Mätning av att fyra figurer flyter på en vanlig fysisk mobil. Gärna en riktig skärmläsarkontroll (VoiceOver/TalkBack): testerna kontrollerar bara att namnen inte avslöjar svaret. |
| H2 | Bara munnen | Att göra | AI klar | Granskning av en människa (döv eller tecknare): att närbilden ser rätt ut och att de automatiskt genererade munbilderna (munKalla auto, 209 st) stämmer. Annars är sorten inte meningsfull att spela. |
| F2 | Granskningsläge i appen med munnen för sig, rättning och omgranskning | Pågår | AI klar | Riktiga granskare ska använda läget och svaren läsas in i data/granskning.json. Där står i dag alla 215 tecken som utkast. Det hänger ihop med F1 och M-035. |
| O5 | Tack till granskarna | Att göra | AI klar | Granskare (från F1) ska tillfrågas och läggas in med visa: true om de vill. I dag är listan tom. |
| L3 | Mät på riktiga mobiler: bildfrekvens och byte av tecknare | Att göra | AI klar | Köra app/matning.html på en billig Android, en äldre iPhone och en mellanklassmobil och klistra in JSON-resultaten (M-045). Klarar mobilerna inte målen återstår optimering, men det går inte att veta i |
| L8 | Inställningar, med vänsterhänt spegling | Pågår | AI klar | Tecknaren sparas i modulen men används ingenstans, och det finns ingen kontroll för att välja tecknare. Tecknaren byts vid varje kort och fråga (K3/K8, bytTecknare). Ägaren behöver bestämma vad en spa |
| L6 | Datafiler per kategori | Att göra | Pågår | Spelet (index.html via motor/signs.js, som alltid hämtar hela ../data/tecken.json i TeckenLaddning) och Pluggkort (plugg.html:280) laddar fortfarande hela tecken.json. Det gör även svarast.html och ma |

## Förslag som inte höll

| ID | Före | Föreslaget | Granskarens invändning |
|---|---|---|---|
| P1 | Att göra | AI klar | Namnet och ikonerna finns (app/ikoner/ikon.svg, ikon-maskable.svg, ikon-192.png, ikon-512.png och manifest), och M-046 i planering/manniska.md är obesvarad. Men villkoret är att namn och ikon inte ska likna andra appar, och det har ingen kontrollerat. Repot har ingen sökning i appbutikerna och ingen |

## AI kan göra det här i molnet (10)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A11 | Pågår | Svenskt ord och munbild per tecken | Fylla i synonymer som räknas som rätt för de tecken där det finns sådana (inget recept har dem i dag). Döva granskare ska sedan kontrollera de 209 automatiska munbilderna. |
| B41 | Pågår | Regelgranskning en gång per regel | Avgör de 58 öppna regelfrågorna: en titt per regel på ett renderat kontaktark (verktyg/regelark.mjs), sätt regel-ok med datum eller rätta. Logga antalet tittar i planering/produktionslogg.csv och skärp testet till inga öppna frågor. |
| B33 | Pågår | Hakning, kors och flätas | Flätas behöver regel-ok: avgör frågan efter en titt på kontaktarket kontaktark-b33 (teamets val, som i E16), eller bygg flätade fingrar i motorn. Kontrollera sedan B20 utan genomträngning. |
| B34 | Pågår | Fingrar som spelar, strör och vinkar under en förflyttning (handintern rörelseart) | Rendera spelar och böjs (och närliggande strör/vinkar) på ett kontaktark (regelark.mjs, syntetiskt recept eftersom inget urvalstecken använder spelar) och sätt regel-ok med datum, eller rätta token. |
| K8 | Pågår | Sex återkommande personer med namn | 1) Namnen används inte i kategorin Pekningar och personer (data/omfang.json pekningar-personer och data/kategorier/pekningar-personer.json har inga namn). 2) Situationen 'resa' nås aldrig: KATEGORI_SITUATION mappar resa-vader till ute-väder |
| F8 | Pågår | Feedback på tecken via tre prickar | Det finns ingen kopiering som reserv. app/index.html, app/plugg.html och motor/qa.html laddar bara ner filen när delning saknas, och det finns ingen navigator.clipboard för feedback. Reservfunktionen och testet med kopiering och nedladdning |
| P2 | Att göra | Demofilm | Göra filmen med app-demo-film så att den visar Passa tecknet. |
| M6 | Pågår | Hela sidan WCAG 2.2 AA-anpassad | (1) Tidsgränser går inte att stänga av eller förlänga. Bomben är alltid på (bomb: true i app/index.html:1645), och det finns ingen kontroll för att stänga av den eller ge längre stubin. Det går att göra med AI. (2) Redogörelsen i app/om.htm |
| R10 | Pågår | Mikrointeraktioner, valfritt ljud och ikonerna på plats | Villkoret 'vibration används bara när ljudet är på' håller inte. Bombpulsen i app/index.html (pulsSlag, rad 1192) anropar S.vibrera(navigator, 40) vid varje slag, oavsett om ljudet är på. Det behöver villkoras på Ljud.paSlaget() och testas. |
| L6 | Pågår | Datafiler per kategori | Spelet (index.html via motor/signs.js, som alltid hämtar hela ../data/tecken.json i TeckenLaddning) och Pluggkort (plugg.html:280) laddar fortfarande hela tecken.json. Det gör även svarast.html och matning.html. Spelet och Pluggkort ska lad |

## Kräver lexikondumpen (6)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| E4 | Pågår | Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | Cirka 31 tecken till (mat +5, färger/beskrivande +2, hemma +9, resa +6, vardagsverb +15) körda med npm run tecken mot lexikondumpen, luckor parkerade i teckenko.md och en rad i produktionslogg.csv per körning. |
| E5 | Pågår | Batch 3: frågor, ja och nej, känslor | Cirka 13 tecken till i frågor, ja och nej och känslor, körda mot lexikondumpen som utkast med lex. |
| A8 | Pågår | Regler för varianter | Välja och motivera variant för de 130 tecknen utan variantfält (troligen omkörning mot lexikondumpen). Därefter ska döva granskare tycka till. |
| D3 | Pågår | Verb som rör sig mellan platser | Lägga in recept för ge, fråga och hjälpa som riktade verb, och meningar där de går mellan platser, med test. |
| B12 | Pågår | Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | Koppla in sorten Hur många? i sorter.js och index.html med Playwright-testet b12-spel (K-0110/K-0126). Sifferrecept för 0–20, tiotal, hundra och tusen. Kör ordlistan för tid, dagar och siffror med npm run tecken och lägg in gröna utkast och |
| B6 | Pågår | Fler handformer | Närbildskontroll (kontaktark via verktyg/regelark.mjs) med regel-ok och datum för de 16 handformsraderna som saknar det. Ta fram och bekräfta formerna på plats 26–30 i frekvensordning (kräver lexikondumpen). Ögat från döva/tecknare kan behö |

## Kräver en människa (21)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| D4 | AI klar | Frågemeningar | Döva/tecknare granskar att ansiktet är rätt (C7:s frågeansikten är ogranskade). M-014. |
| D8 | Att göra | Alla meningar godkända | Bygga ett granskningsläge för meningar (AI). Sedan ska minst två granskare godkänna varje mening. |
| D6 | AI klar | Rytm och pauser | En tecknare bedömer att pauserna ligger där en tecknare har dem (M-026, obesvarad). |
| D5 | Att göra | Ordföljd | En tecknare kontrollerar ordföljden i varje mening. AI kan förbereda ett granskningsflöde för meningar. |
| A2 | AI klar | Frekvenslista ur korpusen | En människa verifierar källa och licens för Börstell m.fl. 2016 och korpuslistorna. Sedan fylls listan med verktyget. |
| A7 | AI klar | Limpaketet | Rangordna mot korpusfrekvens när data/frekvens.json har verifierad data (beror på A2:s mänskliga källkontroll). |
| E3 | AI klar | Batch 1 som pilot: räddning och samtal | Möjligen mäta riktiga agenttokens; tokens är i dag receptstorlek (JSON-längd/4). Inget annat AI-görbart har tillkommit. |
| D7 | AI klar | Rollbyte, att känna igen | Visuell kontroll av döva/tecknare: känns rollbytet igen? |
| A4 | Att göra | Gissbarhet per tecken | Datafält och insamling (AI). Provspelare utan STS sätter betyg 1–5 per tecken. |
| B11 | AI klar | Handalfabetet och sorten Bokstavera | handalfabet.json är märkt 'Ogranskat utkast': riktningar, Q/Å/Ä/Ö och banorna för J och Z är gissade utkast. En person som kan svenska handalfabetet behöver granska varje bokstav i närbild (M-038). M-049 är inaktuell, eftersom Q/Å/Ä/Ö nu fi |
| C7 | AI klar | Frågeansikte | Kontroll mot källa och tecknare: granskning av döva/tecknare (beror på F1). |
| C9 | AI klar | Känsloansikten | En människa bedömer om de sex ansiktena går att läsa utan text (M-019, obesvarad) och säger vilka som behöver justeras. |
| J5 | Att göra | Justera svårigheten efter provspel | Samla provspelsdata (N2). Bygga regeln eller verktyget som flyttar tecken i data/omfang.json efter andel rätt, med tester. |
| H2 | AI klar | Bara munnen | Granskning av en människa (döv eller tecknare): att närbilden ser rätt ut och att de automatiskt genererade munbilderna (munKalla auto, 209 st) stämmer. Annars är sorten inte meningsfull att spela. |
| F1 | Att göra | Förankra hos döva och hitta granskare | Kontakta SDR eller en lokal dövförening och få ja från två eller tre döva tecknare, med arvode och tidsplan. |
| N2 | Att göra | Provspel med kompisgäng | Tre sällskap spelar en kväll var och svarar i Tyck till. |
| F2 | AI klar | Granskningsläge i appen med munnen för sig, rättning och omgranskning | Riktiga granskare ska använda läget och svaren läsas in i data/granskning.json. Där står i dag alla 215 tecken som utkast. Det hänger ihop med F1 och M-035. |
| F6 | Att göra | Döva testar: läsbarhet och provspel | Det som går att göra i repot är ett läge för läsbarhetstest utan facit som räknar andel rätt per tecken. Sedan ska döva tecknare göra testet (mål 9 av 10 per tecken), och döva och teckenspråkiga ska provspela. |
| N4 | Att göra | Mät inlärningen | Ta fram ett test före och efter (går att göra i repot) och genomföra det med nybörjare under tre kvällar, efter N2. |
| P5 | AI klar | Klassrumsläge | farVisas visar bara tecken med status granskat eller godkant, och alla 215 tecken i data/granskning.json är utkast. En lärare får därför en tom lista tills tecknen har granskats (F1, F2). Sedan ska en lärare pröva sidan på storskärm. |
| O5 | AI klar | Tack till granskarna | Granskare (från F1) ska tillfrågas och läggas in med visa: true om de vill. I dag är listan tom. |

## Kräver fysiska mobiler (3)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| I11 | AI klar | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | Mätning av att fyra figurer flyter på en vanlig fysisk mobil. Gärna en riktig skärmläsarkontroll (VoiceOver/TalkBack): testerna kontrollerar bara att namnen inte avslöjar svaret. |
| G2 | AI klar | Bomb som syns | Provspel på fysisk mobil: att vibrationen känns och att spelet går att spela helt tyst. |
| L3 | AI klar | Mät på riktiga mobiler: bildfrekvens och byte av tecknare | Köra app/matning.html på en billig Android, en äldre iPhone och en mellanklassmobil och klistra in JSON-resultaten (M-045). Klarar mobilerna inte målen återstår optimering, men det går inte att veta i förväg. |

## Kräver ett beslut av ägaren (4)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A1 | AI klar | Bestäm omfånget per nivå | Produktägaren bekräftar omfånget (status utkast i omfang.json). |
| A3 | Att göra | Följ STS-LEX och byt till deras data | Vänta på att SU släpper STS-LEX och byt sedan till deras frekvens och ikonicitet. |
| P1 | Att göra | Namn och ikon | Ägaren ska besluta om namn och ikon och bekräfta att de inte liknar andra appar. Om ägaren vill kan en AI också göra en dokumenterad jämförelse mot appbutikerna. |
| L8 | AI klar | Inställningar, med vänsterhänt spegling | Tecknaren sparas i modulen men används ingenstans, och det finns ingen kontroll för att välja tecknare. Tecknaren byts vid varje kort och fråga (K3/K8, bytTecknare). Ägaren behöver bestämma vad en sparad tecknare ska betyda, till exempel fa |
