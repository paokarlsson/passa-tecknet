# Spelupplevelseanalys av Passa tecknet

Analysen gäller appen i commit `6751e5c` (2026-12-22). Den bygger på regelanalys, körningar och simuleringar. Inga människor har spelat. Läs [README.md](README.md) först för metod och skalor.

## Sammanfattning

Passa tecknet har en snabb och tydlig tur och en varm ton, med sex tecknare som har namn och personlighet. Det är en bra grund för ett sällskapsspel.

Men bomben, som ska ge spänningen, arbetar i dag mot spelet. Stubinen tickar för hela bordet och smäller hos den som råkar hålla mobilen. Det spelar ingen roll om man svarade rätt eller fel. Vinnaren utses efter liv, så poängen betyder nästan ingenting. Följden är att den som svarar snabbast utan att titta på tecknet har bäst chans att vinna. Det är dåligt för spelet och ännu sämre för lärandet.

Därtill är spänningen osynlig. Pulsen syns knappt, smällen saknar egen skärm, och ingenting trappas upp under matchen. Alla spelare får samma 33 tecken oavsett nivå, så innehållet tar slut efter två eller tre matcher. Och spelet är i praktiken ett frågespel där en i taget svarar. De andra har inget att göra.

Systerspelet Passa flaggan har redan löst flera av de här problemen. Där skickar rätt svar bomben vidare, och fel svar behåller den. Det gör kunskap till skydd. Förslagen finns i [inspiration.md](inspiration.md).

**Samlat betyg: 2,5 av 5.** Lovande kärna, men huvudmekaniken belönar fel beteende.

## Metod och avgränsningar

- **Regelanalys.** Jag har läst spellogiken i `app/spel.js` och flödet i `app/index.html` och beskriver vad reglerna faktiskt gör.
- **Körningar.** Hela matcher med två och tre spelare är körda i Chromium, med skärmbilder och loggar.
- **Simulering.** Spelets egen logik (`app/spel.js`) är körd med en låtsasklocka, 400 till 500 matcher per upplägg. Skripten ligger i mappen [underlag](underlag/). Spelarnas tider är antaganden: en vanlig tur tar omkring 11,5 s (överlämning 2–4 s, svar 4,5–7,5 s, facit 1,5–3,5 s). Siffrorna visar vad reglerna leder till. De säger ingenting om hur människor faktiskt beter sig.
- **Ramverk.** MDA, alltså mekanik, dynamik och upplevelse (Hunicke, LeBlanc och Zubek 2004). Flow, alltså balansen mellan utmaning och förmåga (Csikszentmihalyi 1990). Självbestämmandeteorin med kompetens, självständighet och samhörighet (Ryan och Deci 2000). Vanliga mått för sällskapsspel: väntetid, utslagning, rättvisa och samspel.
- **Inte gjort:** provspel. Allt om känsla är hypoteser som provspelen (N2) ska pröva.

Skalan för allvar, säkerhet och insats är samma som i UX-rapporten.

## Spelet i korthet

| Lager | Så är det i dag |
|---|---|
| Mekanik | Två till åtta spelare, en mobil. Varje tur är exakt en fråga: se tecknet, välj bland fyra ord, skicka vidare. Rätt ger 2 poäng, 1 efter Se igen. En dold stubin (Medel: 21,7–40 s) tickar för hela bordet. När den smäller förlorar den som håller mobilen ett av tre liv, och en ny stubin lottas. Tio frågor per spelare. Ett frikort var. Elva sorter, en per match. |
| Dynamik | Bomben smäller ungefär var 31:a sekund oavsett vad spelarna gör. Risken följer hur länge man håller mobilen, inte hur man svarar. Den som är snabb klarar sig. |
| Upplevelse (avsedd) | "Snabbt och nervöst", skratt när bomben smäller, glädjen i att känna igen ett tecken. |
| Upplevelse (trolig) | Bra tempo i turen. Smällen känns slumpmässig. Väntan utan uppgift. Lite samspel. |

## Betygskort

| Område | Betyg | Kort motivering |
|---|---|---|
| Turens tydlighet och tempo | 4 | Tre tryck, omkring tio sekunder |
| Spänning | 2 | Bomben finns men märks inte, och ingenting trappas upp |
| Rättvisa och skicklighet | 2 | Kunskap påverkar inte vem som vinner när bomben är på |
| Progression och variation | 2 | Samma 33 tecken för alla, sorterna gömda |
| Samspel runt bordet | 2 | En spelar, övriga väntar |
| Sorterna | 3 | Flera fina idéer, ojämn kvalitet |
| Avslut och lust att spela igen | 2 | Vinnaren förklaras inte, inget sparas, samma lek igen |
| Ton och karaktär | 4 | Sex tecknare, glad form, Dagens tecken |

## Styrkor att bevara

1. **Turen.** Se, välj, skicka. Den scriptade turen tog 5,5 s och en trolig mänsklig tur tar 10–12 s. Det är rätt tempo för ett sällskapsspel.
2. **Överlämningen.** "Ge mobilen till Bo" gör själva skickandet till en del av spelet, och ingen ser tecknet i förväg.
3. **Tecknarna.** Alma, Samir, Ingrid, Kofi, Tage och Nora har olika ålder, kropp och stil, och byts för varje tecken. Det ger spelet ansikten (`motor/personer.js:25-37`).
4. **Dagens tecken på slutskärmen.** "Gör det tillsammans" är spelets enda gemensamma stund, och den är bra.
5. **Svara i tecken.** Enda sorten där spelaren svarar med kroppen och en medspelare dömer. Det är den riktning spelet bör gå i.
6. **Förklarande besked.** Fråga eller inte? och Udda fågeln säger varför svaret var rätt.
7. **Nivå per spelare.** Att ett barn och en vuxen kan spela på olika nivå i samma match är rätt tänkt, även om valet i dag gör för lite. Se S5.
8. **Sparad match.** En avbruten kväll går att ta upp igen.

## Fynd

### S1. Bomben belönar snabbhet, inte kunskap

Allvar 4 · säkerhet hög (regelanalys), medel (siffrorna) · insats M

Det här är analysens viktigaste fynd.

Varje tur är exakt en fråga. Mobilen går vidare oavsett om svaret var rätt eller fel. Stubinen påverkas inte av svaret (`app/spel.js:547-607`). Risken att förlora ett liv beror därför bara på hur länge man håller mobilen. Den enda strategin som minskar risken är att trycka fort.

Simuleringen visar hur långt det går:

| Upplägg (Medel, vanlig tidsgräns, 400 matcher) | Resultat |
|---|---|
| Fyra spelare i samma tempo med 95, 70, 50 och 25 % rätt | Vinstandel 22, 24, 27 och 28 %. Den som kan nästan allt vinner inte oftare än den som gissar. |
| Två spelare, 90 % mot 30 % rätt, samma tempo | 53 % mot 47 % |
| En snabbgissare (25 % rätt, cirka 5 s per tur) mot en vanlig spelare (70 % rätt, cirka 11,5 s) | Snabbgissaren vinner 73 % av matcherna, med 3,9 poäng mot 9,5 |
| Samma snabbgissare mot tre vanliga spelare | Snabbgissaren vinner 48 %. De andra vinner 17 % var. |

I ett spel som ska lära ut tecken är detta allvarligt. Den som tittar noga på tecknet, tar Se igen eller läser facit straffas. Den som inte bryr sig om tecknet vinner.

*Förslag:* Koppla bomben till svaret, som i Passa flaggan: rätt svar skickar mobilen vidare, fel svar gör att man behåller den och får ett nytt tecken. Då blir kunskap det som skyddar mot bomben. Se inspiration I1. Detta är ett designbeslut för ägaren och bör prövas i provspel.

### S2. Vinnaren utses efter liv, så poängen blir meningslösa

Allvar 3 · hög · S

Topplistan sorteras så här: utslagna sist, sedan flest liv, sedan poäng (`app/spel.js:626-630`). I en körd match vann Bo med 8 poäng och 2 liv över Ada med 18 poäng och 1 liv. I simuleringen var vinnaren inte den med flest poäng i 34 % av matcherna med fyra lika spelare, och i 57 % när spelarna var olika skickliga. Spelet delar ändå ut poäng efter varje svar ("Rätt! +2 p") och visar dem överst hela matchen. Spelarna tror att de tävlar om poäng men vinner på något annat.

*Förslag:* Välj ett vinstvillkor och säg det. Antingen "sist kvar vinner" utan poäng, som i Passa flaggan. Eller poäng som avgör, där bomben kostar poäng i stället för liv. Det första passar bäst ihop med S1.

### S3. Smällen saknar tyngd och känns ofta orättvis

Allvar 3 · hög · M

- Smällen har ingen egen skärm, inget ljud och ingen vibration. Den är en röd textruta på nästa spelares överlämningsskärm: "Bomben smällde hos Ada, Ada har 2 liv kvar."
- Bomben kan smälla medan facit visas efter ett rätt svar. I en körd match förlorade Ada ett liv 0,8 s efter att ha svarat rätt. I simuleringen gällde det ungefär var åttonde smäll.
- Bomben kan smälla på överlämningsskärmen, innan mottagaren har tryckt. Mottagaren förlorar då ett liv utan att ha sett något tecken. I en körning fick Bo mobilen med 0,7 s kvar. I simuleringen gällde det var fjärde smäll.
- Frågan som avbryts får inget facit. Rätt svar visas aldrig.
- Platsen vid bordet kan spela roll. Första stubinen är alltid 22–40 s, och om turerna är ungefär lika långa träffar första smällen oftast tredje eller fjärde spelaren. I simuleringen med fyra lika spelare på fasta platser vann plats 1 34 % av matcherna och plats 3 15 %. Säkerheten är låg, eftersom det beror på tempot.

Smällen är spelets höjdpunkt. Den ska vara dramatisk och den ska upplevas som förtjänad. I dag är den varken eller.

*Förslag:* En egen smällskärm med namnet, liven och facit med tecknet. Pausa stubinen medan facit visas och under överlämningen, eller gör risken synlig där. Se inspiration I2 och D3.

### S4. Ingen spänningskurva

Allvar 3 · medel · M

Spänning i ett bombspel kommer av att alla känner att det närmar sig. Här är pulsen en 3 px ring (UX-rapporten U7), så bordet märker den inte. Stubinen är lika lång hela matchen. Ingenting skiljer första minuten från den sista. Matchen har heller inga rundor, så det finns ingen paus för att skratta, hämta andan och börja om.

Simuleringen ger ungefärliga matchlängder med antagna tider: omkring 2,5 minuter för två spelare, 6 minuter för fyra och 13 minuter för åtta. Nästan alla simulerade matcher slutar med utslagning, inte med att frågorna tar slut. Räknaren "Fråga 12 av 40" visar alltså ett slut som sällan nås.

*Förslag:* Dela matchen i rundor med en stubin per runda, en tydlig rundstart och en stubin som blir kortare för varje runda. Se inspiration I2.

### S5. Nivåvalet ändrar inte vilka tecken som kommer

Allvar 4 · hög · S–M

Leken sorteras med lägst nivå först, och en match är tio frågor per spelare (`app/spel.js:436-445`, `app/index.html:1540`). Nivå 1 har 33 tecken. Därför får Lätt, Medel och Svår samma 33 tecken, i varje match. I simulering låg 9 000 av 9 000 frågor på nivå 1. Valet ändrar fart (75, 92 och 108 %), kameravinkel (0, 12 och 23 grader), stubinens längd och hur lika felsvaren är.

Tre följder för spelupplevelsen:

- Den som väljer Svår får inte svårare tecken, bara ett snabbare och snedare tecken. Det känns inte som en ny utmaning.
- Efter två eller tre matcher har ett sällskap sett alla 33 tecken. Sedan finns inget nytt.
- 182 av spelets 215 tecken dyker aldrig upp som fråga i de vanliga sorterna.

Detta är också lärrapportens viktigaste fynd (L1).

*Förslag:* Dra frågorna ur spelarens eget nivåspann. Enklast: blanda inom spannet. Bättre: låt svårigheten stiga under matchen, så att alla börjar lätt och slutar nära sin gräns. Se inspiration I3.

### S6. De som väntar har ingenting att göra

Allvar 3 · medel · M

En spelare tittar på mobilen. De andra ser varken tecknet eller svaret. Med åtta spelare och 12 s per tur väntar man omkring 85 s mellan sina egna turer. Den som åker ut sitter av resten av matchen. I simuleringen var det i snitt en minut med fyra spelare och tre minuter med åtta.

Ett sällskapsspel lever på det som händer mellan människorna. Samhörighet är också ett av de tre grundbehoven i självbestämmandeteorin. Här finns den bara i Svara i tecken och i Dagens tecken.

*Förslag*, från minst till störst:

1. Uppmana alla att göra tecknet tillsammans när facit visas. Det kostar tre sekunder och ger både samspel och övning.
2. Låt mottagaren slumpas och ropas ut med namn ("Skicka till Ada"), så att alla måste vara med.
3. Låt den som förlorade en runda välja nästa sort.
4. Ett lugnt läge där alla svarar på samma tecken. Se inspiration I6. Det går emot beslutet 2026-12-21 om ett enda läge, så det är ägarens val.

### S7. Sorterna är spelets variation, men de är gömda och ojämna

Allvar 3 · hög · M

Elva sorter är mycket innehåll. Men de väljs i en rullista, en match har en enda sort, och sorter blandas aldrig. Kvaliteten varierar:

| Sort | Läge | Kommentar |
|---|---|---|
| Vanlig, Spegeln, Snabbare och snabbare | Fungerar | Bara nivå 1-tecken. I Spegelns sidovy syns tecknaren snett bakifrån (102–113 grader). |
| Udda fågeln, Snabbare och snabbare | Krockar med bomben | En fråga tar 12–15 s mot stubinens 22–40 s. I en körning smällde bomben under visningen två turer av sex. Simulerat: två spelare hinner 6 av 20 frågor, och 85 % av smällarna kommer mitt i frågan. |
| Fråga eller inte? | Fungerar, med ett fel | Två alternativ men samma poäng som fyra. Påståendet "Jag är glad." rättas som en fråga (`app/sorter.js:252-256`). 16 meningar, så en match upprepar sig. |
| Svara i tecken | Bra idé, halvfärdig | Flera frågor saknar facit ("Har du syskon?"), domaren får inga poäng, knapparna är olika stora. |
| Bokstavera | Ensidig | Tre av fyra frågor är något av namnen Alma, Kofi, Tage och Nora, alltid med samma fyra alternativ. |
| Pussla meningen | Trasig på mobil | Layouten går sönder (U12). Meningar med två tecken visas alltid omvända, så svaret är alltid att byta plats. |
| Bara munnen | Osäker grund | 209 av 215 munrörelser är maskingjorda utkast. Se lärrapporten L10. |
| Hur många? | Tom | Blir en vanlig runda (U4). |

*Förslag:* Ta bort eller dölj det som inte håller (Hur många?, Pussla meningen tills den är lagad). Förläng eller pausa stubinen i de långa sorterna. Visa sorterna som brickor och låt flera väljas och blandas fråga för fråga. Se inspiration D1 och I4.

### S8. Hjälpmedlen straffar den som vill lära sig

Allvar 2 · medel · S

Se igen halverar poängen och kostar fem till åtta sekunder mot bomben. I simuleringen vann en spelare som alltid tog Se igen 5 % av matcherna, mot 32 % för de övriga. Frikortet visas i samma röda ruta som smällen och ger ingen känsla av belöning. Tecknet som hoppades över förklaras aldrig.

*Förslag:* Låt Se igen vara gratis i poäng. Tiden mot bomben är kostnad nog. Dela ut frikort slumpvis som en överraskning, som i Passa flaggan, och ge det en egen glad skärm.

### S9. Avslutet ger inget skäl att spela igen

Allvar 2 · hög · S–M

Slutskärmen har pokal, konfetti och Dagens tecken, vilket är bra. Men ingen topplista och ingen historik sparas, trots att Om-sidan säger det. Spela igen bygger samma lek på nivå 1. Det finns inget rekord att slå, ingen revansch med insats och inget nytt att låsa upp.

*Förslag:* "Revansch" där förloraren väljer sort. Spara kvällens ställning lokalt ("Ada 2 – Bo 1"). Låt nästa match fortsätta där nivåtrappan slutade.

### S10. Ensamspelet finns men nås inte

Allvar 2 · hög · S

Logiken för en ensam spelare fungerar: ingen överlämningsskärm, tio frågor, "Du fick 10 poäng". Men formuläret tvingar fram två spelare (U2). Projektets egen princip säger att spelet är för sällskap och Pluggkort för den som är ensam, så frågan är om ensamspelet alls ska finnas.

*Förslag:* Bestäm. Ta annars bort löftet ur texten och logiken ur koden.

## Prioriterad åtgärdslista

**Före provspel (N2):**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 1 | Låt nivåvalet styra vilka tecken som kommer | S5 | S–M |
| 2 | Egen smällskärm med facit. Ingen smäll under facit eller överlämning | S3 | M |
| 3 | Säg vinstvillkoret och gör det till ett enda | S2 | S |
| 4 | Dölj trasiga sorter, förläng stubinen i långa sorter | S7 | S |
| 5 | Gör Se igen gratis i poäng | S8 | S |
| 6 | Uppmaningen "Gör tecknet tillsammans" vid facit | S6 | S |

**Pröva i provspel, helst som två varianter:**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 7 | Rätt svar skickar bomben vidare, fel svar behåller den | S1 | M |
| 8 | Rundor med en stubin per runda och kortare stubin för varje runda | S4 | M |

**Därefter:**

| Nr | Åtgärd | Fynd | Insats |
|---|---|---|---|
| 9 | Sorter som brickor, flera valda, blandade fråga för fråga | S7 | M |
| 10 | Revansch där förloraren väljer, och kvällens ställning | S9 | S–M |
| 11 | Ett lugnt läge där alla svarar på samma tecken (ägarens beslut) | S6 | L |

## Frågor till provspelen

1. Vad säger spelarna när bomben smäller? Skrattar de, eller frågar de vad som hände?
2. Upptäcker någon att det lönar sig att trycka fort utan att titta? Hur lång tid tar det?
3. Vad gör de som väntar? Tittar de på mobilen, på varandra eller på något annat?
4. Hur länge vill ett sällskap spela? Vad är det som får dem att sluta?
5. Vad tycker den som åker ut först?
6. Vilken sort väljer de för andra matchen, om någon?
7. Märker någon att tecknen är desamma andra gången?
8. Hur fungerar spelet när en spelare är döv eller redan kan teckenspråk? Blir det roligt för alla?

Fråga 2 och 3 går bäst att besvara genom att titta på när sällskapen spelar. Enkäten i Tyck till fångar dem inte.

## Det här har jag inte kunnat bedöma

- Om spelet är roligt. Det avgörs vid ett bord, inte i en granskning.
- Hur tempot blir med riktiga människor. Tiderna i simuleringen är antaganden.
- Hur spelet upplevs av döva och av personer som redan tecknar.
- Hur ljud, vibration och överlämning fungerar på riktiga telefoner.

## Källor

- Hunicke, R., LeBlanc, M. och Zubek, R. (2004). MDA: A Formal Approach to Game Design and Game Research. *Proceedings of the AAAI Workshop on Challenges in Game AI.*
- Csikszentmihalyi, M. (1990). *Flow: The Psychology of Optimal Experience.* Harper & Row.
- Ryan, R. M. och Deci, E. L. (2000). Self-determination theory and the facilitation of intrinsic motivation, social development, and well-being. *American Psychologist*, 55(1), 68–78.
- Systerspelen Passa flaggan och Kluriga kartan (README och kod i respektive repo).
