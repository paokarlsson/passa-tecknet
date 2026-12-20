# Arbetsflöde: så tas ett nytt tecken fram

Fas 1 av teckenproduktionen. Varje tecken går igenom samma sju steg. Alla tecken är
**ogranskade utkast** tills döva granskare har godkänt dem.

**Licens och källa.** Svenskt teckenspråkslexikon (Stockholms universitet) har licensen
CC BY-NC-SA 4.0. Lexikonets data får användas som underlag och läsas in maskinellt för recepten,
med erkännande av Stockholms universitet och utan kommersiell användning. Teckendatat släpps
under samma licens (se [data/LICENS.md](../data/LICENS.md)) och koden har MIT-licens
([LICENSE](../LICENSE)). Lexikonets filmer får bara tittas på som referens och checkas aldrig in.
Inget annat får kopieras från kurser, filmer eller andra lexikon.

## 1. Skriv receptet nytt

Fil: `data/tecken.json`. Skriv receptet utifrån lexikonets transkription (som underlag, med
erkännande) och egen kunskap. Inget får kopieras från kurser, filmer eller andra lexikon,
varken text, bild eller rörelsebeskrivning.
Har tecknet flera varianter väljs en enligt [reglerna för varianter](varianter.md), och valet
skrivs i receptets valfria fält `variant` med `granskad: false`.

## 2. Validera

```sh
npm test                 # alla tester, bland annat recepten
```

`motor/validera.js` kontrollerar att receptet har giltiga handformer, platser och steg
(se [receptformatet](receptformat.md)).
Rätta alla fel innan du går vidare.

## 3. Rendera ett QA-ark

Öppna `motor/qa.html?ark=ID` i webbläsaren (till exempel
`http://localhost:8000/motor/qa.html?ark=kaffe` efter `npm start`), eller spara arket som bild:

```sh
python3 verktyg/shoot.py out/ark-kaffe.jpg ark kaffe
```

Arket visar tecknet framifrån, från sidan och munnen i närbild mitt i slaget, plus tolv rutor över slaget.

## 4. Jämför mot egen referens

Jämför arket med en egen referens (till exempel en egen inspelning av en tecknare i teamet).
Skriv ner varje avvikelse i handform, läge, rörelse, riktning och munrörelse, till exempel i
uppgiftens anteckningar i `docs/backlogg.csv`.

## 5. Rätta och rendera igen

Ändra receptet i `data/tecken.json`, kör `npm test` och rendera ett nytt ark med
`motor/qa.html?ark=ID`. Upprepa steg 4–5 tills avvikelserna är åtgärdade.

## 6. Status ogranskat utkast

Tecknet har status **ogranskat utkast** tills döva granskare godkänt det (uppgift F1 i
`docs/backlogg.csv`). Det får visas i spelet men aldrig beskrivas som läromedel eller facit.

## 7. Granskning och omgranskning

Döva granskare går igenom QA-arket (`motor/qa.html?ark=ID`) och godkänner eller skickar
tillbaka tecknet med kommentarer. Ändras ett godkänt recept går det tillbaka till steg 2 och
måste granskas igen (omgranskning).

## Maskinomvandling med teckenkön

Lexikonets transkriptioner kan omvandlas till receptutkast maskinellt med `npm run tecken`.
Kommandot läser den lokala lexikondumpen som `LEXIKON_DUMP` (eller `LEXIKON_CSV`) pekar på.
Saknas variabeln eller filen används testfixturen `test/fixtur/lexikon-utdrag.csv` i stället.
Dumpen checkas aldrig in, bara de rader som används hamnar i `data/lexikon/`.

Kedjan skriver `planering/teckenko.md` med tre listor:

* **Gröna** tecken klarar valideringen utan agent. De läggs in som utkast i `data/tecken.json`
  och visas med märket ogranskat utkast och en länk till tecknet i lexikonet.
* **Inte gröna** tecken har avvikelser och är de enda som får skickas till receptagenten.
* **Väntar**-listan (skickas inte till agenten) har tecken som stoppas av en lucka i motorn
  eller symboltabellen (lucka-kod, t.ex. B28 eller B33) eller av en öppen regelfråga. De
  parkeras per lucka-kod och går aldrig till agenten.

`npm run tecken -- --fixvarv` kör ett fixvarv: agentkön skrivs som en agentrapport i
teckenko.md. Det körs högst ett fixvarv. Är kön tom står det
"Inga tecken till agenten (fixvarv 1 tomt)".

Varje körning lägger en rad i `planering/produktionslogg.csv` med antal tecken, gröna, väntar,
fel, tokens och fixvarv. Kolumnen `tokens_per_tecken` är tokens per färdigt (grönt) tecken,
och `-` när inga tecken är färdiga. `andel_grona_utan_ai` är andelen tecken som blev gröna utan
agentanrop, med två decimaler.

## Pilotens resultat (E3, sprint 42)

Piloten omfattade 24 tecken. **0 av 24 blev gröna.** Alla 24 är parkerade i väntar-listan:
22 med lucka-kod (B28 17 st, B33 2, B10, B35 och B9 1 var) och 2 med öppen regelfråga
(namn, tack). Se tabellen Parkerade i `planering/teckenko.md`.
Fixvarvet kördes en gång och var tomt, så 0 tokens gick åt. Slutraden i produktionslogg.csv
är `24;0;24;0;6;0;1;-;0.00`.

Pilotens mål (minst 15 av 20 gröna) nåddes inte. Villkoret för B36 (under 50 % gröna) är
uppfyllt, och beslutet om B36 tas efter sprinten.
