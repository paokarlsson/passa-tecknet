# Teckenkö (B30)

Källa: Svenskt teckenspråkslexikon, Stockholms universitet (teckensprakslexikon.su.se), CC BY-NC-SA 4.0.
Maskinomvandlade recept. Alla tecken är ogranskade utkast tills döva granskare godkänt dem.

Genererad av `npm run tecken` (verktyg/tecken.mjs) från lexicon-data.csv. Gröna tecken: 0.
Körtid: 332 ms (gräns 60 s).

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
- hjälp (19924): lucka B33, kors (korskontakt) (mätvärde: ej mätt)
- hörande (02664): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- igen (03176): lucka B28, okänd symbol U+10C934 (mätvärde: ej mätt)
- inte (00646): lucka B33, kors (korskontakt) (mätvärde: ej mätt)
- ja (09027): lucka B28, okänd symbol U+10C924 (mätvärde: ej mätt)
- kaffe (02042): lucka B10, ovanför (ovanpå) (mätvärde: ej mätt)
- långsam (02842): lucka B28, rörelsen slå (mätvärde: ej mätt)
- namn (02890): regelfråga, U+10C922: Öppen fråga: stämmer handformen för flata handen (form flat) mot närbilden i regelark-01.jpg? Arket är renderat men ingen har granskat regeln mot det än. (mätvärde: ej mätt)
- nej (00274): lucka B28, rörelsen slå (mätvärde: ej mätt)
- tack (03442): regelfråga, U+10C94A: Öppen fråga: stämmer handformen för T-handen (form T) mot närbilden i regelark-01.jpg? Arket är renderat men ingen har granskat regeln mot det än. (mätvärde: ej mätt)
- teckenspråk (05382): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- vad (00644): lucka B35, konvergerar (händerna förs ihop) (mätvärde: ej mätt)
- var (02847): lucka B28, rörelsen slå (mätvärde: ej mätt)
- varsågod (00278): lucka B28, rörelsen slå (mätvärde: ej mätt)
- vem (00123): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)
- äta (01267): lucka B28, okänd symbol U+10C97C (mätvärde: ej mätt)

## Parkerade (lucka-kod)

| Lucka-kod | Orsak | Antal | Tecken |
| --- | --- | --- | --- |
| B28 | okänd symbol; rörelsen slå; ingen handform; rörelsen vrid | 17 | bil, bra, dricka, döv, förlåt, förstå, hejdå, hörande, igen, ja, långsam, nej, teckenspråk, var, varsågod, vem, äta |
| B33 | kors (korskontakt) | 2 | hjälp, inte |
| regelfråga | öppen regelfråga | 2 | namn, tack |
| B10 | ovanför (ovanpå) | 1 | kaffe |
| B35 | konvergerar (händerna förs ihop) | 1 | vad |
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
| B28 | okänd symbol | 10 | bil, bra, förlåt, hejdå, hörande, igen, ja, teckenspråk, vem, äta |
| B28 | rörelsen slå | 5 | dricka, långsam, nej, var, varsågod |
| B28 | rörelsen vrid | 1 | förstå |
| B28 | ingen handform | 1 | döv |
| B33 | kors (korskontakt) | 2 | hjälp, inte |
| B10 | ovanför (ovanpå) | 1 | kaffe |
| B9 | bredvid (vid sidan av) | 1 | hej |
| B35 | konvergerar (händerna förs ihop) | 1 | vad |
| regelfråga | handform mot regelark-01.jpg ogranskad | 2 | namn (U+10C922), tack (U+10C94A) |
| Summa |  | 24 |  |

Per kod: B28 17, B33 2, B10 1, B9 1, B35 1, regelfråga 2.

B28:s okända symboler är 7 olika: U+10C97C (4 tecken: hörande, teckenspråk, vem, äta), U+10C954, U+10C92C, U+10C960, U+10C923, U+10C934 och U+10C924 (1 tecken var). U+10C97C och rörelsen slå (5 tecken) ger störst utdelning för planeraren.

Luckorna B10 (kaffe) och B33 (hjälp, inte) ser föråldrade ut, eftersom motorn redan har stöd för ovanpå och korskontakt. Symboltabellen (data/lexikon/symboler.json) och urval.csv är låsta under piloten och har inte ändrats, så luckorna redovisas här som underlag till planeraren (B33:s rader och B28:s okända symboler).

Obs: `npm run tecken` (verktyg/tecken.mjs) skriver om teckenko.md, men sedan sprint 41 förs det här avsnittet (från '## Pilotrapport' till nästa '## ') över oförändrat.
