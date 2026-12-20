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
