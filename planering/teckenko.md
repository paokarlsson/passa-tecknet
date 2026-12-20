# Teckenkö (B30)

Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se), CC BY-NC-SA 4.0.
Maskinomvandlade recept. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.

Genererad av `npm run tecken` (verktyg/tecken.mjs) från lexicon-data.csv. Gröna tecken: 22.
Körtid: 434 ms (gräns 60 s).

## Inte gröna

Inga.

## Väntar (skickas inte till agenten)

- bil (02158): regelfråga, U+10C987: Öppen fråga (B40, sprint 48; token sprint 52): stämmer växelvis som receptfält (hander båda, vaxelvis, motfas) mot lexikonets transkription och film? Regeln är inte renderad eller granskad mot ett närbildsark än. (mätvärde: ej mätt)
- döv (09448): lucka F1, ingen transkription och ingen handform (mätvärde: ej mätt)

## Parkerade (lucka-kod)

| Lucka-kod | Orsak | Antal | Tecken |
| --- | --- | --- | --- |
| F1 | ingen transkription och ingen handform | 1 | döv |
| regelfråga | öppen regelfråga | 1 | bil |
| Summa |  | 2 |  |

## Fixvarv

Inga tecken till agenten (fixvarv 1 tomt)

## Pilotrapport (sprint 65, E4 Hemma, skola och jobb och Vardagsverb)

Körda med lex2recept och motorns kontroller (alla förvalda tecknare) mot den lokala lexikondumpen 2026-12-20.
Variant enligt A8 (tydlig-3d): första varianten som klarar kontrollerna. Munspår neutrala (teamets val
2026-12-20, kan ändras av produktägaren). Nya i spelet (ogranskade utkast med lexikonlänk):
- hemma-skola-jobb: arbeta (08062), bok (00610), säng (00730), penna (03378), bord (00664), papper (18801).
- vardagsverb: gå (04238), sova (20071), se (04104), komma (00281), köpa (00904), skriva (03410).
12 nya tecken, spelet har nu 77. komma och se i limpaketet har nu recept (gå har id ga där och väntar).

B6-formerna från sprint 64 är kopplade i symboler.json: W-handen U+10C930 (tre), D-handen U+10C9AB (D) och
böjda tupphanden U+10C92F (bojdTupp), med öppen fråga och tom forekomst tills regeln setts på ett närbildsark.

Parkerade (lucka-kod):
- hus (00696): okänd symbol U+10C96E (B28). dator (00304, 05190), lägenhet, springa: ofullständig rörelse (B28).
- skola (00617), hem (00498), kontor (03982), läsa (00277), kök: bruten handled eller huvudet (K-kontroll).
- lärare (01353), elev (02412): för långt (K-kontroll). stol, dörr: handen in i bålen.
- lektion (03018): modifikatorn nedåt (U+10C980) är en B39-rad med öppen fråga (regelfråga).
- student (01751): formbyte till flata handen syns inte i snapshotens formlista (regelfråga, som ny i sprint 64).
- Gröna reserver: tänka, sitta, stå, leka, titta, prata, vänta, laga, tvätta, ge, ta.

## Pilotrapport (sprint 64, E4 Djur, färger och beskrivande)

Körda med lex2recept och motorns kontroller (alla förvalda tecknare) mot den lokala lexikondumpen 2026-12-20.
Variant enligt A8 (tydlig-3d): första varianten som klarar kontrollerna. Munspår neutrala, attityd enligt
lexikonet (teamets val 2026-12-20, kan ändras av produktägaren). Nya i spelet (ogranskade utkast med lexikonlänk):
- djur (ny kategori): hund (20225), häst (04399), ko (03058), gris (01149), älg (00931), räv (00820), apa (20458), elefant (01374).
- färger: blå (07660), grön (00814), gul (03390), vit (02773), rosa (09007).
- beskrivande: stor (00607), liten (00604), gammal (00789), glad (05136).
17 nya tecken, spelet har nu 65.

Öppna frågor: rosa använder O-handen (U+10C946) och glad bröstet (U+10C913). Båda raderna hör till B39:s 14 extra
rader med öppen fråga och tom forekomst, så forekomst lämnades tom där; regeln ska ses på ett närbildsark.

Parkerade (lucka-kod):
- katt (00344), björn (05034), fågel (03275), anka (01240): kollisionskontrollen (handen in i bålen eller huvudet).
- mus (03635, 04443), lejon (01639), fågel (19356), apa (01539, 05890), räv (01770): bruten handled (K-kontroll).
- älg (05454): för snabbt (K-kontroll).
- får (03536), svart (00017): förs vänster (U+10C962) och bröstet är B39-rader med öppen fråga (regelfråga).
- ny (08479): handformen byts från N-handen till flata handen; snapshotens formlista ser inte bytet (regelfråga).
- höna, kanin, orm, uggla, fjäril och övriga varianter: lucka i lex2recept (28 varianter, mest B28 och B6).
- fisk finns redan (sprint 63).

## Pilotrapport (sprint 63, E4 Mat och fika)

Körda med lex2recept mot den lokala lexikondumpen 2026-12-20. Nya i spelet (ogranskade utkast med
lexikonlänk, kategorin mat-fika): te (05376), ost (02449), socker (03431), godis (02740),
tårta (03709), fisk (00234). Mat och fika har nu 11 tecken och spelet 48.

Parkerade (lucka-kod):
- äpple (01924): B28, ofullständig rörelse cirkel. Samma lucka för frukt (01923), korv (01515) och jos (00149).
- mjölk (02312), kaka (01512): grön i lex2recept men kontrollen ger bruten handled (K-kontroll, handled > 70°).
- smör (05228), choklad (00821): grön i lex2recept men kollisionskontrollen ger handen in i bålen respektive huvudet.
- mat (01266/05565), smörgås (00481): inte valda, nästan samma utförande som äta respektive smör (risk för förväxling i spelet).
- äta, dricka: finns redan i spelet sedan piloten.

## Pilotrapport (sprint 51, pilot 2: B42 och E16)

Uppdaterat i sprint 79 (E4), 2026-12-20: fyra nya tecken i Pekningar och personer (från 17 till 21), körda mot lexikondumpen med samma kedja som npm run tecken (lex2recept, valideraRecept, kontrolleraTecken och bildkontrollen för alla förvalda tecknare, 0 fel): människa (07606), vuxen (00253), alla (07844) och där (04726). De ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk till teckensprakslexikon.su.se, SU, CC BY-NC-SA 4.0), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json. Varianten är den första i lexikonets ordning som klarar kontrollerna (tydlig-3d enligt docs/varianter.md, teamets val 2026-12-20, kan ändras av produktägaren); för människa och alla har de tidigare varianterna (02575, 09859 respektive 03460, 03473) lucka i lex2recept. Bortvalda: baby (00573, samma betydelse som bebis), man (tvetydigt) och kamrat (01476, nära vän). Föll på kroppskontrollen: polis, läkare, lärare, ungdom, dig, honom, här (utanför bild) och min (genom bålen). Munspåren är neutrala. B24 (attityd): lexikonets attityd, teamets val 2026-12-20, kan ändras av produktägaren (inte jämförd mot lexikonets film i den här sprinten). Bara de fyra lexikonraderna lades till i data/lexikon/urval.csv, och rörelseradernas förekomst i data/lexikon/symboler.json (och listan i test/symboler.test.js) följer urvalet. Resa och väder behövdes inte som reserv. Test: test/e4-pekningar-sprint79.test.js. Ingen ny rad i planering/produktionslogg.csv: ingen fixvarvskörning gjordes, och pilottestet kräver att sista raden är ett fixvarv.

Uppdaterat i sprint 78 (E4), 2026-12-20: fem nya tecken i Pekningar och personer (från 12 till 17 av 20), körda mot lexikondumpen med samma kedja som npm run tecken (lex2recept, valideraRecept, kontrolleraTecken och bildkontrollen för alla förvalda tecknare, 0 fel): vän (01477), granne (02899), kille (05831), herre (06865) och man (05036, glosan make, ämne Familj). De ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk till teckensprakslexikon.su.se, SU, CC BY-NC-SA 4.0), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json. Varianten är den första som klarar kontrollerna (tydlig-3d enligt docs/varianter.md, teamets val 2026-12-20, kan ändras av produktägaren). Bytta enligt A8 för förväxlingsrisk i snapshot-testet (samma rörelse som ett befintligt ord): kompis (02531, som kollega), tant (02648, som blå) och gubbe (01935, som mormor). Föll på kroppskontrollen: pojke (05903, utanför bild), flicka (05777), kvinna (01106), tjej (05988) och dam (01104) (bruten handled) och gäst (00200, genom huvudet). Väntar på luckor: han (00479, B28), hon (05389, B28), döv (09448, F1) och folk (02574, B36). Munspåren är neutrala. B24 (attityd): lexikonets attityd, teamets val 2026-12-20, kan ändras av produktägaren (inte jämförd mot lexikonets film i den här sprinten). Bara de fem lexikonraderna lades till i data/lexikon/urval.csv, och rörelseradernas förekomst i data/lexikon/symboler.json (och listan i test/symboler.test.js) följer urvalet. Resa och väder behövdes inte som reserv. Test: test/e4-pekningar-sprint78.test.js. Ingen ny rad i planering/produktionslogg.csv: ingen fixvarvskörning gjordes, och pilottestet kräver att sista raden är ett fixvarv.

Uppdaterat i sprint 62 (E4), 2026-12-20: jag (02798) är grön via en ny regel i lex2recept för pekning mot den egna kroppen: ett inåtriktat pekfinger vid bålen som förs inåt till kontakt börjar 0,12 m framför bröstet (startkontakt med lyft) och tar kontakt med bröstet med lyftet 0,04 m, och pekfingret pekar inåt och lite mot kroppens mitt (rikt in, in, vänster; speglas för vänsterhanden), så att handleden är rak. 0 fel i kontrolleraTecken för alla förvalda tecknare. Regeln för fram och tillbaka (token steg.tur i symboler.json för i sidled U+10C964, i djupled U+10C965 och i höjdled U+10C968): handen förs åt tokenens håll och tillbaka, ett par gånger. Regelfrågorna för U+10C964, U+10C965 och U+10C984 (inåt) är avgjorda (regel-ok 2026-12-20, teamets val, kan ändras av produktägaren). Enhetstester ligger i test/lex2recept.test.js. Körda mot lexikondumpen med samma kedja som npm run tecken (lex2recept, valideraRecept, kontrolleraTecken för alla förvalda tecknare): bror, syster, mormor, farfar, familj, bröd, mjölk, vatten, fika och glass. Nio blev gröna och ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk till teckensprakslexikon.su.se, SU, CC BY-NC-SA 4.0), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json: Familj: bror (03563), syster (03513), mormor (01938), farfar (01939), familj (20361); Mat och fika: bröd (24114), vatten (05627), fika (04538), glass (19918); jag (02798) i Pekningar och personer. Varianten är den första som klarar kontrollerna (tydlig-3d enligt docs/varianter.md, teamets val 2026-12-20, kan ändras av produktägaren), utom farfar: den första gröna varianten (01932) är samma tecken som mormor (01938), så farfar fick 01939 för att spelet inte ska visa två ord med samma tecken (A8: en variant per tecken som inte blandas ihop). Munspåren är neutrala. B24 (attityd): lexikonets attityd för alla tio utom jag, där pekningsregeln vinklar pekfingret mot kroppens mitt; teamets val 2026-12-20, kan ändras av produktägaren (inte jämförd mot lexikonets film i den här sprinten). Bara de tio lexikonraderna lades till i data/lexikon/urval.csv, och rörelseradernas förekomst följer urvalet.

Parkerad (sprint 62): mjölk. Lucka B42 för 02184 (klohänder förs ned växelvis samtidigt som de förändras, upprepas) och 07492 (växelvis upp och ner, samma rörelse som bil som väntar på regelfrågan om växelvis), lucka F1 för 09823 (ingen transkription), och 02312 är bruten handled (100-103°, tumhanden förs nedåt med kontakt med kinden) för alla förvalda tecknare. Spelet har 42 tecken. Tokens (receptens storlek, JSON-tecken delat med 4, maskinomvandlat utan agent) för de 42 recepten med lex-nummer: 3334, se sista raden i planering/produktionslogg.csv.

Uppdaterat i sprint 61 (E4), 2026-12-20: regelfrågorna för de korta rörelserna är avgjorda i lex2recept och data/lexikon/symboler.json (regel-ok 2026-12-20, teamets val, kan ändras av produktägaren): 'förs kort framåt' (U+10C975) och 'förs kort nedåt' (U+10C978) har token steg.langd 0,06 och blir ett för-steg på 0,06 m och 0,3 s, samma längd som halva för-rörelsen från sprint 58. Bågen (U+10C96F) avgjordes också: omvandlarens båge (0,12 m, 0,4 s i neutralrummet) klarar kontrollerna för vi. Enhetstest per regel med lexikonraden som fixtur ligger i test/lex2recept.test.js (du 02817 och din 00275 för förs kort framåt, barn 06020 för förs kort nedåt, vi 05491 för bågen). Fyra nya tecken klarar valideraRecept och kontrolleraTecken med 0 fel för alla förvalda tecknare och ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk till teckensprakslexikon.su.se, SU, CC BY-NC-SA 4.0), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json: du (02817), din (00275) och vi (05491) i Pekningar och personer och barn (00257) i Familj. barn 00257 ('förs åt höger med korta upprepade nedåtrörelser') är en sammansatt rörelse där höger och ned ligger i samma upprepade för-steg; längden kommer från den första symbolen (0,12 m). Bara de fyra lexikonraderna lades till i data/lexikon/urval.csv, och rörelseradernas förekomst följer urvalet. Varianten är den första varianten som klarar kontrollerna (tydlig-3d enligt docs/varianter.md, teamets val 2026-12-20, kan ändras av produktägaren). Munspåren är neutrala. B24 (attityd): neutral attityd för alla fyra, teamets val 2026-12-20, kan ändras av produktägaren (inte jämförd mot lexikonets film i den här sprinten). Parkerad: jag (02798). Tecknet börjar i ett läge vid bröstet utan startkontakt och förs inåt till kontakt, så regeln för hakan och bålen (lyft av startkontakten) gäller inte. Ett prov med startläget flyttat 0,12-0,22 m framåt och kontakten lyft 0,06-0,1 m gav fortfarande 11-53 mm in i bålen och bruten handled (52-64°, inåtriktat pekfinger) för de förvalda tecknarna. jag behöver en egen regel för pekning mot den egna kroppen (handleden) och tas upp i sprint 62. Spelet har 32 tecken. Tokens (receptens storlek, JSON-tecken delat med 4, maskinomvandlat utan agent) för de 31 gröna recepten med lex-nummer: 2509, se sista raden i planering/produktionslogg.csv.

Uppdaterat i sprint 60 (E4, första halvan av batch 2: pekningar och personer), 2026-12-20: sex tecken togs fram med lex2recept och validering mot lexikondumpen (samma kedja som npm run tecken) och klarar valideraRecept och motorns kontroller (räckvidd, handled, fart, kollision och bild) med 0 fel för alla förvalda tecknare: ni (15855), de (15606), själv (02365), person (00594), mamma (00188) och pappa (02557). De ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk till teckensprakslexikon.su.se, SU, CC BY-NC-SA 4.0), post i data/granskning.json (utkast, ogranskad) och kategorin Pekningar och personer i data/omfang.json. Bara deras lexikonrader lades till i data/lexikon/urval.csv, och rörelseradernas förekomst i data/lexikon/symboler.json följer urvalet. Varianten är den första varianten som klarar kontrollerna (regel tydlig-3d enligt docs/varianter.md, teamets val 2026-12-20, kan ändras av produktägaren). Munspåren är neutrala. B24 (attityd): neutral attityd för alla sex, teamets val 2026-12-20, kan ändras av produktägaren (inte jämförd mot lexikonets film i den här sprinten). Togs bort efter kontrollerna: jag (02798, handen går 73 till 94 mm in i bålen vid kontakten med bröstet) och pojke (05903, utanför bild för tecknaren Tage). Väntar på öppna regelfrågor (B39) och lades inte in: du (02817) och din (00275) på U+10C975 (förs kort framåt), vi (05491) på U+10C96F (båge) och barn (00257) på U+10C978 (förs kort nedåt). Gav lucka eller fel: han och hon (B28, F1), man (F1 i en variant, tvetydigt ord), kvinna och flicka (bruten handled), vän (för långt, bruten handled). Ingen enskild regelfråga stoppade fler än 2 tecken (förs kort framåt stoppar 2), så lex2recept ändrades inte. Spelet har 28 tecken.

Uppdaterat i sprint 59 (E5), 2026-12-20: lex2recept har två nya regler mot motorns kontroller (verktyg/lex2recept.mjs, enhetstest per regel i test/lex2recept.test.js med lexikonraden som fixtur): en startkontakt mot örat eller tinningen (sidhuvudet) lyfts 0,09 m utåt i sidled och framåt (lyft med lyftHall höger och fram, minst 0,05 m från huvudytan; hakans och bålens 0,04 m räckte inte, pekfingret gick 79 mm in i huvudet), och ett tecken som börjar i ett läge utan kontakt vid pannan eller hjässan och sedan förs uppåt eller vrids får startläget sänkt med 0,08 m plus uppåtrörelsens amplitud och flyttat 0,04 m framåt, så att handen plus rörelsen håller sig inom bildrutan (förstå låg 99 mm över rutan). hörande (02664) och förstå (02570) klarar nu valideraRecept och kontrolleraTecken med 0 fel för alla förvalda tecknare och ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json (hörande i Pekningar och personer, förstå i Räddning). Munspåren är neutrala. Spelet har 22 tecken: 22 av 24 pilottecken ligger i spelet (21 gröna och bil, som väntar på regelfrågan för växelvis). Kvar utanför spelet: döv (F1) och förlåt. förlåt (10053) är grönt i omvandlaren men läggs inte in: bruten handled (ca 67 mm över gränsen) vid kontakten ovanpå den passiva handen. Tokens för de 21 gröna recepten i spelet: 1790 (tokens_per_tecken 1790/22 = 81), se sista raden i planering/produktionslogg.csv.

Uppdaterat i sprint 58 (E5), 2026-12-20: lex2recept har fyra nya regler mot motorns kontroller (verktyg/lex2recept.mjs, enhetstest per regel i test/lex2recept.test.js): en för-rörelse direkt före vrid eller slå kortas till halva längden (0,06 m) så att handleden inte bryts, en kontakt i ett senare segment får tiden 0,45 s så att farten håller sig under 2,2 m/s, en kontakt utan eget läge i ett senare segment går till föregående segments läge (mot den passiva handen 'andra', inte i neutralrummet), ett upprepat formbyte får 0,4 s per byte, och en startkontakt mot hakan eller bålen lyfts 0,04 m framåt (motorns lyft) så att handen slutar vid ytan. teckenspråk (05382) och vem (00123) klarar nu valideraRecept och kontrolleraTecken med 0 fel för alla förvalda tecknare och ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json (teckenspråk i Räddning, vem i Frågor). Munspåren är neutrala. Spelet har 20 tecken. Faller fortfarande: förlåt (10053, bruten handled vid kontakten ovanpå den passiva handen och genom bålen i för ned från kinden), hörande (02664, pekfingret går in i huvudet vid örat, lyft under 0,1 m räcker inte) och förstå (02570, utanför bild). Tokens för de 19 gröna recepten i spelet: 1660 (tokens_per_tecken 1660/22 = 75), se sista raden i planering/produktionslogg.csv.

Uppdaterat i sprint 57 (E5), 2026-12-20: lex2recept ger inte längre startläget 'andra' utan kontakt. Tvåhandstecken utan startkontakt börjar i neutralrummet (lage neutralmitt, där den passiva handen står), och tvåhandstecken med startkontakt börjar i kontakt mot 'andra'. hjälp (19924), inte (00646) och vad (00644) klarar nu valideraRecept och motorns kontroller (0 fel i kontrolleraTecken) och ligger i data/tecken.json som ogranskade utkast med lex-nummer (lexikonlänk), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json (hjälp i Räddning, vad i Frågor, inte i Ja och nej; inte i limpaketet har nu recept). Spelet har 18 tecken. teckenspråk (05382) börjar nu också i neutralrummet men faller fortfarande på kontrollerna (bruten handled och för snabbt i vrid-steget) och läggs inte in. förlåt, hörande, vem och förstå faller som förut (bruten handled, kollision, bildkontroll) och tas med handrättning i sprint 58. Tokens för de 17 gröna recepten i spelet: 1475 (tokens_per_tecken 1475/22 = 67), se sista raden i planering/produktionslogg.csv.

Uppdaterat i sprint 53 (E16), 2026-12-20: pilotens gröna recept lades in i data/tecken.json med `LEXIKON_DUMP=<scratchpad>/lexikon/lexicon-data.csv node verktyg/pilot-till-tecken.mjs --skriv`. Nu ligger 15 av 24 pilottecken i spelet som ogranskade utkast med lex-nummer (lexikonlänk), post i data/granskning.json (utkast, ogranskad) och kategori i data/omfang.json: hej, tack, bil, äta, dricka, kaffe (sedan tidigare) och 9 nya, igen, ja, nej, långsam, namn, bra, varsågod, hejdå och var. 14 av dem är gröna (bil väntar på regelfrågan för växelvis). Inlagda nya: 9. 8 gröna recept togs bort igen eftersom de inte klarar motorns kontroller: hjälp, inte, vad och teckenspråk (start med läget 'andra' finns inte i motorn), förlåt (bruten handled och för snabbt), hörande och vem (handen går in i huvudet eller bålen) och förstå (bildkontrollen). De ska rättas i lex2recept eller för hand innan de läggs in. Tokens (receptens storlek, maskinomvandlat utan agent) för de 14 gröna recepten i spelet: 1203 (loggens tokens_per_tecken är 1203/22 = 55, som i loggens regel tokens delat med gröna; per inlagt grönt tecken 86), se sista raden i planering/produktionslogg.csv. Munspåren är neutrala (inget mun-fält) i de nya recepten. Tre spel-tester och laddartestet byggde på ett fast antal tecken och skrivs nu som regler.

Körd 2026-12-20 med `LEXIKON_DUMP=<scratchpad>/lexikon/lexicon-data.csv node verktyg/tecken.mjs` mot den riktiga lexikondumpen. Gröna pilottecken: 22 av 24. Alla är ogranskade utkast (maskinomvandlade utan AI, tokens 0) tills döva granskare godkänt dem.

B42: bil (02158, växelvis) blir ett tvåhandsrecept i motfas (hander båda, vaxelvis). förlåt (10053) läser den passiva handen i segment 2 som en stilla vänsterhand. döv (09448) har kvar lucka F1. bil väntar bara på regelfrågan för växelvis (U+10C987), som har kvar lucka B42 i symboltabellen eftersom regel-ok kräver token.

E16: 32 regler som parkerade pilottecknen fick regel-ok 2026-12-20 (teamets val, kan ändras av produktägaren) efter en titt var på kontaktarken regelark-01.jpg och regelark-02.jpg. 0 rättades. 12 regler var renderade på arket. 20 regler hade ingen rendering (inget tecken i data/tecken.json), så för dem jämförde titten bara token med symbolens namn. De ska granskas mot ett renderat ark. De 32 tittarna räknas in i regel-tittar i produktionsloggen (18 blev 50).

## Pilotrapport (sprint 40)

Pilot E3, körd 2026-12-20 med `LEXIKON_DUMP=<scratchpad>/lexikon/lexicon-data.csv npm run tecken` mot den riktiga lexikondumpen (inte fixturen). Körtid: 318 ms i verktyget, 0,44 s väggklocka.

| Mått | Antal |
| --- | --- |
| Tecken totalt (urval.csv) | 24 |
| Gröna utan AI | 0 |
| Inte gröna och inte väntande (skickas till agenten) | 0 |
| Skickade till receptagenten | 0 |
| Gröna efter agentvarvet | 0 |
| Väntar (skickas aldrig) | 24 |
| Nya tecken i data/tecken.json | 0 |

Inget tecken var inte grönt utan att vänta, så inget agentanrop gjordes och inga tokens användes. Produktionsloggens pilotrad är `2026-12-20;24;0;24;0;6;0` (tokens 0). Verktyget loggar inte en rad som är identisk med den senaste, så pilotraden sammanfaller med den sista raden i planering/produktionslogg.csv. Inga tecken lades in i data/tecken.json och data/granskning.json är oförändrad.

### Antal tecken per lucka-kod

| Lucka-kod | Orsak | Antal | Tecken |
| --- | --- | --- | --- |
| B28 | okänd symbol | 13 | bil, bra, förlåt, hejdå, hjälp, hörande, igen, inte, ja, teckenspråk, vad, vem, äta |
| B28 | rörelsen slå | 5 | dricka, långsam, nej, var, varsågod |
| B28 | rörelsen vrid | 1 | förstå |
| B28 | ingen handform | 1 | döv |
| B9 | bredvid (vid sidan av) | 1 | hej |
| regelfråga | handform mot regelark-01.jpg ogranskad | 3 | kaffe (U+10C926), namn (U+10C922), tack (U+10C94A) |
| Summa |  | 24 |  |

Per kod: B28 20, B9 1, regelfråga 3.

Uppdaterat i sprint 43 (B33), 2026-12-20: tabellen per lucka-kod följer den nya väntelistan. Piloten hade B33 2 (hjälp, inte) och B10 1 (kaffe). Sedan kors och ovanpå fick token väntar hjälp på B28 (okänd symbol U+10C934), inte på B35 (divergerar) och kaffe på en regelfråga för handformen.

Uppdaterat i sprint 44 (B7, B35), 2026-12-20: inte och vad fick token för divergerar och konvergerar och väntar nu på B28 (okänd symbol U+10C934) i stället för B35. 0 tecken väntar på B35 eller B7.

B28:s okända symboler är 7 olika: U+10C97C (4 tecken: hörande, teckenspråk, vem, äta), U+10C934 (4 tecken sedan sprint 44: hjälp, igen, inte, vad), U+10C954, U+10C92C, U+10C960, U+10C923 och U+10C924 (1 tecken var). U+10C97C och rörelsen slå (5 tecken) ger störst utdelning för planeraren.

Under piloten såg luckorna B10 (kaffe) och B33 (hjälp, inte) föråldrade ut, eftersom motorn redan hade stöd för ovanpå och korskontakt. Symboltabellen var låst under piloten. I sprint 43 (B33) fick kors, hakning, flätas och ovanpå token i data/lexikon/symboler.json, så 0 tecken väntar på B10 eller B33.

Obs: `npm run tecken` (verktyg/tecken.mjs) skriver om teckenko.md, men sedan sprint 41 förs det här avsnittet (från '## Pilotrapport' till nästa '## ') över oförändrat.

Uppdaterat i sprint 44 (B7, B35), 2026-12-20: spelar (U+10C973) fick token steg.fingrar spela, och divergerar (U+10C979), konvergerar (U+10C985) och studs (U+10C9B6) fick token steg.tvahand divergera, konvergera och studs. Ingen av dem har lucka B7 eller B35 längre. Körningen med den riktiga lexikondumpen ger 0 tecken med väntar:B7 och 0 tecken med väntar:B35 (före: B7 0, B35 2). Låsta upp från B7/B35: 2 tecken (inte, vad), men de blir inte gröna än: båda väntar nu på B28 (okänd symbol U+10C934). Gröna tecken: 0 före och 0 efter. Inget tecken i urvalet använder spelar eller studs i dag. Tokenvärdena är ogranskade, se öppna frågor (fraga) i data/lexikon/symboler.json.

## Pilotrapport (sprint 66, E4 Resa och väder, Vardagsverb, Familj, Djur och Beskrivande)

Körda med lex2recept och motorns kontroller (alla förvalda tecknare, kollision och bild) mot den lokala
lexikondumpen 2026-12-20. Variant enligt A8 (tydlig-3d): första varianten i lexikonets ordning som klarar
kontrollerna. Munspår neutrala (teamets val 2026-12-20, kan ändras av produktägaren). 16 nya i spelet
(ogranskade utkast med lexikonlänk), spelet har nu 93:
- resa-vader: resa (04403), buss (01176), tåg (04408), regn (01720), snö (01930), cykel (11733).
- vardagsverb: tänka (02584), sitta (08200), leka (01092).
- familj: farbror (10020), faster (02091), barnbarn (04647). djur: get (01382), myra (05101).
- beskrivande: kort (01121), lång (01115).

Gröna i e4.mjs men stoppade av hela kontrollen (bruten handled, för snabbt, kollision eller bild):
flygplan, flyg, sol (01189, 02542), stå (03035, 04218), sitta 04009, väder (bild), varg, mus, ekorre, lejon,
katt, fågel, björn, anka, morfar, farmor, moster, son, dotter, gift, ung, kall, varm.
ny (08479): formbyte till flata handen syns inte i snapshotens formlista (regelfråga, som student).
Parkerade: båt, stad, moln, sommar, springa, hus (lucka eller fel i kontrollerna).
Gröna reserver: titta, prata, vänta, laga, tvätta, ge, ta, läsa (00277), åka, vind, resväska, karta, hotell, semester, vinter.

Sprint 71 (E4 Familj), 2026-12-20: 9 nya i Familj (ogranskade utkast med lexikonlänk, variant enligt A8 tydlig-3d,
neutrala munspår): morbror (00929), syskon (03564), bebis (00573), fru (04582), svärfar (05350), adoptera (01665),
gravid (08575), änka (02386), skild (05948). Familj har nu 18 tecken.
Bortvalda: farmor och morfar (samma recept som mormor), man (nästan samma som fru), moster (00176) och tvilling
(förväxlingsvarning mot god och dålig). Stoppade av kontrollerna: son, dotter, gift, föräldrar, svärmor, styvmor,
pojke, flicka, tjej, brorson, systerdotter, pensionär, fosterbarn. Lucka: kusin och släkt (B42), sambo, pojkvän och
flickvän (B36).

## Pilotrapport (sprint 72, E4 Känslor)

Avgränsarfelet (E4, sprint 72): avgränsarraden U+10C97C i data/lexikon/symboler.json har en öppen fråga och
fick forekomst ifylld, så `npm run tecken` parkerade 9 gröna pilottecken som regelfråga (13 gröna i stället för 22).
Rättat i verktyg/tecken.mjs: oppnaFragor hoppar över avgränsarrader (token avgr), eftersom B36 redan delar
transkriptionen i segment där. I verktyg/lex2recept.mjs gäller standardavgränsarna U+10C97C och U+10C960 nu alltid
(union med symboler.json:s avgr-rader). Test i test/lex2recept.test.js. Körningen ger åter 22 gröna.

Körda med lex2recept och motorns kontroller mot den lokala lexikondumpen 2026-12-20. Variant enligt A8 (tydlig-3d):
första varianten i lexikonets ordning som klarar kontrollerna. Munspår neutrala (teamets val 2026-12-20, kan ändras
av produktägaren). 6 nya i Känslor (ogranskade utkast med lexikonlänk), data/tecken.json har nu 170 tecken:
arg (01670), rädd (03447), trött (00966), stolt (02644), nervös (01072), kär (00863).
Stoppad av hela kontrollen: besviken (00740), för snabbt (handfart ca 2,2 vid 1,4 s för alla tecknare).
Känslor var tom (0 tecken) och var den E4-kategori där mest återstod; glad och sur finns redan i spelet.
Parkerade: ledsen (00185) och lycklig (03214) lucka B28 (ofullständig rörelse cirkel), lugn (00081) lucka B28
(okänd symbol U+10C96E), avundsjuk (00216) lucka B28 (okänd symbol U+10C918), orolig (01655) lucka B42 (växelvis med kontakt).
Gröna reserver: förvånad (00854), älska (04971), blyg (01079), uttråkad (04193).

## Sprint 73 (E4 Hemma, skola och jobb + Resa och väder), 2026-12-20

Körda med lex2recept, valideraRecept och kontrolleraTecken/bild för alla förvalda tecknare mot den lokala
lexikondumpen. Variant enligt A8 (tydlig-3d): första varianten i lexikonets ordning som klarar kontrollerna.
Munspår neutrala. B24 (attityd) följer lexikonets attityd (teamets val 2026-12-20, kan ändras av produktägaren).
15 nya ogranskade utkast med lexikonlänk, data/tecken.json har nu 185 tecken.
- hemma-skola-jobb (nu 18): lön (04560), rektor (01977), hiss (04856).
- resa-vader (nu 28, recept förberedda av spår 2 och kontrollerade igen här): vind (02317), pass (02047),
  måne (05667), stjärna (03195), land (00416), ö (08947), tunnelbana (03456), taxi (00001), utomlands (12118),
  bro (03756), åka (04036), kust (00272).
Bortvalda trots gröna: tavla (03152, samma rörelse som papper) och golv (12253, samma rörelse som bord), båda
förväxlingsvarning i snapshoten; jobb (04919, nästan samma recept som arbeta 08062).
Stoppade av hela kontrollen: skola (bruten handled), lärare (för långt, bruten handled), lampa (bruten handled,
genom huvudet), elev (för långt), stol (genom bålen), kök (genom huvudet, bruten handled), kontor (bruten handled),
dörr 11721 och kudde 00052 (genom bålen), telefon 04490/20323 och toalett 04074 (genom huvudet), soffa 15815
(bruten handled), klass 05660 (kontaktfel), matte, läsa, tak. Lucka B28 eller F1: dator, hus, rum, trappa,
tvättmaskin, spis. Spår 2 stoppade flyg, storm, kall och varm.
Gröna reserver i Hemma, skola och jobb: svenska (02924), sudd (03859), fåtölj (03738), disk (13256), täcke (01321).

**Testarens rättelse (sprint 73):** vind (02317, vinden i huset), ö (08947, bokstaven Ö) och pass (02047, okänt ämne) togs bort eftersom betydelsen var fel eller oklar (spår 2:s ta_bort-lista). taxi (00001) togs också bort eftersom handen gick in i hatten i K4-testet. Resa och väder fick därmed 8 nya tecken: måne, stjärna, land, tunnelbana, utomlands, bro, åka och kust.
