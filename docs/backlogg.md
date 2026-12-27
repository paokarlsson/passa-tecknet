# Backlogg

Allt som behövs för ett nybörjarspel med några hundra tecken i kategorier och meningar. Samma lista finns i `backlogg.csv` (semikolonseparerad) för import i kalkylark.

137 uppgifter. Fas: 1 Grund, 2 Prototyp, 3 Innehåll, 4 Provspel, 5 Lansering. Storlek: S ≤ 1 dag, M 2–5 dagar, L 1–2 veckor.



## Prioritetsordning: störst effekt först

De öppna uppgifterna i den ordning de ska göras. Samma ordning gäller raderna i `backlogg.csv`, och tåget planerar efter den. Föreslagen av Claude 2026-12-21 på produktägarens begäran; flytta en rad här och i backlogg.csv för att ändra prioriteten. Status står i tabellerna per epos nedan.

| # | ID | Uppgift | Varför här |
|---|---|---|---|
| 1 | F1 | Förankra hos döva och hitta granskare | Låser upp all granskning: C7, D4, D6, D8, F6, O5 och varianterna väntar på döva granskare |
| 2 | N2 | Provspel med kompisgäng | Första riktiga beviset att spelet fungerar som partyspel; allt som behövs för en kväll finns |
| 3 | L3 | Mät på riktiga mobiler: bildfrekvens och byte av tecknare | Risk för hela produkten: 3D-motorn måste klara 30 bilder/s på billiga mobiler |
| 4 | A1 | Bestäm omfånget per nivå | Snabbt beslut av ägaren som låser omfånget (300 tecken, 60 meningar) |
| 5 | B11 | Handalfabetet och sorten Bokstavera | Handalfabetet ger en ny Måste-sort och bokstavering av namn; ligger redan i kön |
| 6 | E4 | Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | Fler tecken i åtta kategorier ger mer att spela; cirka 31 tecken kvar (lexikondump) |
| 7 | A11 | Svenskt ord och munbild per tecken | Synonymer som räknas som rätt svar gör spelet rättvisare (delvis lexikondump) |
| 9 | B12 | Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | Siffror och tid: vanliga tecken och sorten Hur många? (delvis lexikondump) |
| 10 | E5 | Batch 3: frågor, ja och nej, känslor | Frågor, ja och nej och känslor: cirka 13 tecken kvar (lexikondump) |
| 11 | F8 | Feedback på tecken via tre prickar | Felrapport via tre prickar i spelet samlar in fel från provspelen |
| 12 | F2 | Granskningsläge i appen med munnen för sig, rättning och omgranskning | Granskningsläget behöver omgranskning innan granskarna kommer igång |
| 13 | M6 | Hela sidan WCAG 2.2 AA-anpassad | Måste: tillgänglighetstesterna körs inte i CI än |
| 14 | K8 | Tio återkommande personer med namn | Måste: personerna ska användas i meningar och pekningar |
| 15 | I11 | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | Måste: litet test för 390x844 utan scroll |
| 16 | R10 | Mikrointeraktioner, valfritt ljud och ikonerna på plats | Måste: litet test för konsolfel, plus ditt svar i M-020/M-030 |
| 17 | B6 | Fler handformer | Fler handformer låser upp fler tecken ur lexikonet |
| 18 | B41 | Regelgranskning en gång per regel | 58 öppna regelfrågor; påverkar kvaliteten på alla genererade tecken |
| 19 | P1 | Namn och ikon | Namn och ikon behöver avgöras före lansering |
| 20 | L8 | Inställningar, med vänsterhänt spegling | Beslut: vad en sparad tecknare ska betyda när tecknaren byts varje fråga |
| 21 | A8 | Regler för varianter | Varianter för 130 tecken (lexikondump) |
| 22 | C7 | Frågeansikte | Frågeansiktet: granskning av döva (efter F1) |
| 23 | D4 | Frågemeningar | Frågemeningarna: granskning av döva (efter F1) |
| 24 | F6 | Döva testar: läsbarhet och provspel | Döva testar läsbarheten (efter F1) |
| 25 | D8 | Alla meningar godkända | Alla meningar godkända av två granskare (efter F1) |
| 27 | D3 | Verb som rör sig mellan platser | Riktade verb mellan platser (lexikondump för ge och fråga) |
| 28 | D6 | Rytm och pauser | Rytm och pauser: bedömning av tecknare |
| 29 | D5 | Ordföljd | Ordföljd: kontroll av tecknare, kan göras ihop med D8 |
| 30 | C9 | Känsloansikten | Känsloansikten finns i motorn men används inte |
| 31 | G2 | Bomb som syns | Prova vibrationen på en fysisk mobil |
| 32 | A2 | Frekvenslista ur korpusen | Frekvenslistan: källa och licens behöver kontrolleras av en människa |
| 33 | A7 | Limpaketet | Limpaketet rangordnas när A2 finns |
| 34 | E3 | Batch 1 som pilot: räddning och samtal | Piloten är i praktiken ersatt av E16 |
| 35 | J5 | Justera svårigheten efter provspel | Svårighet efter provspel (efter N2) |
| 36 | N4 | Mät inlärningen | Mät inlärningen med nybörjare |
| 37 | H2 | Bara munnen | Dold i spelet tills granskare har godkänt munnen för minst fyra tecken |
| 38 | B33 | Hakning, kors och flätas | Flätade fingrar: få tecken |
| 39 | B34 | Fingrar som spelar, strör och vinkar under en förflyttning (handintern rörelseart) | Fingrar som spelar: få tecken |
| 40 | L6 | Datafiler per kategori | Prestanda: filen är liten nog i dag |
| 41 | D7 | Rollbyte, att känna igen | Rollbyte, efter C5 |
| 44 | P5 | Klassrumsläge | Klassrumsläget visar inget förrän tecken är granskade |
| 45 | P2 | Demofilm | Demofilm inför lansering |
| 46 | O5 | Tack till granskarna | Tack till granskarna, efter F1 |
| 47 | A4 | Gissbarhet per tecken | Gissbarhet kräver många provspelare |
| 48 | A3 | Följ STS-LEX och byt till deras data | Väntar på att SU släpper STS-LEX |

## Urval och ordlista

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| A1 | Bestäm omfånget per nivå | 1 Grund | Måste | AI klar | S | Ungefär 300 tecken och 60 meningar, fördelade på 15 kategorier och nivå 1–10. |  |
| A2 | Frekvenslista ur korpusen | 1 Grund | Måste | AI klar | M | De 300 vanligaste tecknen med andel, ur Börstell m.fl. 2016 och korpusens öppna listor. |  |
| A3 | Följ STS-LEX och byt till deras data | 3 Innehåll | Bör | Att göra | S | Frekvens och ikonicitet från SU:s STS-LEX ersätter egna uppskattningar när databasen släpps. | A2 |
| A4 | Gissbarhet per tecken | 2 Prototyp | Bör | Att göra | M | Varje tecken har betyg 1–5 för hur lätt nybörjare gissar det, satt av provspelare utan STS. | E3 |
| A5 | Kategorilistan | 1 Grund | Måste | Klar | S | Hälsa och be om hjälp, jag, du och andra, frågor och svar, känslor, familj, mat och fika, tid, siffror, färger, djur, hemma, skola och jobb, resa, väder och natur, saker man gör, beskrivande ord. Namnen ändrades 2026-12-25: räddning och pekningar var interna ord, och ja och nej gick ihop med frågor. | A1 |
| A6 | Räddningspaketet | 1 Grund | Måste | Klar | S | Igen, långsamt, förstår inte, vad betyder, bokstavera, tack och förlåt är valda och ligger först i trappan. | A5 |
| A7 | Limpaketet | 1 Grund | Måste | AI klar | S | De 50 vanligaste funktionstecknen i korpusen (jag, du, men, ha, vill, kan, bra, inte …) är valda. | A2 |
| A8 | Regler för varianter | 1 Grund | Måste | Pågår | S | En variant per tecken är vald, och datat säger vilken och varför. Granskarna får tycka till. | F1 |
| A9 | Meningslistan med nivåkontroll | 3 Innehåll | Måste | Klar | M | 60 vardagsmeningar, som VAD HETER DU och JAG VILL HA KAFFE, är byggda bara av ordlistans tecken. Ett test larmar om en mening på en nivå innehåller ett tecken från en högre nivå, till exempel en mening på nivå 3 med ett tecken från nivå 5. | A5, J1 |
| A10 | Test: meningar med bara inlärda tecken | 3 Innehåll | Bör | Struken | S | Inbakad i A9: Meningslistan med nivåkontroll | A9, J1 |
| A11 | Svenskt ord och munbild per tecken | 3 Innehåll | Måste | Pågår | M | Varje tecken har svensk glosa, synonymer som räknas som rätt och vilket munsegment som visas. | A5 |

## Motorn

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| B1 | Grundmotor: recept till rörelse | 1 Grund | Måste | Klar | L | Handform, riktning, vridning, läge och rörelse blir fingrar, armar och tidslinje. Sex tecken jämförda mot film. |  |
| B2 | Munrörelser | 1 Grund | Måste | Klar | M | Tio munsegment enligt Bergman och Wallin, ett munspår per tecken. | B1 |
| B3 | Recepten som data/tecken.json | 1 Grund | Måste | Klar | S | Recepten laddas ur en JSON-fil. Rundturen är testad: samma tidslinje för sex av sex. | B1 |
| B4 | Receptschema och validering | 1 Grund | Måste | Klar | S | Ett fel i ett recept ger ett begripligt felmeddelande med tecken och fält, inte en trasig figur. | B3 |
| B5 | Tester i Node | 1 Grund | Måste | Klar | S | Alla recept kompilerar, inga NaN, händerna inom räckhåll, på alla tio tecknare. | B3 |
| B6 | Fler handformer | 3 Innehåll | Måste | Pågår | L | De 30 vanligaste handformerna i lexikonet finns (i dag 19) och är kontrollerade i närbild. | B1 |
| B7 | Formbyte och böjda fingrar under rörelse | 2 Prototyp | Måste | Klar | M | Steget form kan gå samtidigt med för, båge och cirkel. B19 och B20 är gröna. Formbytessymbolen har en token, och rapporten visar hur många tecken som låses upp (cirka 1 074 med det som enda lucka). | B26 |
| B8 | Fler rörelser | 2 Prototyp | Måste | Klar | M | Båge, sicksack, spiral, slag och upprepning som krymper finns som rörelsesteg. | B1 |
| B9 | Fler lägen på kroppen | 3 Innehåll | Bör | Klar | M | Överarm, underarm, handled, armbåge, handrygg, axel och höft går att sikta på. | B1 |
| B10 | Händer mot varandra: rörlig vänsterhand och ovanpå | 2 Prototyp | Måste | Klar | M | Kontakt mot 'andra' fungerar när vänsterhanden har steg (stegV). B20 är grön med kontaktfel högst 10 mm. Symbolerna för ovanpå och grepp i symboler.json byts från lucka B10 till token. | B20, B26 |
| B11 | Handalfabetet och sorten Bokstavera | 2 Prototyp | Måste | AI klar | L | Alla bokstäver i svenska handalfabetet finns som recept, och ett ord bokstaveras i jämn takt. I sorten Bokstavera läser spelaren ett bokstaverat namn eller ord och väljer svar. Alla 29 bokstäver följer formbeskrivningarna i Svenskt teckenspråkslexikon (id i fältet lex) och hålls i brösthöjd. Tidigare följde många det amerikanska alfabetet. I läget Bokstäver på startskärmen (app/bokstaver.html) tittar man på bokstäverna, bokstaverar sitt namn och tränar på bokstäver och ord. Missade bokstäver kommer oftare. Ryms på 390x844 utan scroll och klarar axe. | B6 |
| B12 | Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | 2 Prototyp | Måste | Pågår | L | 0–20, tiotal, hundra och tusen finns som recept, och ett tal byggs ihop av delarna. Ordlistan för tid, dagar och siffror (cirka 35 tecken) är körd med npm run tecken. Gröna tecken ligger som utkast med lexikonlänk och är klara för granskning, och resten står parkerade med lucka-kod. I sorten Hur många? läser spelaren en siffra eller ett tal och väljer svar. Sorten är dold tills alla tal 0–20 har recept, och öppnas då av sig själv. | B6 |
| B13 | Övergångar mellan tecken | 3 Innehåll | Måste | Klar | L | Tecken i följd glider ihop utan att händerna går tillbaka till vila emellan. | B1 |
| B14 | Kollision med hår, hatt och kropp | 3 Innehåll | Bör | Klar | M | En hand genom hatten på en tecknare med huvudbonad ger fel i test/kontroll.test.js. Avsiktlig kontakt mot pannan ger inte fel. K4 kan sedan stängas med ett närbildsark. | B20 |
| B15 | Tempo och betoning | 3 Innehåll | Bör | Klar | S | Ett recept kan säga lugn, snabb eller betonad, och upprepningar kan krympa. | B1 |
| B16 | Tecken som bygger på varandra | 3 Innehåll | Kan | Klar | M | Ett recept kan ärva ett annat och ändra en del, för grupper som siffror eller färger. | B3 |
| B17 | Utkastverktyg för recept | 3 Innehåll | Kan | Struken | L | Ett verktyg föreslår receptutkast som sedan rättas mot film. Kräver licensbeslut först. | O2 |
| B18 | Strikt receptvalidering | 2 Prototyp | Måste | Klar | S | test/validera.test.js: 'lang' i stället för 'langd' ger fel, del 'pektop' ger ett svenskt fel före kompilera, och andraDel med fel namn ger ett svenskt fel i stället för TypeError. tid 60 s ger fel. Parallella rikt och vrid ger varning, och recept med bara varning finns kvar i spelet. Alla 6 recept godkänns. | B4 |
| B19 | Geometrispärr 1 | 2 Prototyp | Måste | Klar | M | test/kontroll.test.js: de 6 recepten ger 0 fel på alla 10 tecknare. Fixturerna 'för långt', 'bruten handled' och 'för snabbt' i test/fixtur/ ger fel med mätvärde. Glidningen till och från vila larmar inte. Det tar under 1 s för 6 tecken × 10 tecknare. | B5 |
| B20 | Geometrispärr 2 | 2 Prototyp | Måste | Klar | M | Fixturerna 'genom huvudet', 'genom bålen' och 'utanför bild' ger fel. Ett kontaktsteg mot bröstet och kaffes kontakt mot andra handen ger inget fel. Kontaktfelet för de 6 recepten är högst 10 mm. npm test håller sig under 3 s. | B19 |
| B21 | Snapshot per tecken och förväxlingsvarning | 2 Prototyp | Måste | Klar | S | En ändring av handformen flat i HANDFORM gör att testet listar exakt de tecken som använder flat och inga andra. En ändring som inte rör något tecken håller testet grönt. En kopia av kaffe under en annan glosa ger en förväxlingsvarning. | B20 |
| B22 | Lexikonkälla och datalicens | 2 Prototyp | Måste | Klar | S | test/integritet.test.js (byggs ut, filen finns redan): data/LICENS.md nämner 'CC BY-NC-SA 4.0' och 'Avdelningen för teckenspråk, Institutionen för lingvistik, Stockholms universitet'. Varje recept med lex ger https://teckensprakslexikon.su.se/ord/NNNNN. Ingen fil i repot är en film eller ett foto från SU. README säger inte längre 'allt är nyskapat'. | O1 |
| B23 | Lexikonutdrag och urval | 2 Prototyp | Måste | Klar | S | `node verktyg/lexikon.mjs utdrag hej,tack,kaffe,igen,förlåt` ger en rad per ord, och hej, tack och kaffe får 00032, 03442 och 02042. Ett test visar att varje ord har högst ett id med regel-id. Ord som saknas listas. Hela CSV:n läses på under 5 s. Ingen fil i repot är större än 200 kB. | B22, A8 |
| B24 | Kalibrera attityd mot lexikonet | 2 Prototyp | Måste | Klar | S | docs/receptformat.md har en tabell som visar hur attityd i lexikonet motsvarar rikt och vrid per handformsgrupp. Valet görs av teamet mot lexikonets film (som referens, filmen checkas inte in) och står där med datum. Produktägaren kan ändra det. Kaffe är rättat eller har fältet avvikelse med motivering. Inget test kräver att symboltabellen återskapar dagens ogranskade recept. | B23 |
| B25 | Symboltabell del 1, hand och läge | 2 Prototyp | Måste | Klar | M | Ett test visar att varje kodpunkt för hand och läge i urval.csv har en rad. Varje form, lage och rikt finns i Tecken.HANDFORM, LAGE och HALL. Varje lucka-kod finns som id i docs/backlogg.csv. | B24 |
| B26 | Symboltabell del 2, rörelse | 2 Prototyp | Måste | Klar | M | Alla rörelsesymboler i urval.csv har en rad. Kaffes U+10C989 ger den cirkelriktning som B24 bestämde. Ett ord med U+10C973 (spelar) parkeras som B7. Ett test räknar att inga kodpunkter saknas. | B25 |
| B27 | Lexikonkontroll i npm test | 2 Prototyp | Måste | Klar | M | hej, tack och kaffe (efter B24) går igenom eller har en motiverad avvikelse. Ett recept med fel handform, fel vrid eller saknad kontakt larmar med fält och förväntat värde. Antalet avvikelser skrivs ut. | B26, B18 |
| B28 | Omvandlare för enkla tecken och förifyllt huvud | 2 Prototyp | Måste | Klar | M | Av urvalets tecken i fas 1 klarar 100 % B18 och B27, och minst 80 % klarar B19 och B20 utan fel. Tecken med lucka ger inget recept utan en etikett. Samma rad ger alltid samma recept (determinismtest). | B27 |
| B29 | Regelgranskning per symbol | 2 Prototyp | Måste | Klar | M | Alla regler som pilotbatchen använder är märkta regel-ok eller har en öppen fråga. Testet larmar på en omärkt regel. Antalet ark och tittar loggas i produktionslogg.csv. | B28, B21 |
| B31 | Tre handformer ur B6 | 3 Innehåll | Måste | Klar | S | Formerna finns i HANDFORM och klarar B18 och B20. Ett närbildsark är sett en gång, och reglerna är märkta regel-ok. Rapporten från `npm run tecken` visar hur många tecken i urvalet som låses upp. | B25 |
| B32 | Tre handformer ur B6 | 3 Innehåll | Måste | Klar | S | Som B31. Bland de 300 vanligaste parkeras därefter högst 10 tecken med etiketten B6. | B31 |
| B33 | Hakning, kors och flätas | 3 Innehåll | Bör | Pågår | M | Symbolerna för hakning, kors och flätas har en token och regel-ok. Tecknen klarar B20 utan genomträngning. Rapporten visar 0 tecken i urvalet med väntar:B10. | B10 |
| B34 | Fingrar som spelar, strör och vinkar under en förflyttning (handintern rörelseart) | 3 Innehåll | Bör | Pågår | M | U+10C973 och närliggande symboler har en token och regel-ok. Rapporten visar 0 tecken med väntar:B7 i urvalet. | B7 |
| B35 | Divergerar, konvergerar och studs (U+10C979, U+10C985, U+10C9B6) som tvåhandsregler i motorn och i symboltabellen | 3 Innehåll | Bör | Klar | M | Tecken med dessa symboler ger giltiga recept som klarar B19 och B20 på 10 tecknare. Rapporten visar 0 tecken med väntar:B35. | B26, B20 |
| B36 | Omvandlare för flersegment och passiv hand (villkorad efter E3) | 2 Prototyp | Måste | Klar | M | Andelen tecken i urvalet som omvandlas utan AI ökar med minst 30 procentenheter. Determinismtestet är grönt och B27 godkänner. | E3, B28 |
| B37 | Renderingsläge från fil | 2 Prototyp | Måste | Klar | S | shoot.py UT.png fil recept.json och window.qaFil i motor/qa.html renderar recept som inte finns i data/tecken.json. Testat i test/qa.test.js. | E2 |
| B38 | Tester som klarar fler än 6 tecken | 2 Prototyp | Måste | Klar | S | Recept-, validera- och motortesterna räknar antalet tecken ur data/tecken.json i stället för att förutsätta 6. Jämförelsen mot originalet och B8 gäller de 6 ursprungliga id:na. | B22 |
| B39 | Attityd och avgränsare i symboltabellen | 2 Prototyp | Måste | Klar | S | data/lexikon/symboler.json har rader för alla attitydriktningar och attitydvändningar enligt B24-tabellen i docs/receptformat.md, och för avgränsarna U+10C97C och U+10C960. npm run tecken skriver ut täckningen: andelen av lexikonets tecken där alla symboler har en rad. Täckningen går från 6 % till minst 40 %. | B24, B28 |
| B40 | Alla vanliga symboler i symboltabellen | 2 Prototyp | Måste | Klar | M | Varje symbol som förekommer i minst 200 lexikontecken har en rad med token eller en lucka-kod som finns i backloggen. Täckningen enligt npm run tecken är minst 80 %. Ett test larmar om en vanlig symbol saknar rad. | B39 |
| B41 | Regelgranskning en gång per regel | 2 Prototyp | Måste | Pågår | S | Varje öppen regelfråga i symboler.json är avgjord: regeln är märkt regel-ok med datum efter en titt på kontaktarket, eller rättad. En titt per regel och ark, aldrig per tecken. Antalet tittar loggas i produktionslogg.csv. | B29, B39 |
| B42 | Omvandlaren läser hela transkriptionen | 2 Prototyp | Måste | Klar | M | Med lexikondumpen ger npm run tecken inte längre lucka B28 för pilotens tecken: attityd och handform i lägesfältet (passiv hand, till exempel U+10C934 i hjälp, igen, inte och vad) tolkas, handformerna U+10C923, U+10C924, U+10C92C och U+10C954 (vem, hejdå, ja, bra, bil) tolkas, och rörelserna slå, vrid och upprepa (dricka, nej, var, varsågod, långsam, förstå, teckenspråk, äta) blir steg i receptet. Tecken utan handform (döv) får en egen lucka-kod. Varje fall har ett test i test/ med raden ur dumpen som fixtur. | B36, B39 |


## Ansikte och kropp

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| C1 | Ögonbryn | 2 Prototyp | Måste | Klar | M | Brynen kan lyftas, sänkas och dras ihop, med ett eget spår i receptet som munnen har. | B2 |
| C2 | Huvudrörelser | 2 Prototyp | Måste | Klar | M | Nick, skakning, lutning och huvud framåt, med eget spår. | B1 |
| C3 | Blick | 2 Prototyp | Måste | Klar | M | Ögonen kan titta på betraktaren, på händerna eller mot en plats i rummet. | B1 |
| C4 | Blinkning vid frasgräns | 3 Innehåll | Bör | Klar | S | Figuren blinkar naturligt och vid slutet av en fras. | C3 |
| C5 | Axlar och överkropp | 3 Innehåll | Bör | Klar | M | Överkroppen kan luta och vrida sig, och axlarna kan ryckas. | B1 |
| C6 | Kinder och läppar för storlek och sätt | 3 Innehåll | Kan | Klar | M | Uppblåsta kinder, spända läppar och andra munformer som inte kommer från svenskan. | B2 |
| C7 | Frågeansikte | 2 Prototyp | Måste | AI klar | M | Ja/nej-frågor och frågeordsfrågor har sina ansikten, kontrollerade mot källa och tecknare. | C1, C2, F1 |
| C8 | Nekande huvudskakning | 2 Prototyp | Måste | Klar | S | Huvudet kan skaka över en hel fras, inte bara ett tecken. | C2 |
| C9 | Känsloansikten | 3 Innehåll | Bör | AI klar | M | Glad, ledsen, arg, förvånad, trött och rädd går att läsa utan text. | C1 |

## Meningar

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| D1 | Meningsformat i datat | 2 Prototyp | Måste | Klar | M | En mening är en lista av tecken plus spår för ansikte, huvud och blick över hela meningen. | B13, C1 |
| D2 | Platser i rummet | 3 Innehåll | Måste | Klar | L | En pekning kan ställa en person eller sak på en plats, och senare pekningar i meningen hittar dit. | D1 |
| D3 | Verb som rör sig mellan platser | 3 Innehåll | Bör | Pågår | L | Verb som ge, fråga och hjälpa går från en plats till en annan. | D2 |
| D4 | Frågemeningar | 3 Innehåll | Måste | AI klar | M | Tio vanliga frågor, som vad heter du och var bor du, med rätt ansikte. | D1, C7 |
| D5 | Ordföljd | 3 Innehåll | Bör | Att göra | S | Ordföljden i varje mening är kontrollerad av en tecknare, inte översatt ord för ord. | D1, F1 |
| D6 | Rytm och pauser | 3 Innehåll | Bör | AI klar | M | Meningar har pauser och längre slut där en tecknare har det, inte jämn takt. | D1 |
| D7 | Rollbyte, att känna igen | 5 Lansering | Kan | AI klar | L | Figuren kan visa att den citerar någon annan genom att vrida kropp och blick. | D2, C5 |
| D8 | Alla meningar godkända | 4 Provspel | Måste | Att göra | L | Varje mening är sedd och godkänd av minst två granskare. | D4, F2 |

## Tecken: produktion

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| E1 | Arbetsflöde för nya tecken | 1 Grund | Måste | Klar | M | Recept, rendering, jämförelse mot referens, rättning och granskning beskrivna steg för steg. | B5 |
| E2 | QA-ark per tecken | 1 Grund | Måste | Klar | S | Ett kommando ger framifrån, från sidan, munnen och tolv rutor för ett tecken. | E1 |
| E3 | Batch 1 som pilot: räddning och samtal | 2 Prototyp | Måste | AI klar | M | Minst 15 av 20 tecken är gröna med status utkast och lex-länk. Resten är parkerade med lucka-kod. Högst ett fixvarv har körts. produktionslogg.csv visar uppmätta totala tokens per färdigt tecken, med målet under 40 000, och andelen gröna utan AI. | B29, B30, F4 |
| E4 | Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | 2 Prototyp | Måste | Pågår | L | Ordlistorna för de åtta kategorierna (cirka 225 tecken: 20+20+30+30+20+35+30+40) är körda med npm run tecken mot lexikondumpen. Gröna tecken ligger som utkast med lexikonlänk i data/tecken.json, är klara för granskning och klarar npm test. Resten står parkerade med lucka-kod i teckenko.md. Fel som många tecken delar rättas som regler i lex2recept. produktionslogg.csv har en rad per körning. | A7, E1, B7, B8 |
| E5 | Batch 3: frågor, ja och nej, känslor | 2 Prototyp | Måste | Pågår | M | Cirka 25 tecken klara för granskning. | C1, C2 |
| E6 | Batch 4: familj | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E7 | Batch 5: mat och fika | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E8 | Batch 6: tid, dagar och siffror | 3 Innehåll | Måste | Struken | M | Inbakad i B12: Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | B12 |
| E9 | Batch 7: färger och beskrivande ord | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E10 | Batch 8: djur | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E11 | Batch 9: hemma, skola och jobb | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E12 | Batch 10: resa, platser och väder | 3 Innehåll | Måste | Struken | M | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | E1 |
| E13 | Batch 11: vardagsverb | 3 Innehåll | Måste | Struken | L | Inbakad i E4: Tecken för åtta kategorier: pekningar och personer, familj, mat och fika, färger och beskrivande ord, djur, hemma, skola och jobb, resa, platser och väder, vardagsverb | B7, B8 |
| E14 | Logg över produktionen | 2 Prototyp | Bör | Struken | S | Tid och antal rättningsvarv per tecken loggas, så att det syns vad som är dyrt. | E1 |
| E15 | Under 15 minuter per tecken | 3 Innehåll | Bör | Struken | S | Efter batch 3 tar ett tecken i snitt under en kvart från recept till klart för granskning. | E14 |
| B30 | Teckenkö och produktionslogg | 2 Prototyp | Måste | Klar | M | Kedjan för räddningspaketet körs utan nätverk på under 60 s. teckenko.md har en rad per tecken som inte är grönt. Tecken med en väntar-etikett står i en egen lista som aldrig skickas till agenten. E14 räknas som gjord. | B28, B20 |
| E16 | Pilot 2: räddning och samtal igen, och täckning för de 300 vanligaste | 2 Prototyp | Måste | Klar | S | Piloten körs om med npm run tecken mot lexikondumpen. Minst 15 av 24 pilottecken är gröna utkast med lexikonlänk i data/tecken.json, syns i spelet med utkastmärket och klarar npm test. Tokens per färdigt tecken är mätt i produktionslogg.csv. En lista över luckor räcker inte för att uppgiften ska vara klar. | B39, B40, B41, B36, B42 |


## Granskning

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| F1 | Förankra hos döva och hitta granskare | 1 Grund | Måste | Att göra | M | SDR eller en lokal dövförening har fått höra om idén, och två eller tre döva tecknare har sagt ja, med arvode och tydlig tidsplan. | |
| F2 | Granskningsläge i appen med munnen för sig, rättning och omgranskning | 2 Prototyp | Måste | AI klar | L | En granskare bläddrar, godkänner eller underkänner, skriver kommentar och delar svaren. Munnen bedöms separat i närbild. Ett underkänt tecken går tillbaka med kommentaren och granskas igen av samma person. Status och historik sparas i data/granskning.json. | L1 |
| F3 | Status per tecken i datat | 2 Prototyp | Måste | Klar | S | Varje tecken är utkast, granskat eller godkänt, med vem och datum. | B3 |
| F4 | Utkastläge med märkning och lexikonlänk | 2 Prototyp | Måste | Klar | S | Ett test kontrollerar tre saker: att alla tecken med status utkast visas med märket och lexikonlänken i spelvyn och pluggvyn, att Om-vyn innehåller erkännandet och att inställningen döljer utkast. Länken öppnas i en ny flik. Ingen film bäddas in. | B22, F3 |
| F5 | Granska munbilderna för sig | 3 Innehåll | Bör | Struken | S | Inbakad i F2: Granskningsläge i appen med munnen för sig, rättning och omgranskning | F2 |
| F6 | Döva testar: läsbarhet och provspel | 4 Provspel | Måste | Att göra | L | Döva tecknare läser tecknen utan facit, med målet 9 av 10 rätt för varje tecken. Döva och teckenspråkiga har provspelat och sagt vad som känns fel, och de har inte hittat något som kräver hörsel. | F2 |
| F7 | Rättning och omgranskning | 2 Prototyp | Måste | Struken | S | Inbakad i F2: Granskningsläge i appen med munnen för sig, rättning och omgranskning | F2 |
| F8 | Feedback på tecken via tre prickar | 2 Prototyp | Måste | Pågår | M | En meny med tre prickar vid tecknaren (i spelet, pluggläget och QA-arket) har valet Tecknet ser fel ut. Man kryssar i vad som är fel (handform, läge, rörelse, riktning, mun eller ansikte, fel tecken, annat) och kan skriva en kommentar. Varje feedback sparas som JSON i webbläsaren med tecken-id, receptets version eller hash, appversion, nivå, tecknare, vinkel, fart och tid. Dela feedback skickar en JSON-fil via mobilens dela-meny (navigator.share), med kopiera eller ladda ner som reserv. Ingen server och inget konto. Testat i Node och Playwright på 390 px. | O6, R2 |
| F9 | Läs in delad feedback | 2 Prototyp | Måste | Klar | S | verktyg/feedback.mjs läser in delade JSON-filer till data/feedback/, slår ihop dubbletter och skriver en lista över flaggade tecken med antal och vanligaste fel, per receptversion. Feedback på en äldre receptversion räknas som åtgärdad när receptet ändrats. Listan styr vilka tecken som rättas eller granskas först. Tester i Node. | F8 |


## Spelet: Passa tecknet

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| G1 | Spelmotorn från Kluriga kartan | 2 Prototyp | Måste | Klar | M | Bomben, liv, turordning, frikort och sparad match fungerar med tecken i stället för kluringar. | L1 |
| G2 | Bomb som syns | 2 Prototyp | Måste | AI klar | M | Pulsen syns i skärmens kant och känns som vibration, så att spelet går att spela helt tyst. Kanten och en egen inställning för vibration är byggda (U7), vibrationen ska provas på en fysisk mobil. | G1 |
| G3 | Läget Förstå | 2 Prototyp | Måste | Klar | M | Mobilen tecknar, spelaren väljer betydelse och skickar vidare. | G1, B3 |
| G4 | Läget Stafett | 2 Prototyp | Måste | Struken | L | Borttagen 2026-12-21: spelet har bara läget Passa tecknet. Spelaren ser tecknet, lägger ner mobilen och tecknar för nästa, som tar mobilen och svarar. | G3 |
| G5 | Felsvar som liknar | 2 Prototyp | Måste | Klar | M | Felsvaren räknas ur recepten: samma handform, läge eller kategori, och mer lika högre upp. Minst två av tre kommer ur samma kategori på alla nivåer (L4). | B3 |
| G6 | Se igen | 2 Prototyp | Bör | Klar | S | Spelaren kan se tecknet en gång till i halv fart, och det kostar sekunder. | G3 |
| G7 | Startskärmen | 2 Prototyp | Måste | Klar | M | Spelare med alias och ålder, nivå och kategorier, som i Kluriga kartan. | G1 |
| G8 | Sparad match | 2 Prototyp | Måste | Klar | S | Stängs appen mitt i en runda fortsätter den pausad. | G1 |
| G9 | Dagens tecken på vinnarskärmen | 4 Provspel | Kan | Klar | S | Vinnarskärmen visar ett tecken som alla gör tillsammans. | G1 |
| G10 | Hemligt uppdrag | 4 Provspel | Kan | Struken | M | Borttagen 2026-12-21: spelet har bara läget Passa tecknet. En spelare får i uppdrag att få någon att göra något, utan röst. | G1 |
| G11 | Viskleken | 4 Provspel | Kan | Struken | M | Borttagen 2026-12-21: spelet har bara läget Passa tecknet. Ett tecken eller en mening går runt bordet, och sista spelaren väljer vad det var. | G4 |
| G12 | Nivå per spelare: Lätt, Medel och Svår | 2 Prototyp | Måste | Klar | M | Den gemensamma rullistan Nivå 1–10 på startskärmen är borta. Varje spelare väljer Lätt, Medel eller Svår på sin rad, och spelarens tur använder den nivån (tecken, fart, vinkel, tecknare och hur lika felsvaren är, via nivåerna från J1 och J2). Valen sparas till nästa match. Fungerar med tangentbord och skärmläsare på 390 px. | J2, R2 |


## Sorter

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| H1 | Vad betyder tecknet? | 2 Prototyp | Måste | Klar | S | Grundsorten: se tecknet och välj ord. | G3 |
| H2 | Bara munnen | 3 Innehåll | Bör | AI klar | S | Närbild på munnen, händerna syns inte. | A11 |
| H3 | Udda fågeln | 3 Innehåll | Bör | Klar | S | Fyra tecken där tre har samma handform eller läge. Vilket sticker ut? | B3 |
| H4 | Sorter som ändrar visningen: Spegeln och Snabbare och snabbare | 3 Innehåll | Bör | Klar | M | Två sorter finns i spelet. I Spegeln visas tecknet vänsterhänt eller från sidan. I Snabbare och snabbare börjar tecknet i kvarts fart och ökar tills någon svarar. Ramverket för sorter som ändrar visningen byggs en gång. Båda har Node-tester. | G3, K3 |
| H5 | Snabbare och snabbare | 3 Innehåll | Bör | Struken | S | Inbakad i H4: Sorter som ändrar visningen: Spegeln, Snabbare och snabbare och Ny tecknare | G3 |
| H6 | Bokstavera | 3 Innehåll | Måste | Struken | S | Inbakad i B11: Handalfabetet och sorten Bokstavera | B11 |
| H7 | Hur många? | 3 Innehåll | Måste | Struken | S | Inbakad i B12: Siffror och tid: recept för tal, tecknen för tid och dagar, och sorten Hur många? | B12 |
| H8 | Vad säger tecknaren? | 3 Innehåll | Måste | Klar | M | Se en mening och välj rätt översättning. | D4 |
| H9 | Fråga eller inte? | 3 Innehåll | Bör | Klar | S | Samma tecken med olika ansikte. Är det en fråga? | C7 |
| H10 | Pussla meningen | 3 Innehåll | Bör | Klar | M | Lägg tecknen i rätt ordning så att meningen stämmer. Sorten är dold sedan 2026-12-25 tills layouten på mobil är lagad (U12). | D1 |
| H11 | Ny tecknare | 3 Innehåll | Måste | Klar | S | Samma tecken, en okänd tecknare varje gång (klar i sprint 60). | K3 |
| H12 | Svara i tecken | 4 Provspel | Kan | Klar | M | Tecknaren frågar, spelaren svarar ja eller nej med huvudet och nästa spelare dömer. | C7 |

## Pluggkort

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| I1 | Lådschemat från kort.js | 2 Prototyp | Måste | Klar | S | Schemat med lådor 0–6 används för tecken. Varje tecken har ett kort som båda hållen flyttar (sedan 2026-12-25). | L1 |
| I2 | Kort åt båda håll | 2 Prototyp | Måste | Klar | M | Tecken till ord, och ord till val mellan fyra tecken. | I1 |
| I3 | Teckna själv | 2 Prototyp | Måste | Klar | M | Se ordet, teckna, se facit och bedöm dig själv: rätt, nästan eller fel. | I1 |
| I4 | Kategorier som ämnen | 2 Prototyp | Måste | Klar | S | Ämnena på startskärmen är teckenkategorierna. | A5 |
| I5 | Påminnelse om repetition | 2 Prototyp | Måste | Klar | S | Appen visar när kort är på tur, utan konto. | I1 |
| I6 | Pluggkortsskärmen | 2 Prototyp | Måste | Klar | M | Startskärm där man kryssar i kategorier och ser per kategori hur många tecken man kan (ändrat 2026-12-25, tidigare sitter, på tur och nya). En omgång har paus efter 20 kort, och Öva ändå ger de svagaste korten när inget är på tur. Allt sparas i webbläsaren, som i Kluriga kartan. | I1 |
| I7 | Troliga felsvar | 2 Prototyp | Måste | Klar | S | När man väljer mellan fyra tecken kommer felsvaren från samma kategori eller liknar rätt tecken i handform eller rörelse, som grannlandskapen i Kluriga kartan. Två kort om samma tecken kommer inte tätt efter varandra som nya. | I2 |
| I8 | Nivån följs automatiskt i pluggläget | 2 Prototyp | Måste | Klar | M | Pluggläget har ingen nivåväljare. Nivån räknas fram ur lådorna: nya kort tas från den lägsta nivån där de flesta tecknen inte sitter ännu, och nästa nivå öppnas när minst 80 % av nivåns tecken ligger i låda 2 eller högre. Pluggkortsskärmen visar nuvarande nivå och hur långt det är kvar till nästa. Regeln testas i Node. Spärren togs bort 2026-12-21: alla nivåer är öppna och nivån styr bara ordningen på nya kort. | I1, I6, J1 |
| I9 | Fyra ordalternativ på pluggkorten | 2 Prototyp | Måste | Klar | S | När kortet visar tecknet väljer man rätt ord bland fyra knappar i stället för att bara bedöma sig själv med Kunde och Kunde inte. Felsvaren är troliga ord: samma kategori eller liknande tecken, som i I7. Rätt val blir grönt och fel val rött med rätt ord markerat, och svaret flyttar kortet i lådschemat automatiskt. Fungerar med tangentbord och skärmläsare, testas i Node och i Playwright på 390x844. | I2, I7 |
| I10 | Ta bort Teckna själv ur Pluggkort | 2 Prototyp | Måste | Klar | S | Pluggkort har inte längre kortsorten Teckna själv (I3): en omgång blandar bara tecken till ord (med fyra ordalternativ, I9) och ord till tecken. Knapparna Visa facit, Kunde och Kunde inte för Teckna själv, riktningen 'teckna' och dess egna lådor är borta ur koden och testerna. Sparade lådor med nyckeln 'id|teckna' i webbläsaren ignoreras utan fel och räknas inte i sitter, på tur och nya. Påminnelsen räknar inte heller med dem. | I9 |
| I11 | Fyra små tecken samtidigt i Vilket tecken betyder ordet, med förstoring | 2 Prototyp | Måste | AI klar | M | När kortet visar ordet och frågar Vilket tecken betyder ordet? syns alla fyra tecknen samtidigt som fyra mindre figurer i ett rutnät 2x2 i samma vy, märkta A–D, som tecknar i loop. Varje figur har en förstoringsknapp (och dubbeltryck) som visar tecknet stort med Se igen och långsamt, och en stängknapp tillbaka till rutnätet. Man svarar genom att trycka på en ruta och bekräfta. Rätt ruta blir grön och fel röd. De fyra figurerna ritas i en enda WebGL-duk med fyra visningsytor (inte fyra separata renderare) så att det flyter på en vanlig mobil, utan WebGL faller kortet tillbaka till tecken till ord som i dag. Fungerar på 390x844 utan scroll, med tangentbord och skärmläsare (varje ruta har ett namn som inte avslöjar svaret), och med systemets val för mindre rörelse (då spelas tecknen bara när man trycker). Testas i Node och i Playwright. | I2, I7 |
| I12 | Meningar: läs flera tecken på raken, och tecknarna presenterar sig | 2 Prototyp | Bör | Klar | M | Ett eget läge på startskärmen där man läser flera tecken på raken. Tecknaren tecknar en hel mening ur data/meningar.json i en slinga. Man väljer ett av fyra ord för varje tecken och får svar direkt, och sedan visas meningen på svenska. Man kan visa ett tecken i taget eller hela meningen långsamt, och välja korta eller långa meningar. Missade tecken kommer först i Pluggkort. Möt tecknarna bygger på samma spelare: varje person berättar med korta tecknade meningar vad hen heter, var hen bor och vad hen gör (data/berattelser.json). Den som säger Jag heter Alma är alltid Alma. Ryms på 390x844 utan scroll och klarar axe. Testas i Node och i Playwright. | D1, K8 |
| I13 | Samtal: titta när två personer pratar och svara på frågor | 2 Prototyp | Bör | Klar | L | Ett eget läge på startskärmen med tre samtal ur data/samtal.json: På tåget, Fika och Vilse. Den som tecknar visas stort och den som lyssnar i en liten ruta. Replikerna spelas i följd utan text, och man kan gå bakåt, framåt, se igen och välja Långsamt. Sedan kommer tre frågor med fyra svar. Efter varje svar visas repliken som gav svaret, med svenska. Sist visas hela samtalet på svenska, och ett tryck på en replik spelar den igen. Med minskad rörelse går man själv vidare mellan replikerna. Ryms på 390x844 utan scroll och klarar axe. Testas i Node och i Playwright. | I12, K8 |
| I14 | Nollställ det man har lärt sig | 2 Prototyp | Bör | Klar | S | Pluggkorts inställningar har knappen Nollställ det jag kan, som frågar en gång till. Kort, bokstäver, meningar, samtal, Självtest och statistik börjar om. Namn, inställningar, pausad match och egna texter blir kvar. test/nollstall.test.js är grönt. | L8 |


## Progression

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| J1 | Nybörjartrappan som nivåer | 2 Prototyp | Måste | Klar | M | Nivå 1–10 följer trappan: räddning, pekningar, ja och nej, munnen, gratistecken, frågor, limtecken, handformer, bokstavering, vardagsord. | A5 |
| J2 | Nivån styr svårigheten | 2 Prototyp | Måste | Klar | M | Fart, vinkel, tecknare och hur lika felsvaren är följer nivån. | J1, G5 |
| J3 | Lås upp kategorier och räkna tecken som sitter | 3 Innehåll | Bör | Klar | M | En räknare visar hur många tecken som sitter (låda 2 eller högre). En ny kategori öppnas när de flesta tecknen i den förra sitter, med samma definition. Node-tester täcker gränsfallen. Låset togs bort 2026-12-21: alla ämnen är öppna från början. Räknaren finns kvar. | J1, I1 |
| J4 | Hur många tecken kan jag? | 3 Innehåll | Bör | Struken | S | Inbakad i J3: Lås upp kategorier och räkna tecken som sitter | I1 |
| J5 | Justera svårigheten efter provspel | 4 Provspel | Bör | Att göra | M | Andelen rätt per tecken flyttar tecken mellan nivåer. | N2 |

## Tecknaren

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| K1 | Utbytbar tecknare | 1 Grund | Måste | Klar | L | Hudton, hår, kön, ålder, kroppsform, kläder, skor och huvudbonad, och kroppens mått följer rörelserna. | B1 |
| K2 | Tio färdiga tecknare | 1 Grund | Bör | Klar | S | Tio tecknare med god kontrast mellan händer och tröja. | K1 |
| K3 | Tecknaren varierar alltid | 3 Innehåll | Måste | Klar | S | I spelet och i pluggläget byts tecknaren för varje tecken på alla nivåer, bland de tio färdiga och slumpade tecknare (hudton, hår, ålder, kläder, huvudbonad). Samma tecknare kommer inte två gånger i rad. Ett test visar att minst fem olika tecknare syns på tio tecken. | K1 |
| K4 | Hatt och hår krockar inte med handen | 2 Prototyp | Måste | Klar | S | Tecken vid pannan och huvudet ser rätt ut med hatt, keps, sjal och långt hår. | B14 |
| K5 | Snabbt byte av tecknare | 2 Prototyp | Måste | Struken | S | Inbakad i L3: Mät på riktiga mobiler: bildfrekvens och byte av tecknare | L3 |
| K6 | Fler kroppar | 5 Lansering | Bör | Klar | M | Fler åldrar och kroppstyper, och en tecknare i rullstol. | K1 |
| K7 | Spelarens egen tecknare | 5 Lansering | Kan | Struken | M | Borttagen 2026-12-22: spelaren ska inte kunna välja utseende. Varje spelare kunde bygga sin figur, som tecknade när det var deras tur. | K1 |
| K8 | Tio återkommande personer med namn | 2 Prototyp | Måste | Pågår | M | Tecknarna är tio fasta personer med svenska förnamn, som spelaren lär känna. De skiljer sig tydligt i ålder, hudton, hår, kroppsform och kön, och en av dem sitter i rullstol (bygger på K1, K2 och K6). Varje person har en kort presentation (namn, ålder, vad de gillar) på sajten. Varje person har egna kläder som ingen annan har, och de är desamma i alla situationer. Kepsens skärm sitter fast och döljer inte ögonbrynen. En enkel bakgrund och rekvisita följer teckenkategorin (hemma, skola och jobb, mat och fika, ute och väder, resa, djur). I spelet och i Pluggkort byts personen fortfarande mellan tecknen (K3-regeln gäller inom de tio), och den slumpade nya tecknaren (H11) är en av de tio i en ny situation. Namnen används i exempel och meningar (D1–D4) och i kategorin Pekningar och personer. God kontrast mellan händer och kläder i varje situation. Testas i Node. | K1, K2, K3, K6 |


## Appen och tekniken

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| L1 | Nytt repo efter Kluriga kartans mall | 2 Prototyp | Måste | Klar | S | Installerbar webbapp med service worker, precache, build-skript och GitHub Pages. |  |
| L2 | 3D-biblioteket som lokal fil | 2 Prototyp | Måste | Klar | S | three.js ligger i repot och fungerar offline. | L1 |
| L3 | Mät på riktiga mobiler: bildfrekvens och byte av tecknare | 2 Prototyp | Måste | AI klar | M | En billig Android och en äldre iPhone klarar 30 bilder per sekund, och ett byte av tecknare tar under 100 ms på en mellanklassmobil. | L2 |
| L4 | Reservläge utan WebGL | 3 Innehåll | Bör | Klar | M | Utan 3D visas ett tydligt meddelande eller en enklare ritning. | L2 |
| L5 | Spara batteri | 2 Prototyp | Bör | Klar | S | Ritningen pausar när inget rör sig och när appen ligger i bakgrunden. | L2 |
| L6 | Datafiler per kategori | 3 Innehåll | Bör | Pågår | S | Recepten ligger i en fil per kategori och laddas när de behövs. | B3 |
| L7 | CI | 2 Prototyp | Måste | Klar | S | Tester, receptvalidering och precache kontrolleras vid varje push. | B5, L1 |
| L8 | Inställningar, med vänsterhänt spegling | 2 Prototyp | Bör | AI klar | M | Fart, vänsterhänt, tecknare och ljud sparas på mobilen. I spelet växlar tecknaren mellan höger- och vänsterhänt för varje spelare. I Pluggkort speglar valet vänsterhänt alla tecken. | L1 |
| L9 | Uppdateringar utan att tappa framsteg | 3 Innehåll | Måste | Klar | S | En ny version av datat behåller pluggkortens lådor, även när tecken byts ut. | I1 |
| L13 | Besked och Försök igen när hämtningen fastnar | 2 Prototyp | Måste | Klar | S | Fastnar en fil på vägen säger väntebilden efter 8 sekunder att det går långsamt och visar knappen Försök igen. Kraschar ett skript under väntan kommer beskedet direkt. Hämtningen fortsätter under tiden. Gäller alla sidor med väntebild (app/laddning.js). Klart när test/laddning.test.js är grönt. | L1 |
| L14 | Helskärm och installation från startskärmen | 2 Prototyp | Bör | Klar | M | Den installerade appen öppnas i helskärm, på iPhone utan webbläsarens fält. Startskärmen har en knapp för helskärm där webbläsaren kan det, och raden Installera appen, som på iPhone och iPad visar stegen via Dela. Inget hamnar under klockan eller strecket längst ner. test/helskarm.test.js är grönt. | L1 |

## Tillgänglighet

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| M1 | Spelbart helt utan ljud | 2 Prototyp | Måste | Klar | S | Allt som hörs syns också. | G2 |
| M2 | Fungerar för döva spelare | 4 Provspel | Måste | Struken | S | Inbakad i F6: Döva testar: läsbarhet och provspel | N3 |
| M3 | Kontrast och textstorlek | 2 Prototyp | Måste | Klar | S | Text och knappar klarar WCAG AA, och större text i mobilen bryter inte sidan. | L1 |
| M4 | Vänsterhänta spelare | 2 Prototyp | Måste | Struken | S | Inbakad i L8: Inställningar, med vänsterhänt spegling | L8 |
| M5 | Mindre rörelse i menyerna | 3 Innehåll | Bör | Klar | S | Systemets val för mindre rörelse stänger av effekter, men aldrig tecknen. | L1 |
| M6 | Hela sidan WCAG 2.2 AA-anpassad | 2 Prototyp | Måste | Pågår | M | Alla sidor (spelet, Pluggkort, granskningsläget och Om) klarar WCAG 2.2 nivå AA. En automatisk kontroll med axe-core i Playwright körs i npm test och CI på varje sida och i varje skärm (start, spel, passa, vinnare, plugg) och får inga fel. Allt går att använda med enbart tangentbord, med synligt fokus i rätt ordning och utan fällor. Knappar, kort och formulär har tillgängliga namn och etiketter, rätt och fel meddelas till skärmläsare med en live-region. Tecknarens duk har en textbeskrivning som inte avslöjar svaret. Klickytor är minst 24x24 px, sidan fungerar i 320 px bredd och med 200 % zoom, och tidsgränser går att stänga av eller förlänga. En tillgänglighetsredogörelse finns på sajten. Test med riktig skärmläsare (VoiceOver och TalkBack) görs av en människa. | M3 |


## Provspel

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| N1 | Tyck till och svåraste tecknen | 4 Provspel | Bör | Klar | M | Formuläret från Kluriga kartan finns, med frågor om tecknen, tecknaren och svårigheten. Appen visar andel rätt per tecken, och spelaren kan dela listan. | L1 |
| N2 | Provspel med kompisgäng | 4 Provspel | Måste | Att göra | M | Tre sällskap har spelat en kväll var och svarat i Tyck till. | G1, N1 |
| N3 | Provspel med teckenspråkiga | 4 Provspel | Måste | Struken | M | Inbakad i F6: Döva testar: läsbarhet och provspel | F6 |
| N4 | Mät inlärningen | 4 Provspel | Bör | Att göra | M | Test före och efter tre kvällar: hur många tecken förstår nybörjarna? | N2 |
| N5 | Svåraste tecknen | 4 Provspel | Kan | Struken | S | Inbakad i N1: Tyck till och svåraste tecknen | N1 |

## Juridik och etik

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| O1 | Licensregel för materialet | 1 Grund | Måste | Klar | S | README och docs/arbetsflode.md beskriver licensbeslutet: lexikonets data (CC BY-NC-SA 4.0) får användas som underlag med erkännande av Stockholms universitet, teckendatat släpps under samma licens och appen är icke-kommersiell. Inget annat kopieras. |  |
| O2 | Fråga SU om lexikonet | 1 Grund | Bör | Struken | S | Svar från SU om lexikonets beskrivningar får användas som underlag för recept. |  |
| O3 | STS, inte TAKK | 2 Prototyp | Måste | Klar | S | Appen säger tydligt att det är svenskt teckenspråk och att den inte ersätter kurs eller döva lärare. |  |
| O4 | Förankra hos döva | 1 Grund | Bör | Struken | M | Inbakad i F1: Förankra hos döva och hitta granskare |  |
| O5 | Tack till granskarna | 5 Lansering | Måste | AI klar | S | Granskarna står med namn i appen om de vill. | F1 |
| O6 | Ingen data lämnar mobilen | 2 Prototyp | Måste | Klar | S | Inga konton och ingen server, som i Kluriga kartan. | L1 |

## Lansering

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| P1 | Namn och ikon | 4 Provspel | Bör | Att göra | S | Ett namn och en ikon som inte liknar andra appar. |  |
| P2 | Demofilm | 5 Lansering | Bör | Att göra | M | En film gjord med app-demo-film som visar Passa tecknet. | G1 |
| P3 | GitHub Pages | 5 Lansering | Måste | Klar | S | Appen ligger publikt och går att installera. | L7 |
| P4 | README | 5 Lansering | Måste | Klar | S | Som Kluriga kartans: sorter, trappa, motor, recept och granskning. | L1 |
| P5 | Klassrumsläge | 5 Lansering | Kan | AI klar | M | En lärare kan välja kategorier och visa tecknen på storskärm. | J1 |

## Arbetssätt

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| Q1 | Prognospanel | 2 Prototyp | Bör | Struken | S | planering/index.html visar sprintar, prognos mot faktiskt utfall och loggen över prognosjusteringar, och deployas med sajten. |  |
| Q2 | Kapacitetsmodell för prognoserna | 2 Prototyp | Måste | Struken | M | verktyg/prognos.mjs räknar enligt planering/retro-1.md: C_T, C_O, V, D, G, B med vikt max(1/n, 0,2), est per uppgift = es_eff × k, restprognos med intervall, PARAM- och TOTAL-rader med fyra termer, kommandot modellbyte. Panelen visar det. |  |

## Utseende och förstasida

| ID | Uppgift | Fas | Prio | Status | Storlek | Klart när | Beror på |
|---|---|---|---|---|---|---|---|
| R1 | Spelet som förstasida | 2 Prototyp | Måste | Klar | S | Sajtens rot öppnar spelet direkt. Gamla adressen app/ leder dit. Service workern, manifestet och offline fungerar från roten. Motorns testsida och prognospanelen nås via diskreta länkar i sidfoten. Testat i Node och i Playwright. |  |
| R2 | Designsystem och ny startskärm | 2 Prototyp | Måste | Klar | M | Ett eget, sammanhållet utseende för spelet: färgpalett, typografi, knappar, kort och avstånd som CSS-variabler i en egen fil. Startskärmen (titel, spelare, nivå, STS-rutan) är omgjord med det och ser inbjudande ut på 390 px. Kontrasten klarar WCAG AA (testet uppdaterat), och mindre rörelse respekteras. Inget kopierat. |  |
| R3 | Spelvyn, passa-skärmen och slutskärmen i nya designen | 2 Prototyp | Måste | Klar | M | Spelvyn (tecknaren, svarsknappar, poängrad, Se igen), skärmen Passa mobilen och slutskärmen med topplistan använder designsystemet från R2. Rätt och fel syns tydligt utan att bara lita på färg. Skärmdumpar i 390 px bredd är granskade av testaren, utan konsolfel, och kontrasttestet är grönt. | R2 |
| R4 | STS-rutan och Om din data längre ner | 2 Prototyp | Måste | Klar | S | Startskärmen börjar med titel, kort beskrivning och spelare. Den stora STS-rutan överst är borta: texten om STS, TAKK och ogranskade tecken finns bara längst ner i sidfoten. Om din data ligger också i sidfoten under Starta, inte som ett eget kort mellan nivå och Starta. Inga tester eller kontrastkrav tappas. | R2 |
| R5 | Klistermärkesdesign som i Kluriga kartan | 2 Prototyp | Måste | Klar | M | Spelet och Pluggkort har klistermärkesstil som i Kluriga kartan: himmelsblå bakgrund med prickar, 3px svarta konturer, hårda skuggor (5px 5px 0) som trycks ner när man trycker, fyra accentfärger (korall, mint, lila, sol), rubriker i Lilita One och brödtext i Nunito. Typsnitten ligger lokalt med sina OFL-licenser och finns i precachen. Startskärmen, knapparna och korten ser ut som klistermärken på 390 px. Mörk text på färgade ytor och kontrasten klarar WCAG AA. | R2 |
| R6 | Startskärm med lägeskort och passa-skärm i nya stilen | 2 Prototyp | Måste | Klar | M | Startskärmen följer Kluriga kartans upplägg: titeln i Lilita med kontur och liten lutning plus emblemet, därunder två stora lägeskort i klistermärkesstil, Passa tecknet (sällskapsspel för 2–8, gult, med bomb) och Pluggkort (plugga själv, lila, med antal tecken att lära), under rubriken Plugga själv. Spelkortet är först och störst och leder direkt till spelarinställningen. Spelarraderna är vita kort med fyrfärgsrytm (sol, mint, lila, korall) via :nth-child. Lätt, Medel och Svår är tydliga knappar med role=radio och aria-checked i stället för en rullista. + Spelare är en spökknapp. Den stora gula Starta-knappen sitter längst ner. Hint-texten är kortad. Passa-skärmen fyller hela skärmen med stor spelarbricka och texten "Ge mobilen till X" på färgad bakgrund (body[data-skarm]). Sidfoten med licens och utvecklarlänkar visas bara på startskärmen. Dubblerad CSS (body, main, h1, footer, #laddfel) är borttagen ur index.html. Klart när verktyg/shoot.py tar skärmbilder av start och passa i 390x844 och 1280x800 utan konsolfel, när ett Node-test kontrollerar att index.html inte längre har egna body- och h1-regler, och när kontrasttestet är grönt. Allt går att använda med tangentbord, och text på 200 % zoom bryts utan att något klipps. | R5 |
| R7 | Spelvyn och vinnarskärmen i nya stilen, med god kontrast för tecknaren | 2 Prototyp | Måste | Klar | M | Spelvyn har en toppremsa med en pill för namn och poäng, liv och en pausknapp. Rubriken "Vad betyder tecknet?" syns inte under spelet. Ordet Utkast står bara en gång. Bomben visas i toppremsan. Den blågröna bombramen togs bort här, men en röd puls i skärmens kant kom tillbaka 2026-12-24 (U7). Svarsknapparna är fyra stora knappar i fyrfärg i ett rutnät 2x2 nära tummen, och skuggan klipps inte. Se igen har en kort text på en rad. Tecknarduken har en ljus och lugn yta, inte prickig och inte mättad, med 3px kontur. Ett test mäter att kontrasten mellan dukens yta och tecknarens tröja, hår och kontur är minst 3:1. Appen har bara ett ljust utseende sedan 2026-12-25. Rätt och fel visas med både text och tecken, inte bara färg, och meddelas i en aria-live-region. Vinnarskärmen har en stor pokal och topplistan som kort. Fokus flyttas med preventScroll, så att rubriken "X vann!" syns på 390 och 1280. Klart när verktyg/shoot.py tar skärmbilder av spelrunda, svar och vinnare i 390x844 och 1280x800 utan konsolfel, när svarsknapparna syns utan scroll på 1280x800 och när kontrasttestet är grönt. | R6 |
| R8 | Pluggkort i nya stilen med kort per ämne | 2 Prototyp | Måste | Klar | M | plugg.html har samma rubrik och emblem som spelet. Varje ämne är ett vitt kort med kontur. Varje rad visar hur många tecken man kan, med en stapel (ändrat 2026-12-25, tidigare tre färgade chips). Kryssrutorna har accent-color eller är egna toggles i paletten. Knappen Starta omgång ligger under ämnena och inställningarna och följer med när man skrollar. Övningskortet öppnas i en egen vy med tecknarduken från R7:s recept, alltså ljus yta och god kontrast. Sluta plugga är ett kryss uppe till höger i övningskortet. "Kort 1 · låda 0" är ersatt av enkel text, till exempel "Kort 1 av 12". Dubblerad CSS (body, main, h1, #laddfel, .sr) är borttagen. Klart när verktyg/shoot.py tar skärmbilder av ämneslistan och övningskortet i 390x844 och 1280x800 utan konsolfel, när plugg.test.js fortfarande är grönt och när kontrasttestet är grönt. | R5 |
| R9 | Egna SVG-ikoner och ny appikon | 2 Prototyp | Måste | Klar | S | app/ikoner.js har en svg()-hjälpare med viewBox 24x24 och aria-hidden. Ikonerna har svart kontur, rundade hörn och platt färg från CSS-variabler. Det finns minst rätt, fel, hjärta, bomb, pokal, stjärna, spelare+, se igen, högtalare på och av, tre prickar, paus och stäng. Appikonen app/ikoner/ikon.svg och ikon-maskable.svg är gjorda om i den nya paletten med en hand och pilar, svart kontur och hård skugga, och utan något från Kluriga kartans logga. Manifestet har även PNG i 192 och 512 px, och theme_color och background_color är uppdaterade i manifestet, index.html och plugg.html. Klart när test/ikoner.test.js (Node) kontrollerar att varje ikon ger giltig SVG med aria-hidden och att PNG-filerna finns med rätt storlek, och när pwa.test.js är grönt. | R5 |
| R10 | Mikrointeraktioner, valfritt ljud och ikonerna på plats | 2 Prototyp | Måste | Pågår | M | Textglyferna ✓ ✗ ♥ ★ ⋯ i index.html, plugg.html och spel.js är ersatta av ikonerna från R9. Vid rätt och fel kommer en kort blixt över hela skärmen (mint eller korall, med texten RÄTT! eller FEL!). Nytt innehåll dyker upp med pop, och ett fel ger en kort skakning. Vinnarskärmen har konfetti. Allt är avstängt eller kortat till nästan noll vid prefers-reduced-motion, och skärmläsare får beskedet via aria-live, inte via blixten. Ljuden spelas upp i app/ljud.js med Web Audio (rätt, fel och kort), inga ljudfiler. Ljudet är avstängt från början och slås på med en högtalarknapp. Valet sparas i localStorage, och bombens vibration har en egen inställning som är på från början (U7). Spelet går att spela helt tyst utan att man missar något. Klart när test/ljud.test.js (Node) kontrollerar att ljudet är av från början, att valet sparas och att ingen AudioContext skapas förrän ljudet slås på, och när ett Playwright-test via verktyg/shoot.py tar en skärmbild mitt i blixten och visar att ingen animation körs med reducedMotion: reduce. Inga konsolfel, och kontrasttestet är grönt. | R7, R8, R9 |
| R11 | Ny design: Scenen | 2 Prototyp | Bör | Klar | L | Hela appen får utseendet Scenen: personen som tecknar fyller skärmen mot en ren färg, valen ligger på ett vitt blad nederst och tre flikar (Spela, Plugga, Titta) ersätter korten på startskärmen. Steg 1 är klart: startskärmen med en person som vinkar, flikarna och Pluggkort med ämnesbilder, en fråga och fyra tecknare. Steg 2 är klart: spelet och omröstningen, där varje spelare har en egen färg, och loggan Vinken på startskärmen. Steg 3 är klart: Bokstäver, Meningar, Samtal, där scenen har den tecknandes färg, Möt tecknarna och textsidorna som Om och Tyck till. Appikonen är Vinken och det gamla utseendet är borttaget. test/r11-scenen.test.js är grönt. | R5, R8 |
