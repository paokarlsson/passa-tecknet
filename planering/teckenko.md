# Teckenkö (B30)

Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se), CC BY-NC-SA 4.0.
Maskinomvandlade recept. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.

Genererad av `npm run tecken` (verktyg/tecken.mjs) från lexicon-data.csv. Gröna tecken: 0.
Körtid: 343 ms (gräns 60 s).

## Inte gröna

Inga.

## Väntar (skickas inte till agenten)

- bil (02158): lucka B28, okänd symbol U+10C954 (mätvärde: ej mätt)
- bra (00083): lucka B28, okänd symbol U+10C92C (mätvärde: ej mätt)
- dricka (01377): lucka B28, rörelsen slå (mätvärde: ej mätt)
- döv (09448): lucka B28, ingen handform (mätvärde: ej mätt)
- förlåt (10053): lucka B28, okänd symbol U+10C960 (mätvärde: ej mätt)
- förstå (02570): lucka B28, rörelsen vrid (mätvärde: ej mätt)
- hej (00032): lucka B9, bredvid (vid sidan av) (mätvärde: ej mätt)
- hejdå (11736): lucka B28, okänd symbol U+10C923 (mätvärde: ej mätt)
- hjälp (19924): lucka B28, okänd symbol U+10C934 (mätvärde: ej mätt)
- hörande (02664): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- igen (03176): lucka B28, okänd symbol U+10C934 (mätvärde: ej mätt)
- inte (00646): lucka B28, okänd symbol U+10C934 (mätvärde: ej mätt)
- ja (09027): lucka B28, okänd symbol U+10C924 (mätvärde: ej mätt)
- kaffe (02042): regelfråga, U+10C926: Öppen fråga: stämmer handformen för knutna handen (form knuten) mot närbilden i regelark-01.jpg? Arket är renderat men ingen har granskat regeln mot det än. (mätvärde: ej mätt)
- långsam (02842): lucka B28, rörelsen slå (mätvärde: ej mätt)
- namn (02890): regelfråga, U+10C922: Öppen fråga: stämmer handformen för flata handen (form flat) mot närbilden i regelark-01.jpg? Arket är renderat men ingen har granskat regeln mot det än. (mätvärde: ej mätt)
- nej (00274): lucka B28, rörelsen slå (mätvärde: ej mätt)
- tack (03442): regelfråga, U+10C94A: Öppen fråga: stämmer handformen för T-handen (form T) mot närbilden i regelark-01.jpg? Arket är renderat men ingen har granskat regeln mot det än. (mätvärde: ej mätt)
- teckenspråk (05382): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- vad (00644): lucka B28, okänd symbol U+10C934 (mätvärde: ej mätt)
- var (02847): lucka B28, rörelsen slå (mätvärde: ej mätt)
- varsågod (00278): lucka B28, rörelsen slå (mätvärde: ej mätt)
- vem (00123): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- äta (01267): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)

## Parkerade (lucka-kod)

| Lucka-kod | Orsak | Antal | Tecken |
| --- | --- | --- | --- |
| B28 | okänd symbol; rörelsen slå; ingen handform; rörelsen vrid | 20 | bil, bra, dricka, döv, förlåt, förstå, hejdå, hjälp, hörande, igen, inte, ja, långsam, nej, teckenspråk, vad, var, varsågod, vem, äta |
| regelfråga | öppen regelfråga | 3 | kaffe, namn, tack |
| B9 | bredvid (vid sidan av) | 1 | hej |
| Summa |  | 24 |  |

## Fixvarv

Inga tecken till agenten (fixvarv 1 tomt)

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
