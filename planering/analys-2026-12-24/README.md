# Analys av Passa tecknet, 2026-12-24

Tre grundläggande analyser av appen som den såg ut i commit `6751e5c` (2026-12-22), och en genomgång av vad den kan låna från systerspelen.

| Dokument | Fråga | Betyg |
|---|---|---|
| [ux-analys.md](ux-analys.md) | Är appen lätt att förstå och använda? | 3 av 5 |
| [spelupplevelseanalys.md](spelupplevelseanalys.md) | Är det ett bra sällskapsspel? | 2,5 av 5 |
| [larandeanalys.md](larandeanalys.md) | Lär man sig tecken av det? | 2 av 5 |
| [inspiration.md](inspiration.md) | Vad kan lånas från Passa flaggan och Kluriga kartan? | – |

Analyserna är expertgranskningar. Ingen har provspelat, och ingen döv granskare har sett tecknen. Betygen gäller hur appen är byggd, inte hur den upplevs.

## Slutsatsen i korthet

Kärnan är bra. En tur tar tre tryck, tecknarna har personlighet, formen är glad, och appen bygger på rätt princip för inlärning: att användaren själv ska komma på svaret. Pluggkort har ett lådschema och övar åt två håll. Appen är ärlig med att tecknen är utkast.

Tre saker håller tillbaka den:

1. **Spelets vanliga sorter frågar bara på 33 av 215 tecken.** Lätt, Medel och Svår får samma tecken, eftersom leken sorteras med lägst nivå först och matchen är kort. Det drabbar både spelet, som tar slut efter ett par matcher, och lärandet.
2. **Bomben belönar fel sak.** Den smäller hos den som håller mobilen, oavsett svar, och vinnaren utses efter liv. Den som trycker fort utan att titta på tecknet har bäst chans att vinna. Bomben syns dessutom nästan inte, och reglerna förklaras aldrig.
3. **Facit visar ordet men inte tecknet.** Efter svaret står figuren still. Det är just då man lär sig mest av att se tecknet igen.

Systerspelen har redan löst det mesta av punkt 2. I Passa flaggan skickar rätt svar bomben vidare, och fel svar behåller den. Då blir kunskap det som skyddar.

## De åtta viktigaste åtgärderna

| Nr | Åtgärd | Fynd | Insats | När |
|---|---|---|---|---|
| 1 | Låt nivåvalet styra vilka tecken som frågas, gärna så att svårigheten stiger under matchen | S5, L1 | S–M | Före provspel |
| 2 | Spela tecknet i slinga när facit visas, också efter smäll och frikort | L2 | S | Före provspel |
| 3 | Förklara reglerna och gör bomben synlig: Så spelar man, rundstart, puls i skärmens kant, egen smällskärm | U1, U7, S3 | M | Före provspel |
| 4 | Pausknapp med Fortsätt, Ljud och vibration samt Avsluta | U8 | S–M | Före provspel |
| 5 | Dölj det som är trasigt eller kan lära fel: Hur många?, Pussla meningen, Bara munnen. Rätta Fråga eller inte? | U4, U12, L10 | S | Före provspel |
| 6 | Pröva "rätt svar skickar bomben vidare, fel svar behåller den" mot dagens regler | S1 | M | I provspel |
| 7 | Rätta lådschemat efter Kluriga kartan: Öva ändå, de två riktningarna, missade kort i samma omgång | L6 | M | Efter provspel |
| 8 | Pluggkorts startsida på en skärm, med ett begrepp och ett tal | U16, U17 | M | Efter provspel |

Bokstaven visar rapporten: U för UX, S för spelupplevelse, L för lärande. Insats: S är högst en dag, M två till fem dagar, L en till två veckor.

Åtgärd 1 till 5 gör att provspelen (N2) prövar spelet och inte dess luckor.

## Åtgärdat sedan analysen

| Fynd | Vad som är gjort |
|---|---|
| L2 | Tecknet spelas i slinga under facit, också efter en smäll. Med bomb visas facit i 4 sekunder efter ett fel svar (S1). Orden under tecknen i Pluggkorts rutnät återstår. |
| L1, S5 | Lätt ger tecken ur nivå 1–3, Medel 1–6 och Svår 1–10, och tecknen blir svårare under matchen. Rundsorterna tar ännu inte hänsyn till nivå. |
| L10 | Bara munnen är dold tills granskare har godkänt munnen för minst fyra tecken. Fråga eller inte? väljer bara riktiga frågor. Pussla meningen är dold (U12), och granskningen väntar på F1. |
| U1 | Så spelar man ligger i upplägget, och skärmen före första frågan säger det viktigaste. |
| U7 | Skärmens kant pulserar medan bomben tickar. Vibrationen har en egen inställning som är på från början, och smällen visar PANG!. |
| S3 | Smällen har en egen skärm: PANG!, vem som tappade ett liv eller är ute, det avbrutna tecknet i slinga med ordet, och allas hjärtan. Att bomben stod still under facit och överlämning ersattes av S1. |
| U11 | Bomben står still medan rutan Tecknet ser fel ut är öppen, så spelet byter inte skärm bakom den. Knapparna i rutan är minst 44 px höga. |
| S7, U3 (delvis) | Sorterna är brickor med en rad om vad man gör. Flera kan väljas och blandas fråga för fråga, och valet finns kvar till nästa gång. När en hel mening eller flera tecken visas börjar bomben ticka först när allt har visats. Spegelns sidovy är 50 grader, så ansiktet syns. Fråga eller inte? ger 1 poäng. Meningar och ord kommer inte tillbaka förrän de andra har visats, och Bokstavera stavar mest ord i stället för namn. I Svara i tecken visas frågan på svenska för domaren när svaret är gjort. Att Starta ligger långt ner återstår (U3). |
| U4 | Hur många? är dold tills alla tal 0–20 har recept, och öppnas då av sig själv. |
| U12 | Pussla meningen är dold. Layouten och de alltid omvända meningarna med två tecken är inte lagade. |
| L4 | Minst två av tre felsvar kommer ur samma kategori som rätt svar, på alla nivåer. På de högre nivåerna väljs det tredje efter hur tecknet ser ut. |
| U8 | Pausknapp på varje skärm i matchen, med Fortsätt, tidsgräns, ljud, vibration och Avsluta match. Bakåtknappen öppnar samma ruta. Matchen sparas, och en ny match skriver inte över den utan fråga. |
| U22 | Tidsgränsen ligger öppet i upplägget och i pausrutan, med tiderna utskrivna, och ett byte gäller direkt. |
| U6 | En pausad match behåller sin sort, och turen börjar inte om hos första spelaren. Valda sorter finns kvar mellan besök (S7). |
| U16 | Pluggkorts startsida har en tät rad per ämne, och Starta omgång ligger fast i nederkanten. Inställningar och listan över alla tecken är hopfällda. |
| U17 | Ett tal och en definition: "Du kan N av 215 tecken". Ämnenas tal räknas likadant, och "sitter" och "på tur" är borta. Under knappen står vad omgången innehåller. |
| L3 | Pluggkort visar ett nytt tecken i slinga med ordet och uppmaningen att göra det själv. Först två andra kort senare kommer det som fråga. I spelet räcker facit (L2). |
| S4 | Matchen är delad i rundor. En runda slutar när bomben smäller, och nästa stubin är 15 procent kortare. Ny runda och två kvar ropas ut. Stubinernas längd kommer nu från S1. |
| S6 (delvis) | Under facit står Gör tecknet tillsammans!, så att alla är med. När flera sorter är valda väljer den som förlorade rundan om nästa runda ska vara en viss sort eller blandad. Mottagaren är slumpad sedan S1. Det lugna läget finns som Hemlig omröstning (I6). |
| L5 | Ett tecken som blev fel, hoppades över eller avbröts av bomben kommer tillbaka till samma spelare två egna frågor senare, högst två gånger. Slutskärmen har rutan Tecken att öva, och Plugga de här går rakt in i en omgång med dem. Annars kommer de först nästa gång man öppnar Pluggkort. |
| L6 | Varje tecken har ett kort som båda hållen flyttar. Ett missat kort kommer igen efter tre andra, ett nytt en gång till efter fyra, och högst fem tecken är under inlärning samtidigt. Öva ändå flyttar inte upp något. Med en omgång om dagen kommer alla 215 tecken med på omkring 55 dagar (förr 150) om allt blir rätt, och 100 dagar vid 90 % rätt. |
| U3 | Starta ligger kvar i nederkanten medan man rullar i inställningarna. På mycket låga skärmar ligger den sist i sidan. Sorterna är brickor sedan S7. |
| U5 | Dölj utkast visas först när det finns granskade tecken. |
| U9 | Toppraden visar spelarens val med ord, till exempel Medel. Efter svaret visas tecknets ämne utan siffra. |
| U13 | Uppgiften står under tecknaren i varje sort. Överlämningsknappen säger tecknet, meningen, ordet eller vad som kommer, och med flera sorter står det vilken sort det blir. |
| U15 | Om-sidan listar allt som sparas, säger var tidsgränsen finns och medger att det inte finns någon kontaktadress än. Ägaren behöver välja en. |
| L12 | Ett frivilligt självtest visar tio tecken utan alternativ, och samma tio en vecka senare. Varje svar loggas lokalt med tid, sort eller riktning och valt svar. Dela i Tyck till kan ta med en sammanfattning utan namn. Svåraste tecknen säger osäkert under tio försök. |
| L13 | Startsidan säger STS, inte TAKK, och att spelet inte ersätter en kurs. Startsidan och slutskärmen länkar till Så hittar du en kurs på Om-sidan. |
| U19 | Ordkorten i Pluggkort visar rätt och fel med bock, kryss och olika ramar, inte bara med färg. |
| U20 | På liggande mobil, surfplatta och dator står tecknaren till vänster och svaren till höger. Tecknaren växer med skärmen. |
| L11 | Fråga eller inte? och Bokstavera visas i närbild, så att ansiktet och handen blir ungefär 1,5 gånger så stora. Bara munnen hade redan närbild. |
| U21 | När frågan visas ligger fokus på svaren, och ett tryck på Tab når det första. Det ligger inte på själva knappen, för då skulle ett nedtryckt Enter svara direkt. |
| U23 | Med 150 och 200 % text bryts raderna i spelvyn i stället för att gå utanför skärmen. |
| U24 | Axe-testerna kör även wcag21a, spelvyn före svaret och 320 × 568. Namnet på Se igen börjar nu med den synliga texten. |
| U14 | Slutskärmen säger varför vinnaren vann, till exempel Sist kvar, med 2 liv. Revansch och Nya spelare syns alltid. |
| S9 | Den som kom sist väljer sort till revanschen, och tecknen fortsätter där förra matchen slutade. Dagens vinster visas och sparas i webbläsaren i tolv timmar. |
| L7 | Under facit står Gör tecknet tillsammans! (S6). I Pluggkort spelas tecknet igen efter ett fel, med uppmaningen att göra det själv. Om-sidan och konceptet säger att appen övar att känna igen tecken, inte att göra dem. Inget nytt läge. |
| L8 (delvis) | Schemat förklaras i tre korta meningar på startsidan, och efter varje svar står när kortet kommer igen. Någon bild av framstegen över tid finns inte. |
| U18 | Räknaren visar "Kort 5 · 3 rätt · 1 fel". Pausen och slutet visar antal rätt och fel, hur många tecken man kan och vilka ord som blev fel. |
| U25 | Granskningssidan har paus, fart, tre vinklar och ett reglage för platsen i tecknet. Vanliga fel kryssas i, så att man slipper skriva svenska. Nästa som är kvar hoppar till nästa tecken utan beslut, och en delad fil går att läsa in på sidan. Projektet läser in filen med `verktyg/granskning-in.mjs`. Slutskärmen länkar till Tyck till, startsidan till Möt tecknarna och Svåraste tecknen, och Om-sidan till granskningen. Instruktioner på teckenspråk återstår. |
| S1, S2, S8, S10, U2, U10 | Ägarens val 2026-12-25: bomben fungerar som i systerspelet Passa flaggan. Rätt svar skickar mobilen vidare i slumpad ordning, fel svar visar facit i 4 sekunder och ger en ny fråga till samma spelare. Bomben tickar hela rundan, också medan mobilen skickas. Första stubinen är 2–4 minuter och den kortaste 30 sekunder. Ungefär var tionde fråga är ett frikort som kommer av sig självt. Sist kvar vinner och poängen är borta. I 1 500 simulerade matcher med fyra spelare som svarar rätt i 95, 70, 50 och 25 procent av frågorna vann de 53, 29, 15 och 2 procent, mot 22, 24, 27 och 28 förut. En sådan match tar ungefär 19 minuter i simuleringen. Tiderna är inte prövade i provspel. |
| Kategorier | Ägarens önskemål 2026-12-25: namn man förstår (Räddning heter Hälsa och be om hjälp), Ja och nej ihop med Frågor, och mamma, pappa, glad och där flyttade dit man letar. |
| I6 | Ägarens val 2026-12-25: läget Hemlig omröstning, som i Passa flaggan (`app/omrostning.js`). Mobilen går runt, alla svarar i hemlighet på samma fråga och satsar 1–3 poäng. Sedan läggs mobilen i mitten och allas svar visas, med tecknet i slinga och Gör tecknet tillsammans! 5, 10 eller 15 frågor, ingen bomb och ingen tidsgräns. Skillnader mot förlagan: alla får fyra alternativ, frågorna kommer från snittet av spelarnas nivåer (avrundat nedåt), och sorten Svara i tecken är inte med, eftersom en annan spelare dömer öppet där. |
| Mörkt läge | Borttaget 2026-12-25. Det som analysen säger om mörkt läge (fokusringen, platshållartexten och testerna) gäller därför inte längre. |

## Det som bara människor kan lösa

| Vad | Backlogg | Varför det väger tungt |
|---|---|---|
| Döva granskare | F1 | Inget tecken är granskat. Allt som rör tecknens riktighet väntar på detta. |
| Provspel | N2 | Om spelet är roligt går inte att räkna ut. |
| Mätning av inlärning | N4 | Konceptets tes är inte prövad. Lärrapporten föreslår ett enkelt mått (L12). |
| Riktiga telefoner | L3 | Allt är kört i Chromium på en server. |
| Frekvenslistan | A2 | Tesen om vanliga tecken först går inte att följa utan den. |

## Frågor till ägaren

1. **Ska bomben kopplas till svaret?** Det ändrar spelets kärna. Se spelrapporten S1 och inspiration I1. Besvarad 2026-12-25: ja, som i Passa flaggan.
2. **Ett läge eller två?** Ett lugnt läge där alla svarar på samma tecken passar lärandet bäst, men går emot beslutet 2026-12-21. Se inspiration I6. Besvarad 2026-12-25: två, det lugna som Hemlig omröstning i Passa flaggan.
3. **Ska någon teckna själv?** Stafett och Teckna själv är borttagna. Lärrapporten L7 föreslår lättare varianter inom dagens läge.
4. **Ska ensamspelet finnas?** Texten lovar det, logiken finns, men det går inte att nå. Se S10. Texten lovar det inte längre, utan länkar till Pluggkort.
5. **Ska Bara munnen döljas tills munrörelserna är granskade?** Se L10.

## Backloggen och appen säger olika

Under arbetet syntes några punkter där backloggen eller appens egna texter inte stämmer med appen:

- **M1, Spelbart helt utan ljud (Klar):** bomben har inget ljud, men den syns knappt heller, och vibrationen kräver att ljudet är på (U7).
- **M3, större text bryter inte sidan (Klar):** vid 150–200 % blir det vågrät rullning i spelvyn (U23).
- **R7 beskriver en pausknapp** i toppremsan. Den finns sedan 2026-12-25 (U8).
- **R8 säger att Starta omgång följer med** när man rullar. Det gör den sedan 2026-12-25 (U16).
- **Om-sidan** nämner en topplista som inte sparas och saknar kontaktväg (U15).
- **Axe-testerna** saknar taggen `wcag21a`, så ett verkligt fel går igenom (U24).

## Så gjordes analysen

1. **Kartläggning.** Sex områden gicks igenom: start och upplägg, spelrunda, sorter, pluggkort, innehåll samt tillgänglighet. Appen kördes i Chromium med mobilmått, och koden lästes parallellt. Det gav 150 iakttagelser med hänvisning till fil och rad, och omkring 850 skärmbilder.
2. **Kontroll.** De påståenden som slutsatserna vilar på är kontrollerade en gång till direkt mot koden.
3. **Simulering.** Spelets och pluggkortens egen logik är körd med låtsasklocka för att se vad reglerna leder till. Skripten ligger i [underlag](underlag/) och körs med `node`.
4. **Systerspelen.** Passa flaggan och Kluriga kartan är lästa och genomspelade.
5. **Bedömning.** Iakttagelserna är vägda mot Nielsens heuristiker och WCAG 2.2 (UX), MDA, flow och självbestämmandeteorin (spel) och forskning om minne och övning (lärande).

## Begränsningar

- **Ingen har spelat.** Allt om känsla, tempo och glädje är hypoteser.
- **Tecknens riktighet är inte bedömd.** Det kan bara döva tecknare göra.
- **Bara Chromium utan skärm.** Inga riktiga telefoner, ingen skärmläsare, inget riktigt ljud och ingen riktig vibration.
- **Simuleringarna bygger på antagna tider** för hur fort människor spelar. De visar vad reglerna leder till, inte vad människor gör.
- **En granskare.** Rapporterna är skrivna av en AI-assistent i en session. Ingen oberoende motläsning är gjord. Nyckelpåståenden är kontrollerade mot koden, men enskilda uppgifter kan vara fel.
- **Ögonblicksbild.** Allt gäller commit `6751e5c`.

## Skalor

| Mått | Skala |
|---|---|
| Betyg | 1 saknas eller motverkar syftet, 2 svagt, 3 godkänt, 4 bra, 5 mycket bra |
| Allvar | 1 kosmetiskt, 2 litet, 3 stort, 4 kritiskt (rätta före provspel) |
| Säkerhet | hög (sett i körning och i kod), medel (bara det ena), låg (tolkning) |
| Insats | S högst en dag, M två till fem dagar, L en till två veckor |

## Filer

| Fil | Innehåll |
|---|---|
| `ux-analys.md` | 25 fynd, U1–U25 |
| `spelupplevelseanalys.md` | 10 fynd, S1–S10 |
| `larandeanalys.md` | 14 fynd, L1–L14 |
| `inspiration.md` | 9 lån i spelidé (I1–I9) och 8 i design (D1–D8) |
| `bilder/` | Sju jämförelsebilder |
| `underlag/` | Simuleringsskript: `a-risk.js` och `b-strategi.js` för spelet, `sim-plugg.js` för lådschemat |

Mappen ligger under `planering/` och följer därför inte med till den publika sajten.
