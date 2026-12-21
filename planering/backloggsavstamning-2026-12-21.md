# Backloggsavstämning 2026-12-21

Efter tågkörning 20261221-1111 stämdes varje rad som inte är struken av mot repot: kod, data och tester. Åtta agenter bedömde var sin grupp av epos, och en granskare per grupp försökte sedan motbevisa varje föreslagen ändring. Bara ändringar som höll lades in, med `node verktyg/prognos.mjs justera`, så prognosen och backloggen stämmer fortfarande.

Bedömda rader: 161. Ändrade: 42.

Status efter avstämningen: Klar 113, Struken 25, Pågår 22, Att göra 17, AI klar 9.

## Ändrade statusar

| ID | Uppgift | Före | Efter | Belägg |
|---|---|---|---|---|
| A8 | Regler för varianter | AI klar | Pågår | Reglerna finns i docs/varianter.md och omfang.variantregler (5 regler). motor/validera.js och test/omfang.test.js kontrollerar formen. Men bara 85 av 215 tecken i data/tecken.json har fältet variant (74 tydlig-3d, 11 van |
| A9 | Meningslistan med nivåkontroll | Att göra | Pågår | data/meningar.json har 16 meningar byggda av tecken.json-id (bland andra vad-namn-du och jag-dricka-inte-kaffe), med format och validering i docs/meningsformat.md, motor/mening.js och test/d1-mening.test.js. Inget test j |
| E5 | Batch 3: frågor, ja och nej, känslor | Klar | Pågår | I data/omfang.json har fragor 3 (var, vad, vem), ja-nej 3 (ja, nej, inte) och kanslor 6 (arg, rädd, trött, stolt, nervös, kär). Det blir 12 tecken, inte cirka 25. Testerna märkta E5 i test/lex2recept.test.js gäller regle |
| B9 | Fler lägen på kroppen | Att göra | Klar | K-0032 klar. motor/engine.js ARMLAGEN = ['överarm','armbåge','underarm','handled','handrygg'] (rad 450) samt axel och höft i LAGE. test/b9-lagen.test.js (8 tester, alla gröna vid körning): alla sju validerar och kompiler |
| B13 | Övergångar mellan tecken | Att göra | Klar | K-0013 klar. motor/engine.js rad 1511: function kedja (exporteras som Tecken.kedja och används i motor/mening.js:271); docs/receptformat.md beskriver Tecken.kedja; test/b13-overgang.test.js (4 tester, gröna): handleden ä |
| B15 | Tempo och betoning | Att göra | Klar | K-0020 klar. docs/receptformat.md avsnittet 'Tempo och krympande upprepning (B15)' (tempo lugn/snabb/betonad, upprepa.krymp). test/b15-tempo.test.js (5 tester, gröna): lugn är längre och snabb kortare, betonad ger paus o |
| B16 | Tecken som bygger på varandra | Att göra | Klar | K-0068 klar. Fältet arver i motor/signs.js och motor/validera.js, dokumenterat i docs/receptformat.md; test/b16-arv.test.js (7 tester, gröna: ärvt recept, arv i flera led, okänt grundrecept och cirkulärt arv ger fel, lad |
| B33 | Hakning, kors och flätas | Klar | Pågår | Kors U+10C98E och hakning U+10C96B har token och regel-ok 2026-12-20. Flätas U+10C9B4 har token men regel-ok '' och en öppen fråga ('Motorn kan inte fläta fingrar. Räcker korsade flator som utkast?'). Testet 'B33: kors,  |
| B34 | Fingrar som spelar, strör och vinkar under en förflyttning (handintern rörelseart) | Klar | Pågår | U+10C973 spelar har token {steg.fingrar: spela} men regel-ok '', ark 0 och en öppen fråga ('Ingen har granskat'). U+10C9A8 böjs (vinka) har också en öppen fråga. 0 väntar:B7: planering/teckenko.md sprint 44 och test/symb |
| B41 | Regelgranskning en gång per regel | Klar | Pågår | 58 rader i data/lexikon/symboler.json har fortfarande fraga som börjar med 'Öppen fråga' (t.ex. attityd U+10C934–U+10C959, avgränsare U+10C97C/U+10C960, spelar, studs, flätas, klohanden, B40-raderna). test/regelok.test.j |
| C4 | Blinkning vid frasgräns | Att göra | Klar | motor/engine.js BLINK + blinkVid (naturliga blinkningar 3–5 s ur fast följd, alltid blink vid frasens slut); motor/render3d.js visa använder T.blinkVid(tl,t) och spaarBlinkNara mot dubbelblink. Tester: test/c4-blink.test |
| C5 | Axlar och överkropp | Att göra | Pågår | Motor klar: motor/engine.js KROPPLAGE (luta, vrid, ryck), byggKropp/kroppVid/kroppAxel, poseVid ger pose.S; validering i motor/validera.js; test/c5-kropp.test.js (K-0022, uttryckligen '(motor)'). Men motor/render3d.js _h |
| C6 | Kinder och läppar för storlek och sätt | Att göra | Klar | motor/engine.js MUNFORM: kinder (ki 1, uppblåsta), nya C6-former spända, spetsade, sammanpressade, tungspets, luftpust, insugna (ki -1); motor/render3d.js kindMarkering för uppblåsta och insugna kinder; docs/receptformat |
| C8 | Nekande huvudskakning | Att göra | Klar | motor/engine.js frasHuvud (skaka/nick över hela frasen, exporterad); meningsformatets huvudspann i motor/mening.js, data/meningar.json 'jag-dricka-inte-kaffe' har skaka fran 1 till 3. Tester: test/c8-nekande.test.js, tes |
| C9 | Känsloansikten | Att göra | Pågår | motor/engine.js KANSLA med glad, ledsen, arg, förvånad, trött, rädd (bryn+mun+huvud+ogon), validering i motor/validera.js; test/c9-kanslor.test.js (K-0045). Men inget i motor/qa.html eller app/ använder kansla (grep), så |
| D1 | Meningsformat i datat | Att göra | Klar | motor/mening.js (valideraMening, tidslinje med spår ansikte/huvud/blick över spann), data/meningar.json (16 meningar), docs/meningsformat.md. Test: test/d1-mening.test.js (K-0024). |
| D2 | Platser i rummet | Att göra | Klar | motor/mening.js stall/plats/referent med fel för okänd referent; pekhanden siktar via Tecken.platsPunkt; docs/meningsformat.md; data/meningar.json 'mamma-dar-hund-dar-mamma-bra'. Tester: test/d2-platser.test.js, test/d2- |
| D3 | Verb som rör sig mellan platser | Att göra | Pågår | Mekanismen finns: motor/mening.js riktade verb med fran/till-plats, docs/meningsformat.md, test/d3-verb.test.js (K-0050). Men enda exemplet är 'komma' (mamma-komma-hit); tecknen ge och fråga finns inte i data/tecken.json |
| D4 | Frågemeningar | Att göra | AI klar | data/meningar.json har 12 frågor (vad-namn-du, mamma-var, din-hund-var, dar-vem, din-chef-vem, du-ata-vad, du-hund-bra, du-kaffe-dricka, du-teckensprak-forsta, du-trott, du-horande, du-syskon) med sank+ihop resp. lyft öv |
| D6 | Rytm och pauser | Att göra | AI klar | motor/mening.js paus/slut med validering (MAXPAUS, MAXSLUT), docs/meningsformat.md, pauser i tre meningar i data/meningar.json. Tester: test/d6-rytm.test.js, test/d1-mening.test.js (K-0064). |
| D7 | Rollbyte, att känna igen | Att göra | Pågår | motor/mening.js rollbyte vrider kroppsspår och blick mot platsens sida; docs/meningsformat.md; data/meningar.json 'mamma-jag-trott'; test/d7-rollbyte.test.js (K-0069). Blicken ritas, men kroppsvridningen syns inte efters |
| F2 | Granskningsläge i appen med munnen för sig, rättning och omgranskning | Att göra | Pågår | app/granska.js (godkann, underkann med krav på kommentar, omgranskning bara av samma granskare, bedomMun, historik, slaIhop, exportera); app/granska.html (bläddra Nästa, helfigur + munnen i närbild, godkänn/underkänn, mu |
| N1 | Tyck till och svåraste tecknen | Att göra | Klar | app/tycktill.js (FRAGOR: forstaelse/tecknen, tecknare, svarighet, kommentar; validera, spara, las, delningstext) + app/tycktill.html; app/statistik.js (registrera, svarast, delningstext) anropas från app/spel.js (udda-fr |
| P4 | README | Att göra | Klar | README.md har rubrikerna Sorter, Trappan och kategorierna, Motorn, Recepten och Granskning; test/readme.test.js kontrollerar rubrikerna och att de relativa länkarna fungerar (K-0007). |
| P5 | Klassrumsläge | Att göra | AI klar | app/klassrum.js + app/klassrum.html (kategorival med kryssrutor och ?kat=, bläddra med knappar och piltangenter, dölj/visa ordet, storskärm), länkad från app/om.html, i app/sw.js. Tester: test/p5-klassrum.test.js, test/p |
| F8 | Feedback på tecken via tre prickar | Klar | Pågår | app/feedback.js + menyn med tre prickar och dialogen 'Tecknet ser fel ut' finns bara i app/plugg.html (rad 148, 196, 914-975: spara i localStorage, dela via navigator.share, reserv med nedladdning). Tester: test/feedback |
| G4 | Läget Stafett | Att göra | Klar | app/stafett.js plus test/g4-stafett.test.js (faser, turordning, poäng med 3 spelare); app/index.html <select id=lage> option stafett, visaStafettFas med 'Lägg ner mobilen' (rad 979-1018); app/sw.js precachar stafett.js;  |
| G9 | Dagens tecken på vinnarskärmen | Att göra | Klar | app/dagens.js (dagensTecken per datum); app/index.html #dagens på vinnarkortet med rubriken 'Dagens tecken – gör det tillsammans', duk, glosa och 'Visa tecknet igen' (rad 231-236); app/sw.js precachar dagens.js; test/g9- |
| G10 | Hemligt uppdrag | Att göra | Pågår | app/hemligt.js plus test/g10-hemligt.test.js (starta, dra, lyckat, avslöjat, ställning, minst 20 uppdrag, frö, gränsfall), K-0072 klar. K-0078 (koppla in i spelet) har status redo: app/index.html och app/sw.js nämner int |
| G11 | Viskleken | Att göra | Klar | app/viskleken.js plus test/g11-viskleken.test.js (2-8 spelare, alternativ, resultat); app/index.html option viskleken, #viskleken-rad, bara första spelaren ser tecknet (rad 1022-1050); app/sw.js precachar viskleken.js; t |
| H3 | Udda fågeln | Att göra | Klar | app/sorter.js uddaFageln och sorten 'udda' (handform, faller tillbaka på läge); test/h3-udda.test.js (tre av fyra delar handform, faller tillbaka på läge, null vid för få); test/h3-spel.test.js (valbar, A-D, rätt val ger |
| H4 | Sorter som ändrar visningen: Spegeln och Snabbare och snabbare | Pågår | Klar | app/sorter.js är ett gemensamt ramverk där varje sort har {id, namn, beskrivning, visning}, med spegeln (vänsterhänt eller vinkel 90) och snabbare (fart 0.25 som fördubblas, med tak); app/index.html <select id=sort>; tes |
| H8 | Vad säger tecknaren? | Att göra | Klar | app/vadsager.js plus test/h8-vadsager.test.js (fyra unika alternativ, felsvaren från andra meningar, rättning); sorten 'vadsager' i app/sorter.js; app/sw.js precachar vadsager.js, motor/mening.js och data/meningar.json;  |
| H9 | Fråga eller inte? | Att göra | Klar | app/fragaellerinte.js plus test/h9-fraga.test.js (frågeansikte eller neutralt ansikte, rättning ja/nej); sorten 'fragaellerinte' i app/sorter.js; app/sw.js precachar modulen; test/h9-spel.test.js (ja/nej-knappar, rätt ge |
| H10 | Pussla meningen | Att göra | Klar | app/pussla.js plus test/h10-pussla.test.js (blanda deterministiskt, kontrollera markerar fel platser); sorten 'pussla' i app/sorter.js; app/sw.js precachar modulen; test/h10-spel.test.js (rätt ordning med tangentbordet g |
| H12 | Svara i tecken | Att göra | Klar | app/svaraitecken.js plus test/h12-svara.test.js (svarare och domare roterar, poäng, ingen fråga två gånger i rad); sorten 'svaraitecken' i app/sorter.js ('svara ja eller nej med huvudet, nästa spelare dömer'); app/sw.js  |
| J3 | Lås upp kategorier och räkna tecken som sitter | Att göra | Klar | app/plugg.js antalSomSitter (låda 2+, grundkort, en gång per tecken) och oppnaKategorier (mer än hälften sitter, samma kortSitter-definition, K-0056 mot nivålåsning); app/plugg.html:569-611 #sitter-raknare uppdateras eft |
| K7 | Spelarens egen tecknare | Att göra | Pågår | app/egentecknare.js (skapa, validera, spara, las, forTur) och test/k7-egentecknare.test.js finns (K-0080 klar). Ingen referens till egentecknare i app/index.html eller app/sw.js; test/k7-spel.test.js saknas (K-0083 statu |
| I11 | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | Att göra | Pågår | motor/render3d.js TeckenRutnat (en WebGL-kontext, fyra visningsytor; test/i11-rutnat.test.js); app/plugg.js rutnatsAlternativ/loopTid/forstoringsKnappar/rutaVidPunkt/svarsMarkering/minskadRorelse/rutnatsListaStilla/riktn |
| L5 | Spara batteri | Att göra | Klar | app/ritpaus.js (behoverRita: dold eller stilla ger ingen ny bildruta). Används i ritslingan i app/index.html (rad 1534) och app/plugg.html (rad 380). Rutnätet i plugg och dagens tecken stoppas också när sidan är dold ell |
| L8 | Inställningar, med vänsterhänt spegling | Att göra | Pågår | app/installningar.js (fart, vansterhant, tecknare och ljud sparas i localStorage, och ljudet delar nyckel med ljud.js). Kontrollerna Vänsterhänt och Fart finns i app/index.html och app/plugg.html, och val.spegel används  |
| L9 | Uppdateringar utan att tappa framsteg | Att göra | Klar | app/plugg.js: tolkaSparat raderar inte okända kort, och uppdateraLador, vilandeKort och kandaKort finns. app/plugg.html rad 870. test/l9-uppdatering.test.js visar två saker: ett ändrat recept med samma id behåller låda o |

## Förslag som inte höll (statusen är oförändrad)

| ID | Före | Föreslaget | Granskarens invändning |
|---|---|---|---|
| E3 | AI klar | Klar | Uppgraderingen till Klar håller inte. 1) Ett pilottecken saknas: planering/teckenko.md räknar 22 gröna, och väntelistan har två parkerade (bil med regelfråga och döv med F1). förlåt räknas som grönt, men det finns inte i data/tecken.json, eftersom det faller på motorns kontroll för bruten handled. Det står inte heller som parkerat med lucka-kod i t |
| P1 | Att göra | AI klar | Namnet och ikonerna finns: manifest.webmanifest, app/ikoner/ikon.svg, ikon-maskable.svg, ikon-192.png och ikon-512.png. Men villkoret är att de inte ska likna andra appar. Inget i repot visar att det har kontrollerats: ingen sökning i appbutikerna, ingen dokumenterad jämförelse och ingen fråga till ägaren i manniska.md. En sådan genomgång av liknan |
| R10 | Pågår | Klar | Två villkor i Klart när är inte belagda. (1) Inga konsolfel: test/r10-lugn.test.js samlar bara pageerror i sida.konsolfel och lyssnar inte på console-händelser. Ingen fil i test/ registrerar on('console'), inte heller m6-axe, så console.error fångas inte någonstans. Det är AI-görbart att lägga till. (2) Villkoret säger uttryckligen att skärmbilden  |

## AI kan göra det här i molnet (20)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A9 | Pågår | Meningslistan med nivåkontroll | 44 meningar till (60 totalt), en nivå per mening och ett test som larmar när en mening innehåller tecken från en högre nivå. |
| E3 | AI klar | Batch 1 som pilot: räddning och samtal | Ingen mänsklig del står i Klart när. Möjligen återstår att mäta riktiga agenttokens, eftersom tokens nu är receptstorlek (JSON-längd/4). |
| B6 | Pågår | Fler handformer | Koppla tupp, flyg, mattRak och tumvinkel i symboler.json (kräver ingen dump). Ta fram handformerna på plats 26–30 i frekvensordning och lägga till dem (kräver lexikondumpen). Närbildskontroll med regel-ok för de cirka 15 vanliga formerna som saknar det, plus d |
| B11 | Att göra | Handalfabetet och sorten Bokstavera | Allt: handalfabetet som recept/data, bokstavering i jämn takt, sorten Bokstavera i spelet. Granskning av handalfabetet i närbild (M-038). |
| B33 | Pågår | Hakning, kors och flätas | Flätas behöver regel-ok: avgör frågan som teamets val efter en titt på kontaktarket (som i E16), eller bygg flätade fingrar i motorn. |
| B34 | Pågår | Fingrar som spelar, strör och vinkar under en förflyttning (handintern rörelseart) | Rendera spelar (och böjs) på ett kontaktark (regelark.mjs syntetisktRecept eller urvalets 5 tecken med spelar) och sätt regel-ok med datum, eller rätta token. |
| B41 | Pågår | Regelgranskning en gång per regel | Avgör de 58 öppna regelfrågorna: en titt per regel på ett renderat kontaktark (regelark.mjs, syntetisktRecept för regler utan tecken), sätt regel-ok med datum eller rätta. Skärp sedan testet till oppna = []. |
| C5 | Pågår | Axlar och överkropp | Koppla kroppsspåret till ritningen i render3d (luta/vrid överkroppen, flytta axlarna med pose.S) med test; därefter visuell kontroll. |
| D7 | Pågår | Rollbyte, att känna igen | Rita överkroppens vridning i render3d (beror på C5) så att rollbytet syns; sedan visuell kontroll. |
| F2 | Pågår | Granskningsläge i appen med munnen för sig, rättning och omgranskning | Sidan anropar aldrig Granska.omgranskning (bara godkann/underkann/bedomMun/exportera), så ett underkänt tecken kan inte skickas tillbaka till omgranskning i appen. Inget verktyg läser in delade granskningsfiler och skriver status och historik till data/granskn |
| P2 | Att göra | Demofilm | Göra filmen med app-demo-film som visar stafetten. |
| F8 | Pågår | Feedback på tecken via tre prickar | Menyn med tre prickar saknas i spelet (index.html/spel.js) och på QA-arket (motor/qa.html). Det finns inget Playwright-test av feedbackflödet på 390 px. Reserven 'kopiera' saknas, bara nedladdning finns. |
| G10 | Pågår | Hemligt uppdrag | Lägga in Hemligt uppdrag i lägesvalet i app/index.html med dolt uppdrag som visas efter tryck, precacha i app/sw.js och skriva test/g10-spel.test.js (K-0078) |
| H2 | Att göra | Bara munnen | Bygga sorten Bara munnen: kamera i närbild på munnen utan händer, registrerad i app/sorter.js och valbar i spelet, med tester |
| K7 | Pågår | Spelarens egen tecknare | Byggare i app/index.html, figuren används på spelarens tur, sparas efter omladdning, sw.js cachar modulen, Playwright-test test/k7-spel.test.js (K-0083). |
| I11 | Pågår | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | Inget test kontrollerar att ord-tecken-vyn (rutnät, A-D, Bekräfta) ryms på 390x844 utan scroll (i11-forstoring scrollar till #prickar). Tangentbordsvägen genom rutnätet är inte uttryckligen Playwright-testad. Därefter mätning av flyt på vanlig mobil. |
| K8 | Pågår | Sex återkommande personer med namn | Namnen används inte i exempel och meningar (inga träffar i data/meningar.json) eller i kategorin Pekningar och personer (data/omfang.json, data/tecken.json). H11:s slumpade nya tecknare (motor/utseende.js nastaTecknare, 'slump-<n>') är inte ändrad till en av d |
| L6 | Att göra | Datafiler per kategori | Dela tecken.json i en fil per kategori (verktyg/dela-tecken.mjs), lägga laddaKategori i motor/signs.js, uppdatera precachen och skriva testet |
| R10 | Pågår | Mikrointeraktioner, valfritt ljud och ikonerna på plats | Ägaren bekräftar statusen (M-020, M-030). Testet fångar bara pageerror, inte console.error. |
| M6 | Pågår | Hela sidan WCAG 2.2 AA-anpassad | Playwright installeras inte i CI (ci.yml kör bara npm ci, och playwright saknas i devDependencies), så axe-testerna hoppas över i CI. Kravet om CI är alltså inte uppfyllt. Det saknas axe för klassrum.html (K-0081 redo) och tangentbordstest för spelet och plugg |

## Kräver lexikondumpen (data/lexikon/lexicon-data.csv) (6)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A8 | Pågår | Regler för varianter | Välj och motivera variant (regel + varför) för de 130 tecknen utan variantfält, till exempel genom att köra om dem mot lexikondumpen. Sedan ska döva granskare tycka till. |
| A11 | Att göra | Svenskt ord och munbild per tecken | Synonymer som räknas som rätt, ett munsegment per tecken och stöd i spelets rättning. |
| E4 | Pågår | Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | Cirka 31 tecken till: mat +5, färger/beskrivande +2, hemma +9, resa +6, vardagsverb +15. En rad i produktionslogg.csv per E4-körning. |
| E5 | Pågår | Batch 3: frågor, ja och nej, känslor | Cirka 13 tecken till i frågor, ja och nej, och känslor, körda mot lexikondumpen som utkast med lex. |
| B12 | Pågår | Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | Sifferrecept 0–20, tiotal, hundra och tusen. Köra ordlistan för tid, dagar och siffror med npm run tecken och lägga in utkast och parkerade tecken (kräver lexikondumpen). Koppla in sorten Hur många? i spelet. |
| D3 | Pågår | Verb som rör sig mellan platser | Lägga in recept för ge, fråga (och hjälpa som riktat verb) och meningar där de går mellan platser, med test. |

## Kräver en människa (döva granskare, provspelare, kontakter) (16)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A2 | AI klar | Frekvenslista ur korpusen | Själva listan saknas. En människa ska verifiera källa och licens för korpuslistorna och sedan fylla data/frekvens.json med verktyget. |
| A3 | Att göra | Följ STS-LEX och byt till deras data | Vänta tills SU släpper STS-LEX och byt sedan till deras frekvens och ikonicitet. |
| A4 | Att göra | Gissbarhet per tecken | Provspelare utan STS sätter betyg 1–5 per tecken. Datafält och insamling saknas också. |
| A7 | AI klar | Limpaketet | Urvalet ska rangordnas mot korpusfrekvens när data/frekvens.json har verifierad data. Det hänger på A2:s mänskliga källkontroll. |
| C7 | AI klar | Frågeansikte | Kontroll mot källa och tecknare/döva granskare (F1). |
| C9 | Pågår | Känsloansikten | Visa de sex känsloansiktena i QA-arket (motor/qa.html) eller liknande så att de kan bedömas; sedan bedömning av människor att de går att läsa utan text (M-019). |
| D4 | AI klar | Frågemeningar | 'Rätt ansikte' vilar på C7:s frågeansikten som är ogranskade; granskning av döva/tecknare. ('var bor du' saknas, men det är bara ett exempel.) |
| D5 | Att göra | Ordföljd | Granskningsflöde för meningar (AI) och kontroll av ordföljden av tecknare. |
| D6 | AI klar | Rytm och pauser | Tecknare bedömer att pauser och längre slut ligger där en tecknare har dem (M-026). |
| D8 | Att göra | Alla meningar godkända | Granskningsläge för meningar (AI) och godkännande av varje mening av minst två granskare. |
| F1 | Att göra | Förankra hos döva och hitta granskare | Kontakta SDR eller lokal dövförening, få ja från 2-3 döva tecknare med arvode och tidsplan. |
| F6 | Att göra | Döva testar: läsbarhet och provspel | Eventuellt ett läsbarhetsläge utan facit som räknar andel rätt per tecken (AI-görbart). Därefter läsbarhetstest med döva tecknare (mål 9 av 10) och provspel med döva/teckenspråkiga. |
| N2 | Att göra | Provspel med kompisgäng | Tre sällskap ska spela en kväll var och svara i Tyck till. |
| N4 | Att göra | Mät inlärningen | Ta fram ett före/efter-test (AI-görbart) och genomföra det med nybörjare under tre kvällar. |
| O5 | Att göra | Tack till granskarna | Bygga en tacksektion med samtycke (AI-görbart) och fylla i namn när granskare finns och vill stå med. |
| J5 | Att göra | Justera svårigheten efter provspel | Samla provspelsdata (N2) och bygga regel/verktyg som flyttar tecken i data/omfang.json efter andel rätt per tecken. |

## Kräver fysiska mobiler (2)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| G2 | AI klar | Bomb som syns | Prova på fysisk mobil att vibrationen känns och att spelet går att spela helt tyst |
| L3 | Att göra | Mät på riktiga mobiler: bildfrekvens och byte av tecknare | Mäta fps på billig Android och äldre iPhone och bytestid på mellanklassmobil. Det går eventuellt att först bygga en mätsida med fps-räknare. |

## Kräver ett beslut av ägaren (4)

| ID | Status | Uppgift | Kvar |
|---|---|---|---|
| A1 | AI klar | Bestäm omfånget per nivå | Produktägaren bekräftar omfånget (status utkast). |
| P1 | Att göra | Namn och ikon | Att namn och ikon inte liknar andra appar är inte kontrollerat eller beslutat av ägaren. |
| P5 | AI klar | Klassrumsläge | Klassrumsläget visar bara tecken med status granskat/godkant (klassrum.js rad 31), och alla 215 tecken är utkast, så listan är tom i dag. Granskning krävs, eller ett beslut om att visa utkast med märke. |
| L8 | Pågår | Inställningar, med vänsterhänt spegling | Tecknaren som inställning är inte kopplad. Fältet tecknare i installningar.js används ingenstans, och det finns ingen kontroll för att välja tecknare. Enligt K3/K8 byts tecknaren vid varje fråga (bytTecknare i index.html), så valet kan krocka med det. |

## Klart när-texter som är inaktuella

Texten i backloggen är inte ändrad. Följande rader bör skrivas om:

- **E3**: Texten gäller pilot 1 (20 tecken), som misslyckades. Villkoren uppfylls nu i stället av omkörningen i E16 med 24 tecken. 'Uppmätta totala tokens' mäts som receptstorlek, eftersom ingen agent körs.
- **E5**: E5-ID:t verkar ha återanvänts för regelarbetet på pilottecknen (sprint 57–59). Status Klar motsvarar inte cirka 25 tecken i de tre kategorierna.
- **B6**: '(i dag 19)' stämmer inte längre: motorn har 35 former och alla 25 handformer över 200-gränsen har token.
- **B14**: 'K4 kan sedan stängas med ett närbildsark' är en följd för K4, inget villkor för B14.
- **B18**: 'Alla 6 recept' är inaktuellt: data/tecken.json har nu 215 recept, och testerna gäller alla.
- **B19**: '6 recept' och 'under 1 s för 6 × 10' är inaktuella: det är 215 recept nu, och tidstestet har en gräns per kontroll (10 ms, minst 3000 ms).
- **B20**: 'npm test håller sig under 3 s' håller inte längre: sviten har 1536 tester inklusive Playwright. '6 recept' är också inaktuellt.
- **B23**: 'Ingen fil i repot är större än 200 kB' stämmer inte bokstavligt (test/fixtur/tecken-snapshot.json 2,1 MB, planering/prognoslogg.csv 3,5 MB, motor/vendor/three.module.min.js 690 kB). Testet avgränsar till data/lexikon/; texten bör säga lexikondata.
- **B25**: rikt kontrolleras mot en fast lista över håll i testet, inte direkt mot Tecken.HALL. Det är en mindre avvikelse.
- **B26**: 'Ett ord med U+10C973 (spelar) parkeras som B7' är inaktuellt: sedan sprint 44 (B34) har spelar token steg.fingrar spela och ingen lucka B7.
- **B28**: Andelarna (100 % B18/B27, 80 % B19/B20) mäts bara mot lexikondumpen och står i teckenko.md/produktionslogg, inte i något test som går utan dumpen.
- **B31**: Hur många tecken som låstes upp enligt npm run tecken går inte att hitta i repot för B31 (bara i commitmeddelandet för sprint 35).
- **B32**: Etiketten B6 används inte längre (okända handformer ger B28 'okänd symbol'), så villkoret om högst 10 av de 300 vanligaste uppfylls bara trivialt. Det finns ingen mätning mot topp-300.
- **B35**: Inget tecken i urvalet använder studs, så studs är inte provat på riktiga tecken.
- **B36**: Ökningen från 0 till 92 % kommer från B36, B39–B42 och E16 tillsammans. B36:s egen andel loggas bara som en före/efter-rad i npm run tecken mot dumpen.
- **B37**: test/qa.test.js kontrollerar bara källkoden statiskt (regex) och renderar ingenting i testet.
- **C9**: M-019 hänvisar till motor/qa.html, men känslorna visas inte där.
- **G2**: Pulsen ligger inte längre i skärmens kant. R7 flyttade den till bombpillen (.puls .bombrad), och test/r7-spelvy.test.js kontrollerar att kantramen är borta. Texten i Klart när borde säga 'synlig puls på bomben'.
- **G6**: Se igen kostar en poäng (2->1), inte sekunder. Sekunder kostar det bara indirekt, eftersom bomben tickar under den långsamma uppspelningen. Klart när borde säga att det kostar poäng.
- **G11**: Bara ett enskilt tecken går runt bordet, inga meningar. Klart när säger 'tecken eller mening', så villkoret är ändå uppfyllt.
- **H4**: Snabbare och snabbare ökar inte 'tills någon svarar'. Farten stannar vid normal fart, och efter en uppspelning i fart 1 står tecknet still (ändrat medvetet i K-0059). Den strukna H5 säger att H4 också omfattar Ny tecknare, men det är H11 och klart separat.
- **H9**: I spelet tas en mening ur data/meningar.json och tecknas med eller utan frågeansikte. Klart när talar om 'samma tecken', men modulen klarar också ett enskilt tecken.
- **I3**: Funktionen finns inte längre i koden; I10 tog bort Teckna själv ur Pluggkort. Raden är historisk.
- **J3**: 'De flesta' är implementerat som mer än hälften (exakt hälften räcker inte); M-018 ber ägaren bekräfta men villkoren är uppfyllda.
- **K3**: Efter K8 väljs tecknaren i spel och plugg bland sex personer (nastaInomSex), inte bland de tio förvalen och slumpade; slumpen används bara som reserv om personer.js saknas. Testet 'minst fem på tio' prövar nastaTecknare, inte den väg som används nu.
- **K8**: Kopplingen till D1-D4 kan kräva nya meningar och teckennamn; M-002 är obesvarad.
- **L8**: Kravet att tecknaren ska sparas krockar med K3/K8, där tecknaren byts vid varje fråga. Det behöver klargöras vad en sparad tecknare ska betyda.
- **R6**: verktyg/shoot.py renderar bara motor/qa.html och tar inga skärmbilder av app-sidor. Skärmbilderna tas i stället av Playwright-testerna i test/.
- **R7**: Samma sak med verktyg/shoot.py: skriptet tar inga skärmbilder av app-sidor.
- **R8**: Samma sak med verktyg/shoot.py: skriptet tar inga skärmbilder av app-sidor.
- **R10**: Kravet att skärmbilden ska tas 'via verktyg/shoot.py' är inaktuellt. shoot.py renderar bara motorns qa.html, och skärmbilden mitt i blixten tas i stället av test/r10-lugn.test.js.
