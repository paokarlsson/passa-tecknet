# Lärandeanalys av Passa tecknet

Analysen gäller appen i commit `6751e5c` (2026-12-22). Den bedömer hur väl appen stöder inlärning, utifrån vad forskningen säger om minne och övning. Den mäter inte vad någon faktiskt har lärt sig, eftersom ingen har spelat än. Läs [README.md](README.md) först för metod och skalor.

**En viktig gräns:** Jag bedömer inte om tecknen är rätt. Alla 215 tecken är ogranskade utkast, och bara döva granskare kan avgöra om de stämmer. Allt nedan handlar om hur appen lär ut, inte om vad den lär ut är riktigt.

## Sammanfattning

Appen gör en sak helt rätt: den låter användaren plocka fram svaret ur minnet i stället för att bara titta. Det är den övningsform som har starkast stöd i forskningen. Pluggkort har dessutom ett lådschema som sprider repetitionen över dagar, övar åt två håll och har felsvar som liknar det rätta.

Men flera saker gör att övningen ger mindre än den kunde:

1. **Spelets vanliga sorter övar 33 av 215 tecken.** Alla nivåer får samma tecken. Resten kommer aldrig som fråga där.
2. **Facit visar ordet men inte tecknet.** I spelet ser man tecknet en gång i tre sekunder. Efter svaret står figuren still.
3. **Ingen visar tecknet innan det förhörs,** varken i spelet eller i Pluggkort.
4. **Lådschemat har tre fel** som gör att kort räknas som inlärda för tidigt och att halva övningen inte styr schemat.
5. **Ingen övar att teckna själv.** Konceptets egen tes är att händerna behövs för att minnet ska fästa.
6. **Spelets bomb belönar den som inte tittar** (spelrapporten S1).
7. **Innehållet är ogranskat,** och några sorter förhör på sådant som är maskingjort eller rättar fel.

Punkt 1, 2 och 4 är billiga att rätta och ger mycket.

**Samlat betyg: 2 av 5.** Rätt grundidé, men i dag övar appen lite, kort och på för få tecken.

## Metod och avgränsningar

- **Underlag.** Kod och data är lästa (`app/spel.js`, `app/kort.js`, `app/plugg.js`, `data/`). Spelet och Pluggkort är körda i Chromium, bland annat över flera låtsasdagar. Schemat är simulerat med appens egna moduler.
- **Måttstock.** Sex väl belagda principer för inlärning:
  - *Framplockning:* att försöka minnas ger bättre minne än att läsa om (Roediger och Karpicke 2006).
  - *Utspridd repetition:* samma övning ger mer om den sprids över tid (Cepeda m.fl. 2006).
  - *Återkoppling:* besked som visar det rätta svaret och förklarar skillnaden hjälper mest (Hattie och Timperley 2007).
  - *Önskvärda svårigheter:* övning som kräver ansträngning fäster bättre, så länge den går att klara (Bjork 1994).
  - *Variation:* blandad övning med olika exempel ger kunskap som håller i nya lägen.
  - *Egen produktion:* att själv göra något ger ett annat och ofta starkare minne än att känna igen det.
- **Teckenspråkets delar.** Ett tecken byggs av handform, läge, rörelse och riktning, tillsammans med mun och ansikte. Jag har sett efter om appen gör de delarna synliga och övar dem.
- **Konceptets egna påståenden** om frekvens och om att teckna själv återges som konceptet skriver dem (`docs/koncept.md`). Jag har inte kontrollerat källorna bakom.
- **Inte gjort:** mätning av inlärning (backloggens N4), provspel, bedömning av tecknens riktighet.

Skalan för allvar, säkerhet och insats är samma som i UX-rapporten.

## Betygskort

| Princip | Betyg | Kort motivering |
|---|---|---|
| Framplockning | 4 | Varje tur och varje kort är ett förhör. Men spelet har lätta felsvar. |
| Återkoppling | 3 | Tydligt och direkt, med text och ikon. Men tecknet visas inte igen. |
| Utspridd repetition | 2 | Lådschema finns i Pluggkort, med tre fel. Spelet saknar repetition. |
| Urval och progression | 2 | Spelet: 33 tecken, ingen stegring. Pluggkort: alla 215, i fast ordning. |
| Egen produktion | 1 | Borttagen. Kvar finns Dagens tecken och nick eller huvudskakning i en sort. |
| Synliga delar (hand, mun, ansikte) | 2 | Handen syns bra. Mun och ögonbryn är några få bildpunkter. |
| Variation | 4 | Sex tecknare, växlande hand, flera vinklar och sorter |
| Ärlighet och ramar | 4 | Utkast märks överallt, lexikonlänk finns. Men "inte TAKK" står bara i sidfoten. |
| Mätbarhet | 2 | Andel rätt per tecken och mobil. Ingen tid, ingen spelare, ingen mätning före och efter. |
| Granskat innehåll | – | 0 av 215 tecken granskade. Går inte att betygsätta. |

## Styrkor att bevara

1. **Förhör i stället för visning.** Både spelet och Pluggkort bygger på att användaren ska komma på svaret. Det är rätt grund.
2. **Två riktningar i Pluggkort.** Tecken till ord och ord till tecken ("Vem säger tack?") övar både att förstå och att känna igen formen.
3. **Felsvar som liknar rätt svar i Pluggkort.** De tas ur samma kategori och sedan samma handform (`app/pluggriktning.js:115-151`). Exempel från körning: "igen, hej, hejdå, hjälp". Då måste man verkligen kunna tecknet.
4. **Sex olika tecknare.** Samma tecken ses på olika kroppar, i olika åldrar, höger- och vänsterhänt. Det tränar igenkänning i verkligheten, där ingen tecknar exakt som i en lärobok.
5. **Direkt och tydlig återkoppling.** Rätt svar skrivs alltid ut. Två sorter förklarar också varför: "Det var en fråga: ögonbrynen var lyfta."
6. **Ärlighet.** Märket Utkast på varje tecken och länken till Svenskt teckenspråkslexikon efter svaret gör att användaren kan kontrollera mot en riktig källa.
7. **Korta pass.** Högst 20 kort per omgång, sedan paus.
8. **Dagens tecken.** Slutskärmens "gör det tillsammans" är appens enda produktionsmoment, och det är socialt.
9. **Fart och vänsterhänt går att ställa in.** Den som behöver se långsammare kan det.

## Fynd

### L1. Spelets vanliga sorter övar bara 33 av 215 tecken

Allvar 4 · säkerhet hög · insats S–M

Leken blandas och sorteras sedan med lägst nivå först. En match är tio frågor per spelare, och leken byggs om inför varje match (`app/spel.js:436-445`, `app/index.html:1540`). Nivå 1 har 33 tecken. Alla frågor i sorterna Vanlig, Spegeln och Snabbare och snabbare kommer därför ur nivå 1, oavsett om spelaren valde Lätt, Medel eller Svår. Simulering: 9 000 av 9 000 frågor på nivå 1, 33 olika tecken. Några rundsorter, som Udda fågeln, drar ur fler tecken, men utan hänsyn till nivå.

De 89 tecknen på nivå 8–10 (Djur, Hemma, skola och jobb, Resa och väder, Beskrivande ord) kan inte ens i teorin bli fråga i de vanliga sorterna, eftersom Svår slutar på nivå 7.

Hjälptexten säger "Lätt börjar med vanliga tecken". Nivå 1 är kategorierna Räddning och Pekningar och personer, med tecken som granne, herre och vuxen. Urvalet bygger på kategori, inte på hur vanliga tecknen är.

*Förslag:* Dra frågorna ur spelarens nivåspann. Lätt 1–3, Medel 1–6 och Svår 1–10 skulle ge 45, 115 och 215 tecken. Låt gärna nivån stiga under matchen. Se inspiration I3.

### L2. Facit visar ordet men inte tecknet

Allvar 4 · hög · S

I spelet spelas tecknet en gång, i 2,7–4,1 s på Medel. Efter svaret står figuren i viloläge, och knappen Se igen stängs av (`app/index.html:1345`). Enda vägen till tecknet är en länk till en annan webbplats.

Det är precis när man får veta svaret som man lär sig mest av att se tecknet. Då kan man koppla ihop form och betydelse. Vid ett fel är det enda tillfället att rätta sin bild. I dag får spelaren ordet "oss" men har redan glömt hur tecknet såg ut.

Samma lucka finns på fler ställen:

- En fråga som bomben avbryter får inget facit alls.
- Ett tecken som hoppas över med frikort förklaras inte.
- Efter ett fel på ord till tecken i Pluggkort står "Fel, rätt svar är tecken B". Vad de tre andra tecknen betydde visas aldrig (`app/plugg.html:581`).
- Bara munnen visar aldrig tecknet med händer.

*Förslag:* Spela tecknet i slinga under facit, i lugn fart, tills spelaren trycker Nästa. Skriv ordet under varje ruta i rutnätet efter svaret. Det är den enskilt billigaste förbättringen för lärandet.

### L3. Tecknet visas aldrig innan det förhörs

Allvar 3 · hög · M

Första mötet med ett tecken är alltid en fråga. En ny användares första pluggkort är "Vilket ord är tecknet?" och det andra "Vem säger tack?" med fyra tecken som aldrig har visats (`app/plugg.html:752-848`).

Att gissa först kan fungera, om gissningen följs av tydlig återkoppling. Men här saknas just den (L2). I spelet går gissningen dessutom ofta att klara utan att titta på tecknet (L4). Den som börjar från noll får alltså en lång rad fel utan att någon visar hur det ska vara.

*Förslag:* Visa nya pluggkort första gången: tecknet i slinga, ordet, och uppmaningen "Gör tecknet själv". Förhör först därefter, några kort senare. I spelet räcker L2.

### L4. Spelets felsvar går att sålla bort utan att kunna tecknet

Allvar 3 · hög · S

Spelet rangordnar felsvar efter likhet: handform, läge, riktning och kategori (`app/spel.js:44-56`). Men på Lätt och Medel är likhetsgraden satt så lågt att 60 av 60 undersökta felsvar hade likhet noll och kom ur andra kategorier. Till tecknet för "långsam" var alternativen "hund", "gammal" och "simma". De mest lika felsvaren används bara på nivå 10, som ingen spelare får.

Flerval mäter igenkänning, och med olika sorters ord räcker det ofta att uppfatta ungefär vad tecknet föreställer. Användaren får känslan av att kunna, utan att kunna skilja tecknet från sina grannar. Konceptet säger själv att felsvaren ska ha "samma handform, samma läge eller samma kategori".

*Förslag:* Använd Pluggkorts sätt att välja felsvar också i spelet. Minst ett felsvar bör alltid komma ur samma kategori.

### L5. Fel svar leder inte till ny övning i spelet

Allvar 3 · hög · M

Ett tecken som besvaras fel kommer inte tillbaka i matchen, och nästa match minns ingenting (`app/spel.js:427-459`). Spelet sparar rätt och fel per tecken men använder inte uppgifterna. Slutskärmen listar inte vad som missades. Spelet och Pluggkort delar inga framsteg åt något håll (`app/statistik.js`, `app/plugg.html:262-269`). Sidan Svåraste tecknen finns, men den nås bara från Om-sidans sidfot, och tecknen går varken att se eller öva därifrån.

*Förslag:*
- Låt ett missat tecken komma tillbaka senare i samma match.
- Visa "Tecken att öva" på slutskärmen, med knappen "Plugga de här" som lägger dem först i Pluggkort.
- Låt tecken som missats i spelet räknas som på tur i Pluggkort.

### L6. Lådschemat har tre fel

Allvar 4 · hög · M

Konceptet säger att Pluggkort ska ha "Kluriga kartans lådschema". Passa tecknets schema avviker på tre punkter, och på alla tre är Kluriga kartans lösning bättre.

**a) Halva övningen styr inte schemat.** Svar på ord till tecken sparas under en egen nyckel och rör inte grundkortet (`app/plugg.html:888-892`). Kön byggs bara av grundkorten. Efter 20 kort om 20 olika tecken stod det "205 nya", eftersom bara tio tecken hade fått ett grundkort. Tecknet "vi" besvarades rätt fyra gånger över tre dagar och räknades fortfarande som nytt. Ett fel på ord till tecken ändrar inte när tecknet kommer tillbaka.

**b) Öva ändå flyttar upp kort utan väntetid.** När inget är på tur ger knappen de svagaste korten, och varje rätt svar flyttar kortet en låda upp (`app/plugg.js:210-216`). Med ämnet Frågor (tre tecken) gav 25 svar på några minuter: ett kort i låda 5 (åter om 16 dagar), två i låda 4 och "3 tecken sitter". Hela poängen med lådor är att tiden mellan gångerna gör arbetet. Här går det att klicka sig till "sitter" på några minuter.

**c) Ett missat kort kommer inte tillbaka i samma omgång.** Fel svar ger låda 0, men kortet visas först vid nästa påfyllning. I en körning kom "hej" fel som kort 1 och åter som kort 21. Nya kort släpps dessutom in utan tak, så en nybörjare kan få 20 nya tecken i rad.

Kluriga kartan (`js/kort.js`) gör så här: ett fel kort kommer igen efter tre andra kort, ett nytt rätt kort en gång till efter fyra, högst fem kort är under inlärning samtidigt, och Öva ändå flyttar inte upp ett kort som inte var på tur.

En simulering med appens egna moduler (`underlag/sim-plugg.js`) pekar på hur mycket a) kostar. Med en omgång om dagen och alla rätt tar det omkring 150 dagar innan alla 215 tecken har fått ett grundkort. Med 90 % rätt fyller repetitionerna hela omgången, och nya tecken slutar komma: efter 600 dagar var alla tecken ännu inte införda. Om de två riktningarna delade kort skulle det ta omkring 55 respektive 85 dagar. Siffrorna är ungefärliga.

*Förslag:* Ta över Kluriga kartans schema. Låt båda riktningarna höra till samma kort, eller låt båda styra kön. Se inspiration I7.

### L7. Ingen övar att teckna själv

Allvar 3 · hög (att det saknas), låg (hur mycket det betyder) · M

Konceptet bygger på tesen att den som formar tecknet med egna händer minns det bättre. Både Stafett och Teckna själv är borttagna, efter beslut 2026-12-21 (backloggens G4 och I10). Kvar finns Dagens tecken på slutskärmen och sorten Svara i tecken, där svaret är en nick eller en huvudskakning. All annan övning är att känna igen.

Att förstå ett tecken och att kunna göra det är olika kunskaper. Appen övar i dag bara den första. Det är ett rimligt val för ett sällskapsspel, men då bör appen säga det, och konceptet bör ändras så att det stämmer.

*Förslag som inte kräver nya lägen:*

- Texten "Gör tecknet tillsammans!" medan tecknet går i slinga under facit (L2).
- "Gör tecknet själv" när ett nytt pluggkort visas första gången (L3).
- Utveckla Svara i tecken: spelaren ser ett ord, tecknar det för bordet, och bordet dömer mot facit.

### L8. Schemat och framstegen förklaras inte

Allvar 2 · hög · S–M

Orden "sitter", "på tur" och "nya" förklaras inte, och "sitter" räknas på två sätt på samma skärm (UX-rapporten U17). Inget säger när ett kort kommer tillbaka. Omgången slutar utan besked om rätt och fel. Det finns ingen bild av framstegen över tid.

Den som ska orka plugga i veckor behöver se att det går framåt och förstå varför ett kort kommer tillbaka. Kluriga kartan säger det i en mening: "Svarar du fel kommer kortet snart igen. Kan du det kommer det tillbaka efter några dagar, sedan allt mer sällan."

*Förslag:* Den meningen, ett tal ("Du kan N av 215") och raden "Kortet kommer igen i morgon" efter varje svar.

### L9. Innehållet följer inte konceptets tes om vanliga tecken

Allvar 3 · hög · L, och väntar på en människa

Konceptet vill börja med de vanligaste tecknen. Så ser läget ut:

| Del | Mål | Läge |
|---|---|---|
| Tecken | cirka 300 | 215 |
| Frekvenslista (`data/frekvens.json`) | 300 tecken med andel | Tom. Väntar på att en människa kontrollerar källa och licens (A2). |
| Limpaketet, de 50 vanligaste funktionstecknen | 50 | 15 har recept. Bland annat här, min, hur, men, ha, vill och kan saknas. |
| Kategorierna Tid och Siffror | ingår | 0 tecken (B12 pågår) |
| Nivå 5 | 30 tecken | 0 |
| Meningar | 60 | 68. 42 av dem ligger över nivå 4, och sorterna tar inte hänsyn till nivå. |
| Handalfabet | 29 bokstäver | 29, ogranskat. Ordlistan i Bokstavera använder 11 av dem. |

Det mesta här väntar på beslut och källor som bara ägaren kan ge.

*Förslag:* Tills frekvenslistan finns: skriv "enkla tecken" i stället för "vanliga tecken" i hjälptexten. Lägg limpaketets tecken först bland nya recept.

### L10. Ogranskat innehåll förhörs som om det vore säkert

Allvar 4 för publicering · hög · S för avgränsningen, resten väntar på F1

Ingen döv granskare har sett tecknen (`data/granskning.json`: 215 utkast, noll granskare). Appen är ärlig om det. Men på tre ställen går den längre än underlaget bär:

- **Bara munnen** förhör på munrörelser, och 209 av 215 är maskingjorda ur det svenska ordets bokstäver (`docs/receptformat.md:146-185`). Om de stämmer med hur munnen rör sig i teckenspråk vet ingen.
- **Fråga eller inte?** rättar påståendet "Jag är glad." som en fråga, eftersom urvalet bara ser på ögonbrynen och inte på om meningen är en fråga (`app/sorter.js:252-256`).
- **Pussla meningen** visar meningar med två tecken alltid omvända och visar aldrig vad meningen betyder. Det spelaren lär sig är att byta plats på bitarna, inte teckenspråkets ordföljd.

Risken är att användare lär sig fel och tar det med sig. För ett inlärningsspel är det värre än att inte lära ut alls.

*Förslag:* Dölj Bara munnen tills munrörelserna är granskade, eller märk sorten tydligt som ett experiment. Rätta urvalet i Fråga eller inte?. Be granskarna börja med nivå 1 (33 tecken) och de 16 meningarna i Fråga eller inte? och Svara i tecken. Säg redan på startskärmen att tecknen är utkast och att appen inte ersätter en kurs.

### L11. Mun, ansikte och bokstavering syns för dåligt för att läras

Allvar 2 · medel · M

Spelets duk är 344 px bred på en vanlig mobil. Huvudet blir omkring 68 px brett och munnen omkring 16 px. Ögonbrynslyftet i Fråga eller inte? är två till tre bildpunkter. I tecken nära ansiktet täcker handen munnen. I Bokstavera är handen omkring 60 px bred och varje bokstav visas i en halv sekund. I Spegelns sidovy syns tecknaren snett bakifrån, utan ansikte.

På små mobiler krymper duken till 176 px, och då halveras allt detta. Mätningarna är gjorda på stillbilder i Chromium, inte på film eller telefon.

*Förslag:* Närbild i de sorter där det är poängen: ansiktet i Fråga eller inte? och Bara munnen, handen i Bokstavera. Större duk på stora skärmar (U20).

### L12. Det går inte att se om någon lär sig

Allvar 2 nu, 3 när tesen ska prövas · hög · M

Appen sparar andel rätt per tecken (per mobil, inte per spelare, utan tidpunkt och utan vilket felsvar som valdes) och låda per kort. Meningssorterna, Udda fågeln och Bokstavera sparas inte alls.

Sidan Svåraste tecknen visar ett tecken efter tre försök. Med fyra alternativ får den som gissar helt blint minst två rätt av tre i 16 % av fallen, och den som kan tecknet till 80 % får högst ett rätt av tre i 10 % av fallen. Tre försök räcker alltså inte för att säga något om ett tecken.

Ingen mätning före och efter finns (N4). Sidan `matning.html` mäter bildfrekvens, inte lärande.

*Förslag, utan server och konton:*

- Spara tidpunkt, riktning och valt svar för varje svar, lokalt.
- Ett frivilligt självtest om tio tecken utan alternativ ("Vad betyder tecknet?", visa facit, "Kunde / Kunde inte"), som görs dag 0 och dag 7. Det ger N4 ett mått.
- Låt Dela på Tyck till ta med en sammanfattning utan namn, så att provspelen ger data.
- Kräv fler försök, eller visa osäkerheten, på Svåraste tecknen.

### L13. Vad appen är, och inte är, står för undanskymt

Allvar 2 · hög · S

Att det gäller svenskt teckenspråk står i startskärmens sidfot i 14,5 px. "Inte TAKK" och "ersätter inte kurs eller döva lärare" står på Om-sidan och i undersidornas sidfötter, men inte på startskärmen och inte i spelet. Appen pekar inte vidare till kurser, föreningar eller andra vägar att lära sig av döva.

*Förslag:* En rad på startskärmen och på slutskärmen: "Vill du lära dig mer? Så hittar du en kurs." Det passar också förankringen hos dövrörelsen (F1).

### L14. Mycket varierar samtidigt för en nybörjare

Allvar 1 · låg · fråga till provspelen

Varje fråga har ny tecknare, växlande hand och, på Medel och Svår, sned vinkel. Tecknet visas en gång i tre sekunder medan bomben tickar. Variation är bra för den som redan har en bild av tecknet. Men för den som ser ett tecken för första gången kan det bli för mycket på en gång. Lätt har redan lägre fart och rak vinkel, vilket är rätt tänkt.

*Förslag:* Fråga i provspelen. Om nybörjare inte hinner uppfatta tecknen: låt Lätt visa tecknet två gånger och hålla samma hand.

## Prioriterad åtgärdslista

**Före provspel (N2):**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 1 | Spela tecknet i slinga under facit, också efter smäll och frikort | L2 | S |
| 2 | Låt nivåvalet styra vilka tecken som frågas | L1 | S–M |
| 3 | Dölj eller märk Bara munnen, rätta Fråga eller inte?, dölj Pussla meningen | L10 | S |
| 4 | Felsvar ur samma kategori också i spelet | L4 | S |
| 5 | Öva ändå flyttar inte upp kort. Båda riktningarna styr schemat. | L6 a, b | M |
| 6 | "Gör tecknet tillsammans!" vid facit | L7 | S |

**Därefter:**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 7 | Missat kort kommer igen i samma omgång, högst fem under inlärning | L6 c | M |
| 8 | Visa nya tecken innan de förhörs | L3 | M |
| 9 | Missade tecken på slutskärmen, med väg till Pluggkort | L5 | M |
| 10 | Förklara schemat och visa "Du kan N av 215" | L8 | S–M |
| 11 | Lokal logg och självtest dag 0 och dag 7 | L12 | M |

**Väntar på människor:**

| Nr | Åtgärd | Fynd |
|---|---|---|
| 12 | Döva granskare, först nivå 1 och meningarna | L10, F1 |
| 13 | Frekvenslistan och limpaketet | L9, A2 |
| 14 | Siffror och tid | L9, B12 |

## Frågor till provspelen och till mätningen

1. Kan en nybörjare efter en kväll visa tre tecken hen har lärt sig, utan mobilen?
2. Hur många av kvällens tecken känner spelarna igen en vecka senare?
3. Tittar spelarna på tecknet när facit visas, eller trycker de vidare?
4. Gör någon tecknet med händerna spontant? När?
5. Hinner nybörjare uppfatta ett tecken på tre sekunder?
6. Förstår den som pluggar varför ett kort kommer tillbaka?
7. Vad säger en döv person som ser tecknen, och vad säger hen om att spelet finns?

Fråga 1 och 2 är kärnan i N4. De går att mäta med papper och penna.

## Det här har jag inte kunnat bedöma

- Om tecknen, munrörelserna, ansiktsuttrycken och meningarna är riktiga.
- Om någon faktiskt lär sig något. Analysen visar bara om förutsättningarna finns.
- Hur mycket egen produktion betyder för just den här sortens inlärning.
- Hur appen fungerar för barn, och för personer som redan använder TAKK.

## Källor

- Roediger, H. L. och Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science*, 17(3), 249–255.
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T. och Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin*, 132(3), 354–380.
- Hattie, J. och Timperley, H. (2007). The power of feedback. *Review of Educational Research*, 77(1), 81–112.
- Bjork, R. A. (1994). Memory and metamemory considerations in the training of human beings. I J. Metcalfe och A. Shimamura (red.), *Metacognition: Knowing about Knowing*. MIT Press.
- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J. och Willingham, D. T. (2013). Improving students' learning with effective learning techniques. *Psychological Science in the Public Interest*, 14(1), 4–58.
- Projektets egna dokument: `docs/koncept.md`, `docs/backlogg.md`, `docs/receptformat.md`.
