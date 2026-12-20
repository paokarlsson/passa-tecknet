# Delad feedback (F9)

Här läggs feedbackfiler som spelare har delat från menyn med tre prickar (F8, app/feedback.js).
Filerna heter `feedback-ÅÅÅÅ-MM-DD.json` och innehåller en lista med poster:

```json
[
  {
    "tecken": "hej",
    "receptHash": "1a2b3c4d",
    "appversion": null,
    "niva": 1,
    "tecknare": "t1",
    "vinkel": null,
    "fart": null,
    "kategorier": ["handform"],
    "kommentar": "",
    "tid": "2026-12-20T10:00:00.000Z"
  }
]
```

Ett enskilt objekt i stället för en lista går också bra. `receptHash` är receptversionen.

`npm run feedback` (verktyg/feedback.mjs) läser alla `*.json` här, slår ihop dubbletter och skriver
planering/feedbacklista.md. Feedback på en äldre receptversion än den aktuella räknas som åtgärdad.

Regler:

- Filerna får inte innehålla personuppgifter: inga namn, e-postadresser, telefonnummer eller annat som
  pekar ut en person, inte heller i kommentarerna. Ta bort sådant innan filen läggs här.
- Allt i data/ publiceras på sajten.
- Lägg bara in feedback som verkligen har delats. Påhittad feedback hör hemma i testerna, inte här.
- Alla tecken är ogranskade utkast tills döva granskare har godkänt dem.
