# Arbetssätt: AI-team, sprintar och tokenprognoser

## Teamet

Teamet är AI-agenter som startas av ett workflow per sprint:

| Roll | Gör |
| --- | --- |
| Arkitekt | Väljer uppgifter ur backloggen som ryms i sprinten, delar upp dem och skriver en kort design med klart-när-kriterier. |
| Utvecklare | Bygger enligt designen, skriver tester och kör `npm test`. |
| Testare | Granskar ändringen kritiskt mot klart-när, kör testerna, letar fel och underkänner om något saknas. Hittar testaren fel rättar utvecklaren dem i samma sprint. |

Orkestreraren (huvudsessionen) startar sprinten, committar, pushar, följer CI och uppdaterar prognoserna.

## Sprintar

- Max 10 minuter väggklocka från start till levererad commit.
- Varje sprint ska ge en leverabel: något som går att se eller köra på sajten, eller en testad del av motorn.
- En sprint som inte hinner klart levererar det som är testat och lämnar resten med `kvar_andel` i prognosen.

## Pipeline

```
push till claude/**  →  CI: npm ci, npm test, bygg sajten
                     →  grönt: main spolas fram till samma commit (bara fast-forward)
                     →  Deploy startas på main: test, bygg, GitHub Pages
```

- `.github/workflows/ci.yml` testar varje push och befordrar gröna commits från utvecklingsgrenen till main.
- `.github/workflows/deploy.yml` bygger `_site` med `verktyg/bygg-sajt.mjs` och deployar till GitHub Pages.
- Pages måste använda källan GitHub Actions (Settings → Pages → Source).

## Tokenprognoser

Före sprint 1 skattade arkitekten och utvecklaren varje uppgift var för sig. Där de skilde sig mer än en
faktor 2,5, eller var oense om vad AI kan göra, avgjorde testaren. Annars används det geometriska medlet.

| Fil | Innehåll |
| --- | --- |
| `planering/prognos.csv` | Gällande prognos per uppgift: output-tokens, totala tokens (input, cache och output), sprintar, AI-genomförbarhet. |
| `planering/prognoslogg.csv` | Varje ändring av en prognos, med gammalt och nytt värde, faktor, metod och orsak. Raderna läggs bara till. |
| `planering/sprintar.csv` | En rad per sprint: tider, plan, vad som blev klart, prognos mot faktiskt utfall. |
| `planering/kalibrering.json` | Kalibreringsfaktorer, globalt och per epos, med historik. |
| `planering/matningar/` | Uppmätt tokenåtgång per agent och sprint. |

**Mätning.** `verktyg/tokenmatning.mjs` läser Claude Codes transkript och summerar varje API-svar en gång:
input, cache skapad, cache läst och output. Sprintens agenter räknas, liksom huvudsessionens arbete
under sprinten (commit, push och CI-koll).

**Uppdatering efter varje sprint.** `verktyg/prognos.mjs sprint` räknar kvoten faktiskt/prognos för det
arbete som blev klart, uppdaterar faktorerna som ett glidande medel (alfa 0,5) och räknar om alla
uppgifter som inte är klara: `est = bas × faktor`. Varje ändrat värde loggas, och raden `TOTAL` visar
hur hela restprognosen rör sig. Teamets egna omvärderingar görs med `prognos.mjs justera`, som kräver en orsak.

**Tid.** `est_sprintar` är teamets skattning i 10-minuterssprintar. Från sprint 2 kalibreras också tiden:
`kvar_minuter = Σ est_sprintar × kvar_andel × 10 × faktor_tid`, och faktorn uppdateras mot uppmätta minuter per sprint.
Sprint 1 räknades in i efterhand, och det står i loggen.

**Enheter.** `output` är genererade tokens. `total` är alla bearbetade tokens: input, cache skapad, cache läst och output.
Total är ofta 30–80 gånger output, eftersom varje agentvarv läser om hela sitt sammanhang.
