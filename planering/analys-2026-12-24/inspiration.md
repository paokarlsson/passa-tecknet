# Inspiration från Passa flaggan och Kluriga kartan

Det här dokumentet svarar på frågan: vad kan Passa tecknet låna från systerspelen, i spelidé och i design?

Jag har läst README och kod i båda repona och spelat igenom dem i Chromium: en hel match i Passa flaggan, läget Hemlig omröstning, Passa kartan och Pluggkort i Kluriga kartan. Lånen är kopplade till fynden i de tre rapporterna, med U för UX, S för spelupplevelse och L för lärande. Lånen har egna nummer: I för spelidé och D för design.

## Slutsats

Systerspelen har redan löst flera av Passa tecknets största problem. De fem lån som ger mest:

| Nr | Lån | Från | Löser |
|---|---|---|---|
| 1 | Rätt svar skickar bomben vidare, fel svar behåller den | Passa flaggan | Bomben belönar snabbhet i stället för kunskap (S1) |
| 2 | Rundor: rundstart, en stubin per runda, PANG-skärm med facit | Passa flaggan | Osynlig bomb, tam smäll, ingen spänningskurva (U7, S3, S4) |
| 3 | Svårighet som stiger under matchen | Båda | Samma 33 tecken för alla (S5, L1) |
| 4 | Kluriga kartans lådschema, som det faktiskt är skrivet | Kluriga kartan | Schemats tre fel (L6) |
| 5 | Upplägg med brickor och Så spelar man, Pluggkort på en skärm | Båda | Regler som saknas, gömda sorter, lång startsida (U1, U3, U16) |

En sak går inte att låna rakt av. I systerspelen bärs bombens puls av ljud och vibration. Passa tecknet ska kunna spelas tyst och tillsammans med döva. Där måste pulsen synas.

## Systerspelen i korthet

**Passa flaggan** är ett bombspel om flaggor och länder. Det har två lägen: Passa flaggan ("snabbt och nervigt") och Hemlig omröstning ("lugnt och taktiskt").

**Kluriga kartan** är ett bombspel om Sveriges geografi, med 18 sorters kluringar, och ett läge med pluggkort för den som övar själv.

Alla tre spelen delar typsnitt, färger och den klistermärkesaktiga formen. Passa tecknet ser redan ut som ett syskon. Skillnaderna ligger i hur spelet är uppbyggt.

| | Passa tecknet | Passa flaggan | Kluriga kartan |
|---|---|---|---|
| Vad en tur är | Exakt en fråga | Frågor tills man svarar rätt | Frågor tills man svarar rätt |
| Rätt svar | 2 poäng, mobilen vidare | Mobilen vidare | Mobilen vidare |
| Fel svar | 0 poäng, mobilen vidare | Behåll mobilen, 1 s lås, 3 s av stubinen, ny fråga | Behåll mobilen, facit visas i 3 s, 5 s av stubinen, ny fråga |
| Stubin | 22–40 s på Medel, dold, en ny direkt efter varje smäll | 2–4 min per runda, 15 % kortare för varje runda | 2,5–4 min per runda, 10 % kortare |
| Vem får mobilen | Nästa i ordning | Slumpad och utropad: "Skicka till Ada" | Slumpad och utropad |
| Vinst | Flest liv, sedan poäng | Sist kvar | Sist kvar |
| Svårighet | Fast per spelare, men samma tecken för alla | Trappa som följer matchen, nivå per spelare | Fem nivåer per sort |
| Sorter | En per match, i rullista | Flera valda, blandas fråga för fråga | 18 valbara, blandas fråga för fråga |

## Spelidé

### I1. Rätt svar skickar bomben vidare

**Så gör systerspelen.** Svarar man rätt blinkar skärmen grönt med ordet SKICKA! och visar vem som ska ha mobilen. Svarar man fel låses knapparna en sekund, stubinen tappar tre sekunder, och en ny fråga kommer. Man sitter kvar med bomben tills man kan något.

**Så är det i Passa tecknet.** Mobilen går vidare efter en fråga oavsett svar. Den som trycker fortast utan att titta klarar sig bäst (spelrapporten S1).

**Förslag för tecken.**

- Rätt svar: SKICKA! och mobilen vidare.
- Fel svar: mobilen stannar. Facit visas med tecknet i slinga i tre sekunder, medan knapparna är låsta. Sedan kommer ett nytt tecken.
- Stubinen fortsätter under låsningen. Det är straffet, och det behövs inget extra tidsavdrag.

Det här löser spel och lärande på samma gång. Kunskap blir skyddet mot bomben, och det lönar sig att titta noga. Låsningen blir dessutom just den stund då spelaren ser det rätta tecknet (lärrapporten L2). Kluriga kartan gör redan så, med facit under låsningen.

Poängen kan då tas bort. Sist kvar vinner, och det går att säga i en mening (S2).

Insats M. Detta ändrar spelets kärna och bör prövas i provspel mot dagens regler.

### I2. Rundor med rundstart, en stubin och en riktig smäll

**Så gör systerspelen.** En runda börjar med en egen skärm: "Runda 1", en stor bomb, "Bo börjar", "Sätt er i en ring. Tryck när alla är redo." och knappen Tänd stubinen! Alla spelares hjärtan syns. En runda har en stubin, och den är lång: två till fyra minuter. När den smäller fryser bilden en kort stund, och sedan kommer PANG! med namnet, "tappade ett hjärta" eller "är ute!", facit för frågan som avbröts och allas hjärtan. Nästa runda har kortare stubin.

**Så är det i Passa tecknet.** Det finns inga rundor. Stubinen är kort, lottas om direkt och smäller ungefär var 31:a sekund. Smällen är en textruta på nästa spelares skärm, och frågan som avbröts får inget facit.

**Förslag.** Ta över rundan som den är:

1. Rundstart med "Runda 2 · Ada börjar" och allas liv.
2. En stubin per runda. Börja med en till två minuter, eftersom ett tecken tar längre tid att se än en flagga, och korta den för varje runda.
3. PANG-skärm med vem som förlorade ett liv och med det avbrutna tecknet i slinga tillsammans med ordet.
4. Ingen smäll under facit eller under överlämningen. Pausa annars stubinen där.

En lång stubin med synlig puls ger den stegrande nervositet som bombspel lever på. Rundorna ger också naturliga pauser för skratt och prat.

Insats M.

![Rundstart, paus och förlorarens val i Passa flaggan](bilder/04-rundstart-paus.png)

### I3. Svårigheten stiger under matchen

**Så gör systerspelen.** Passa flaggan har en trappa som följer matchen. Antalet steg är liv gånger spelare minus ett. Matchen börjar med kända länder och felsvar som ligger långt ifrån, och slutar med okända länder och felsvar som ligger nära. Nivån per spelare (Barn, Normal, Nörd) styr hur många alternativ man får, tre, fyra eller sex, och hur långt upp på trappan man når. Kluriga kartan har fem nivåer per sort.

**Så är det i Passa tecknet.** Nivåtrappan med tio steg finns i `data/omfang.json`, men spelet tar alltid de lägsta tecknen. Alla får nivå 1 (S5, L1).

**Förslag.**

- Låt rundans nummer flytta upp både tecknens nivå och felsvarens likhet. Runda 1 är nivå 1–2 med olika felsvar. Sista rundan ligger nära spelarens tak med felsvar i samma handform.
- Låt spelarens val sätta taket: Lätt till nivå 3, Medel till nivå 6, Svår till nivå 10.
- Låt valet också styra antalet alternativ: tre på Lätt, fyra på Medel och Svår.

Då börjar varje match tryggt och blir svårare, och ett sällskap som spelar flera gånger möter nya tecken.

Insats S–M. Det mesta finns redan i koden.

### I4. Flera sorter i samma match, och förloraren väljer

**Så gör systerspelen.** Kategorierna visas som färgade brickor. Flera kan vara valda och "blandas fråga för fråga". Den som förlorade förra rundan väljer en eller två kategorier för nästa: "Ada väljer kategori."

**Så är det i Passa tecknet.** En sort per match, vald i en rullista (S7).

**Förslag.** Sorter som brickor, flera valda. Efter en smäll väljer förloraren sort för nästa runda. Det ger den som ligger sämst till något att bestämma, och sorterna blir en del av spelet i stället för en inställning.

Sorter som tar lång tid per fråga, som Udda fågeln, passar bättre med en stubin per runda än med dagens korta stubin. Rundsorter bör ändå bara blandas in när de håller måttet.

Insats M.

### I5. Mottagaren slumpas och ropas ut

**Så gör systerspelen.** Efter rätt svar står det "Skicka till Ada" och sedan "Jag är Ada, visa frågan!". Mottagaren slumpas. Ingen vet vem som står på tur, så alla måste vara beredda.

**Förslag.** Pröva detta tillsammans med I1. Passa tecknets överlämningsskärm är redan bra och kan användas som den är. Med slumpad mottagare får de som väntar en anledning att följa med (S6).

En invändning: i ett sällskap där några behöver se varandra för att kommunicera kan fast ordning i ringen vara lugnare. Låt det vara ett val.

Insats S.

### I6. Ett lugnt läge där alla svarar på samma tecken

**Så gör Passa flaggan.** I Hemlig omröstning finns ingen bomb och ingen tidsgräns. Alla svarar på samma fråga i hemlighet medan mobilen går runt. Var och en väljer ett svar och satsar en till tre poäng på hur säker hen är: Gissar, Tror det eller Säker! Sedan läggs mobilen i mitten, och svaren avslöjas tillsammans. Rätt svar ger insatsen i plus, fel svar i minus.

![Hemlig omröstning i Passa flaggan](bilder/06-hemlig-omrostning.png)

**Varför det passar teckenspråk.** Det här är den idé som passar lärandet bäst:

- Alla försöker minnas varje tecken, inte bara den som håller mobilen. Det ger flera gånger mer övning per kväll.
- Ingen tidspress. Nybörjare hinner se tecknet.
- Insatsen får spelaren att tänka efter hur säker hen är. Den som satsar tre poäng och har fel minns det.
- Avslöjandet sker tillsammans. Där kan tecknet gå i slinga, och alla kan göra det ihop.
- Ingen åker ut.

**Förslag.** Ett läge med arbetsnamnet Hemlig gissning: tecknet visas för var och en i tur och ordning, alla svarar och satsar, och sedan visas facit i mitten med tecknet i slinga och texten "Gör tecknet tillsammans!".

Ägaren beslutade 2026-12-21 att spelet ska ha ett enda läge. Det här förslaget går emot det beslutet, så det är ägarens val. Systerspelet visar att två lägen med tydliga etiketter ("snabbt och nervigt" och "lugnt och taktiskt") går att hålla enkla.

Insats L.

### I7. Kluriga kartans lådschema, hela vägen

Konceptet säger att Pluggkort ska ha "Kluriga kartans lådschema". Så ser skillnaden ut i dag:

| Fråga | Kluriga kartan (`js/kort.js`) | Passa tecknet (`app/kort.js`, `app/plugg.js`) |
|---|---|---|
| Dagar per låda | 0, 0, 1, 3, 7, 16, 35 | 0, 1, 2, 4, 8, 16, 32 |
| Fel svar | Låda 0, kortet kommer igen efter 3 andra kort | Låda 0, kortet kommer vid nästa påfyllning, alltså efter upp till 20 kort |
| Första rätta svaret | Låda 1, kortet kommer en gång till efter 4 andra kort | Låda 1, åter i morgon |
| Nya kort | Högst 5 kort under inlärning samtidigt | Inget tak |
| Öva ändå | Flyttar inte upp ett kort som inte var på tur. Fel svar nollställer det. | Flyttar upp kortet som vanligt |
| Två kort om samma sak | Visas inte nära varandra | Två riktningar med var sin låda, där bara den ena styr kön |
| Besked till användaren | "Kortet kommer snart igen", "om 3 timmar", "i morgon" | Inget |

**Förslag.** Ta över reglerna i vänstra kolumnen. De rättar alla tre felen i lärrapporten L6. Låt de två riktningarna höra till samma kort, så att båda svaren styr när tecknet kommer tillbaka.

Insats M.

### I8. Frikort som överraskning

**Så gör Passa flaggan.** Ungefär var tionde fråga är ett frikort som dyker upp av sig självt och skickar bomben vidare direkt.

**Förslag.** Byt knappen Frikort (1) mot slumpade frikort med en egen glad skärm. Det ger en liten glädjestund, tar bort en knapp ur spelvyn och löser att frikortet i dag visas i samma röda ruta som smällen (S8).

Insats S.

### I9. Svar som kräver mer än att välja

**Så gör Kluriga kartan.** På högre nivåer skriver spelaren svaret med bokstavsbrickor eller trycker på rätt plats på kartan. Det kräver att man kan svaret, inte bara känner igen det.

**Förslag för tecken.** Motsvarigheten är att teckna själv. Det går att göra utan kamera och utan nytt läge, genom att bygga vidare på sorten Svara i tecken: spelaren ser ett ord, tecknar det för bordet, facit visas, och bordet dömer. Då blir de som väntar domare (S6), och spelet får tillbaka det produktionsmoment som konceptet bygger på (L7).

Stafett togs bort 2026-12-21. Det här är en mindre sak än ett eget läge, men det ligger nära, så ägaren bör avgöra.

Insats M.

## Design

### D1. Upplägget: brickor, Starta nära och Så spelar man

**Så gör systerspelen.** Spelarkort överst, sedan ett rutnät med brickor för kategorier eller sorter, sedan en stor knapp Starta match. Under den ligger Ljud på och de hopfällbara rutorna Så spelar man och Källor och licenser. Så spelar man är tio korta punkter. Kluriga kartan har knapparna Alla och Rensa för sina 18 sorter och en ta bort-knapp på spelarraderna.

**Förslag.**

- Byt rullistan Sort mot brickor (U3).
- Lägg Starta direkt under brickorna.
- Lägg till Så spelar man med fem till åtta punkter (U1).
- Lägg till en ta bort-knapp på spelarraderna (U2).
- Flytta fram Tidsgräns och Ljud och vibration ur den hopfällda rutan (U7, U22).

Jämförelsebilden finns i UX-rapporten under U3.

### D2. Rundstarten som regelförklaring

Skärmen före första frågan säger tre saker utan en enda regeltext: det finns en bomb, det här är era liv, och den här personen börjar. Tillsammans med Så spelar man räcker det för att ett nytt sällskap ska förstå spelet (U1). Se bilden under I2.

### D3. SKICKA! och PANG!

Systerspelen har två stora ögonblick som tar hela skärmen: grönt SKICKA! och rött PANG!. Passa tecknet har redan blixten RÄTT! och FEL! i samma stil. Det som saknas är smällen (S3, U7). PANG-skärmen visar dessutom facit, vilket Passa tecknet saknar helt för avbrutna frågor (L2).

Jämförelsebilden finns i UX-rapporten under U7.

### D4. Pausknapp som alltid syns

Båda systerspelen har en liten pausknapp uppe till höger på varje skärm under matchen. Den öppnar rutan Pausat med tre val: Fortsätt, Ljud på och Avsluta match. Passa tecknet har ingen paus och inget avslut (U8). Backloggens R7 beskriver redan en pausknapp, så det här är mer en lucka än en ny idé. Se bilden under I2.

### D5. Pulsen måste synas

**Så gör systerspelen.** Ett hjärtslag i ljud går från 60 till 180 slag i minuten, med några falska stegringar. Mobilen vibrerar i takt. Spelen är gjorda för att mobilen ska höras, gärna genom en högtalare.

**Så bör Passa tecknet göra.** Idén är rätt, men den måste bäras av bild och vibration:

- En tydlig puls i hela skärmens kant, som blir snabbare. Konceptet beskriver redan detta, och ramen togs bort i sprint 75.
- Samma puls på överlämningsskärmen.
- Vibration i takt, med egen inställning som är på från början.
- Ljud som tillägg för den som vill.
- Vid inställningen minskad rörelse: en kant som sakta skiftar färg, som i dag.

Då märker hela bordet bomben, också den som inte hör och den som inte håller mobilen.

### D6. Pluggkorts startsida på en skärm

**Så gör Kluriga kartan.** En mening som förklarar schemat. Fem ämnen som färgade rader med kryssruta och en stapel: "0 av 50 kan du". En knapp: Plugga! Allt ryms på en skärm.

**Så är det i Passa tecknet.** Tretton ämneskort med tre brickor var, 3 116 px, och knappen längst ner (U16, U17).

**Förslag.** Samma uppbyggnad: en mening, en rad per ämne med stapel och "N av M kan du", och knappen fäst i nederkant. Tretton rader på omkring 60 px ryms nästan på en skärm. Jämförelsebilden finns i UX-rapporten under U16.

### D7. Pluggkortens besked

Kluriga kartan säger mer med få ord:

| Läge | Kluriga kartan | Passa tecknet |
|---|---|---|
| Överst under omgången | "Kort 1 · 0 rätt · 1 fel" | "Kort 1 av 20", där nämnaren ändras |
| Efter fel svar | Rätt svar, en förklaring, "Du svarade: 4", "Kortet kommer snart igen." | "Fel, rätt svar är tecken B." |
| När omgången är slut | "Bra kämpat! 0 rätt och 1 fel. Du kan 0 av 136 kort." med Fortsätt och Klar för nu | "Du har övat 20 kort. Vila en stund eller fortsätt." |

**Förslag.** Ta över alla tre (U18, L8). Lägg ordet under varje ruta efter ett svar på ord till tecken, så att "Du svarade" får en mening (L2).

![Pluggkort: ord till tecken, och omgångens slut i de två spelen](bilder/07-pluggkort.png)

### D8. Småsaker värda att ta med

- **Etiketter på lägena.** Passa flaggans startsida beskriver sina lägen med två ord var. Passa tecknets startkort kunde säga "Snabbt och nervigt" och "Lugnt, i egen takt".
- **Revansch och Ändra spelare** på slutskärmen i stället för Spela igen och Nya spelare. Orden säger mer.
- **Kända begränsningar i README.** Kluriga kartan har ett eget avsnitt. Passa tecknet har mycket att säga där, och det passar projektets ärlighet om utkast.
- **Tyck till inför provspel.** Kluriga kartan har ett formulär med elva frågor som delas från mobilen. Passa tecknet har en egen Tyck till-sida, men den nås inte från spelet (U25).

## Det här bör inte lånas rakt av

1. **Ljudet som bärare av spänningen.** Se D5.
2. **Stubinens längd.** Två till fyra minuter passar flaggor, där en fråga tar ett par sekunder. Ett tecken tar tre till fyra sekunder att se. Längden måste prövas i provspel.
3. **Tre sekunders avdrag vid fel svar.** Med tecknet i slinga under låsningen kostar ett fel redan tid. Ett extra avdrag kan göra nybörjare chanslösa.
4. **Sex alternativ på högsta nivån.** Sex ord ryms, men sex tecknare i ett rutnät gör det inte.
5. **Åldersfältet.** Systerspelen föreslår nivå utifrån ålder. För tecken säger åldern ingenting om förkunskaperna.
6. **Att skriva svar.** Bokstavsbrickor övar stavning, inte tecken.

## Förslag till ordning

| Steg | Innehåll | Lån | Insats |
|---|---|---|---|
| 1. Före provspel | Så spelar man, rundstart, pausknapp, PANG-skärm med facit, synlig puls | D1, D2, D3, D4, D5 | M |
| 2. Före provspel | Nivåtrappa som följer matchen | I3 | S–M |
| 3. Provspel med två varianter | Dagens regler mot "rätt svar skickar vidare" med en stubin per runda | I1, I2, I5 | M |
| 4. Efter provspel | Kluriga kartans lådschema och Pluggkort på en skärm | I7, D6, D7 | M |
| 5. Efter provspel | Sorter som brickor, förloraren väljer, slumpade frikort | I4, I8 | M |
| 6. Ägarens beslut | Hemlig gissning och att teckna för bordet | I6, I9 | L |

Steg 1 och 2 gör att provspelen prövar spelet i stället för dess luckor. Steg 3 är den stora frågan, och den avgörs bäst vid ett bord.
