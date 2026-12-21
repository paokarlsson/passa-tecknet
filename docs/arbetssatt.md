# Arbetssätt: tåget, AI-teamet och tokenprognoser

Sedan sprint 83 arbetar teamet enligt **tåget**. Sprintarna 1–83 beskrivs längre ner och finns kvar som historik.
Varför bytet gjordes står i [lessons learned](../planering/lessons-learned.md).

## Tåget

Ett tåg går var tionde minut och levererar det som är klart och grönt. Finns inget nytt går tåget tomt, och det kostar ingenting.
Planering, bygge och leverans följer inte längre samma klocka.

```sh
npm ci                  # en gång, testerna behöver three och axe-core
npm run tag -- --planera   # valfritt: låt projektledaren fylla kön först, och läs den med npm run ko
npm run tag             # en körning: 6 tåg med 10 minuter emellan, 2 spår
```

Kör från en gren som börjar med `claude/`, så testar CI varje push och spolar fram main när den är grön.
Flaggorna står överst i `verktyg/tag.mjs` och visas med `npm run tag -- --hjalp`. Modell och ansträngning går att välja per roll, till exempel `--modell opus --modell-utv sonnet --effort-pl high --effort-utv high`. Stoppa mjukt med `touch .tag/stopp`: då startas inga nya punkter, de pågående levereras och ett sluttåg testar och pushar. Avbryt direkt med Ctrl-C: då pushas ingenting och påbörjade punkter läggs tillbaka i kön.

| Del | Gör |
| --- | --- |
| Kön | `planering/ko.json`. Ordningen är prioriteten. Varje punkt har beskrivning, klart-när, filer, tester och en storlek i minuter. |
| Projektledaren | Fyller kön när den håller på att ta slut. Bedömer storlek mot utfallet för klara punkter, delar stora punkter och slår ihop små. Läser bara, och planen kontrolleras av `verktyg/ko.mjs` innan den läggs in. |
| Spåren | En utvecklare per spår tar punkt efter punkt, i en egen arbetskopia under `.tag/`. Två punkter med överlappande filer byggs aldrig samtidigt. Varje punkt får en ny agent. Agenten committar inte. |
| Grinden | Efter varje punkt kör skriptet punktens tester, de ändrade testfilerna och alla testfiler som nämner en ändrad fil. Har grenen fått nya leveranser under tiden körs de igen efter sammanslagningen. Grönt ger commit på grenen. Rött ger utvecklaren en rättningsrunda, sedan räknas försöket som misslyckat. En punkt fälls inte för tester som redan var röda på grenen. |
| Tåget | Hela sviten körs vid start och sedan var tionde minut, tillsammans med sajtbygget, i en egen arbetskopia. Grönt pushas. Rött pushas inte: en rättning läggs först i kön och spåren bygger bara den tills den är levererad. Rättningens grind är hela sviten. |
| Granskaren | Läser hela körningens diff i slutet. Det den hittar blir nya punkter i kön och stoppar ingenting. |

Nya tecken tas fram enligt [arbetsflödet för nya tecken](arbetsflode.md). När ett tecken har flera varianter väljs en enligt [reglerna för varianter](varianter.md).

**Styra under körningen.** Tre filer går att ändra medan tåget går:

- `planering/onskemal.md`: skriv fritt vad du vill ha gjort härnäst. Projektledaren läser det vid nästa planering, och det går före backloggens ordning.
- `planering/ko.json`: flytta en punkt överst, ändra en beskrivning eller sätt `status` till `struken`.
- `planering/manniska.md`: frågor och uppgifter som bara en människa kan avgöra. Skriv svaret under frågan.

**Punktens väg.** `redo` → `pagar` → `klar`. En punkt som slår i tidsgränsen (två tåg) blir `for_stor` och delas av projektledaren.
En punkt som faller i grinden två gånger blir `misslyckad`, och projektledaren formulerar om den eller lämnar den till människan.

**Liten kontext.** Varje agent startas med `claude -p` utan anslutna tjänster, skills och inställningsfiler, med en egen kort systemprompt
och bara de verktyg rollen behöver. Startkontexten är då cirka 6 000 tokens, mot cirka 68 000 i sprintarna. Utvecklarna får köra
`node`, `npm run`, `npm test`, `python3 verktyg/` och läsande git-kommandon, ett kommando per anrop. Det hindrar misstag men är ingen
sandlåda: en agent som får köra tester kan köra godtycklig kod med din användares rättigheter.

**Mätning.** Tokens och kostnad kommer ur CLI:ns svar, inte ur transkripten.

| Fil | Innehåll |
| --- | --- |
| `planering/taglogg.csv` | En rad per tåg: nya punkter, commit, tester, push, CI för förra pushen, tokens och kostnad sedan förra tåget. |
| `planering/tagkorningar/` | En fil per körning: inställningar, levererade punkter med plan mot utfall, tokens per roll och per agent. |
| `.tag/logg/` | Agenternas råa svar och tågets logg. Checkas inte in. |

Prognosen är enkel: levererade punkter per körning, jämfört med det som står kvar i kön och backloggen. Filerna under Tokenprognoser nedan
ändras inte av tåget. Projektledaren föreslår i `planering/manniska.md` när en backloggsuppgift bör markeras som klar.

# Sprintarna 1–83 (historik)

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

Nya tecken tas fram enligt [arbetsflödet för nya tecken](arbetsflode.md). När ett tecken har flera varianter väljs en enligt [reglerna för varianter](varianter.md).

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

### Kapacitetsmodellen

Från sprint 6 räknas restprognosen med kapacitetsmodellen (beslutad i retro 1). Kostnaden per sprint styrs
av tidsrutan, inte av hur stor uppgiften är. Modellen har sex parametrar:

| Parameter | Betydelse |
| --- | --- |
| `C_T` | Kostnad per sprint i totala tokens. |
| `C_O` | Kostnad per sprint i output-tokens. |
| `V` | Levererad storlek per sprint, i `est_sprintar`. |
| `D` | Minuter per sprint. |
| `G` | Glapp i minuter mellan två sprintar (planering, commit, CI). |
| `B` | Totala tokens per `est_sprint`. Används för uppgifter som saknar `est_sprintar`. |

Efter varje sprint flyttas varje parameter mot sprintens utfall: `X ← X + w × (utfall − X)`, där
`w = max(1/n, 0,2)` och `n` är antalet sprintar. `B` skattas genom att lägga ihop alla klara uppgifter.

**Restprognos.** `kvar_sprintar = S / V`, där `S` är summan av `est_sprintar × kvar_andel` för de öppna uppgifterna.
Restprognosen är `kvar_sprintar / V × C_T`, och för output gäller samma sak med `C_O`. Minuterna är `kvar_sprintar × D`, och
väggklockan är `kvar_sprintar × (D + G)`. Intervallet bygger på spridningen i `C_T` och `V` över de senaste sprintarna.
Varje sprint loggar raderna `TOTAL` (`kvar_total`, `kvar_output` och `kvar_minuter`, med intervall) och `PARAM` (en rad per parameter)
i `prognoslogg.csv`. Orsaken på `kvar_total` delar upp förändringen i levererat, kostnad per sprint och hastighet.
Scope-ändringar som gjorts under sprinten ligger redan i värdet före.

**Kvoter per sprint** i `sprintar.csv`:
`kostnadskvot_T` och `kostnadskvot_O` är utfallet delat med `C_T` och `C_O` före sprinten.
`leveranskvot` är `V_utfall / V_fore`, och `tidskvot` är uppmätta minuter delat med `D`.
En kvot över 1 betyder att sprinten kostade mer, levererade mer eller tog längre tid än modellen trodde.

**Panelen.** [Prognospanelen](../planering/) visar parametrarna per sprint i avsnittet Kapacitetsmodell och
restprognosen i tokens och minuter, med intervall och väggklocka. Kvoterna visas i sprinttabellen.
