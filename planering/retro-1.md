# Retro 1: prognosmodellen (efter sprint 5)

Tre analytiker (statistik, process, planering) prövade prognosmodellen mot uppmätt utfall för sprint 1–5. Testaren försökte sedan fälla förslagen och rekommenderade en modell. Hela underlaget finns i `retro-1.json`, och tokenåtgången i `matningar/retro-1.json`.

## Beslut: kapacitetsmodell

SYNTES: Kapacitetsmodell, där sprinten är kostnadsenheten och est_sprintar är storleksmåttet.

Fyra parametrar mäts direkt efter varje sprint och uppdateras var för sig:
- C_T = total-tokens per sprint (input + cache_skapad + cache_last + output, matning.totalt.total, huvudloopen inräknad)
- C_O = output-tokens per sprint (matning.totalt.output)
- V = levererade est_sprintar per sprint = Σ_klara est_sprintar_i × andel_i
- D = minuter per sprint (slut − start)

Storlek per öppen uppgift (effektiv storlek):
- es_eff_i = est_sprintar_i om est_sprintar_i > 0
- es_eff_i = bas_total_i / B om est_sprintar_i = 0 och ai_genomforbarhet ≠ 'manuell'. Här är B = Σ_klart bas_total×andel / Σ_klart est_sprintar×andel, poolat över alla sprintar (nu 14 362 116 / 5,55 = 2 587 769 per est_sprint). Det gäller i dag M2, O1 och O3.
- es_eff_i = 0 om ai_genomforbarhet = 'manuell'. Uppgiften visas i en egen lista 'manuellt', får inga AI-tokens och räknas inte in i V.

Omräkningsfaktorer:
- k_T = C_T / V
- k_O = C_O / V
- k_min = D / V

Formler per uppgift:
- sprintandel_i = es_eff_i × kvar_andel_i / V
- est_total_i = es_eff_i × kvar_andel_i × k_T
- est_output_i = es_eff_i × kvar_andel_i × k_O
- est_min_i = es_eff_i × kvar_andel_i × k_min

Rest:
- kvar_sprintar_kal = Σ es_eff × kvar_andel / V
- kvar_total = kvar_sprintar_kal × C_T
- kvar_output = kvar_sprintar_kal × C_O
- kvar_minuter = kvar_sprintar_kal × D
- kvar_minuter_vagg = kvar_sprintar_kal × (D + G), där G = medelglapp mellan sprintar (nu 0,29 min)

Prognos för nästa sprint:
- kostnad_T = C_T och kostnad_O = C_O, oberoende av vad som planeras
- leverans = V est_sprintar
- Arkitekten planerar ungefär V (tak 1,5 × V) est_sprintar.

Varför detta och inte den nuvarande modellen: faktiskt utfall per sprint är nästan konstant (CV 0,136 för total vid n = 5) och okorrelerat med prognosen för det som blev klart (r = -0,03). Därför blir k = faktiskt/prognos ≈ konst/prognos, och faktorn jagar inversen av förra sprintens omfång. Den nya modellen lägger kostnadsbruset (C) och leveransbruset (V) i var sin parameter, så de kan loggas och analyseras separat. Restprognosen blir summa/summa, och ordningen mellan sprintarna spelar då ingen roll medan n ≤ 5.

Epos-faktorerna tas bort helt. De byggde på 1–2 sprintar, till exempel Sorter 1,538 från enbart H1, satt utifrån en uppblåst global faktor. bas_total och bas_output behålls oförändrade i prognos.csv som historik och används bara för B och analys.

## Parametrar

STARTVÄRDEN: kumulativt medel över sprint 1–5. Alla fem sprintar finns i repot, och modellbytet görs efter S5.

Per sprint:
- T = 3 168 501 / 4 178 877 / 3 573 914 / 2 954 027 / 3 696 596
- O = 20 394 / 39 915 / 22 780 / 21 252 / 27 593
- V = 1,000 / 1,250 / 0,750 / 1,325 / 1,225
- D = 3,7 / 5,6 / 4,7 / 4,0 / 5,5

Startparametrar (n = 5):
- C_T = 3 514 383 (sd 477 475, CV 0,136, relativt standardfel 0,061)
- C_O = 26 387 (sd 8 058, CV 0,305, relativt standardfel 0,137). Medel, inte median.
- V = 1,110 est_sprintar per sprint (sd 0,235, CV 0,212, relativt standardfel 0,095)
- D = 4,70 min per sprint. G = 0,285 min, medel av glappen 0,40 / 0,03 / 0,03 / 0,68.
- B = 2 587 769 bas_total per est_sprint. Används bara för es_eff när est_sprintar = 0.

Härledda faktorer:
- k_T = 3 166 111 total per est_sprint
- k_O = 23 772 output per est_sprint
- k_min = 4,234 min per est_sprint

Viktschema: w_n = max(1/n, W_MIN) med W_MIN = 0,2. Det är kumulativt medel till och med n = 5 och därefter exponentiellt glidande medel med ungefär 5 sprintars minne. Ingen startvikt för teamets förhandsvärde.

Restprognos nu:
- Σ es_eff × kvar = 149,447 (148,95 från est_sprintar + M2 0,150 + O1 0,155 + O3 0,193)
- Sprintar: 149,447 / 1,110 = 134,6
- Total: 134,6 × 3 514 383 = 473,2 M
- Output: 134,6 × 26 387 = 3,55 M
- Sprinttid: 134,6 × 4,70 = 633 min. Väggklocka med glapp: 671 min.
- Som jämförelse ger gamla modellen 470,5 M och 3,65 M efter S5. Nivån är nära, men fördelningen per uppgift skiljer, eftersom bas_total per est_sprint varierar mellan 1,18 och 4,00 M i backloggen.
- 6 manuella uppgifter (bas 1,16 M) står utanför.

Intervall (95 %, t med n−1 frihetsgrader):
- total ± t × √(seC_T² + seV²) = ±31 % (cirka 325–620 M)
- output ± t × √(seC_O² + seV²) = ±46 %
- Intervallet täcker bara stickprovsbrus, inte strukturbrott (se motivering).

Stödindikatorer som loggas men inte ingår i prognosen:
- tokens per svar: 99 / 110 / 105 / 102 / 116 k
- huvudloopens tokens per svar: 177 / 192 / 206 / 214 / 227 k, en trend på cirka +12 k per sprint
- huvudloopens andel: 0,28 / 0,32 / 0,29 / 0,29 / 0,43
- total per minut: cirka 0,77 M

## Per uppgift och implementation

KOD för verktyg/prognos.mjs. Lägg till kal.modell = 'kapacitet' och kal.param = {n, C_T, C_O, V, D, G, B, W_MIN: 0.2} samt kal.obs = [{sprint, T, O, V, D, svar, huvud_total, huvud_svar}].

1) Funktionen esEff(r, B):
- returnera est_sprintar om tal(r.est_sprintar) > 0
- returnera 0 om r.ai_genomforbarhet === 'manuell'
- annars returnera tal(r.bas_total) / B

2) Omräkning av öppna uppgifter (status ≠ 'Klar'):
- est_total = rund(esEff × k_T), med k_T = C_T / V
- est_output = rund(esEff × k_O), med k_O = C_O / V
- Lägg till kolumnen est_minuter = esEff × D / V, avrundat till 1 decimal.
- est_* avser hela uppgiften. Kvarvarande del är est_* × kvar_andel, som i dag i kvarTotal().
- Uppgifter mindre än en sprint (es_eff < V) delar sprint automatiskt. De kostar sin andel es_eff × kvar / V av en sprints C. Ingen avrundning uppåt per uppgift, eftersom overhead redan ingår i C.

3) Restprognos:
- kvar_sprintar_kal = Σ esEff × kvar_andel / V
- kvar_total = Σ est_total × kvar_andel. Det är identiskt med kvar_sprintar_kal × C_T och kan användas som kontrollsumma, med avrundningsdifferens under 1 k.
- kvar_output motsvarande.
- kvar_minuter = kvar_sprintar_kal × D
- kvar_minuter_vagg = kvar_sprintar_kal × (D + G)
- Rapportera intervall: rel = tinv(0.975, n−1) × √((sd_T/√n/C_T)² + (sd_V/√n/V)²), och skriv ut [kvar × (1−rel), kvar × (1+rel)]. t-värden: n=5 → 2,776, n=6 → 2,571, n=8 → 2,365, n=10 → 2,262. sd räknas över de senaste min(n, 10) observationerna.
- Behåll gamla kvar_sprintar (Σ est_sprintar × kvar, i 10-minutersenheter) som en egen kolumn för jämförelse.

4) Prognos för nästa sprint i sprintar.csv:
- Lägg till prognos_sprint_total = C_T och prognos_sprint_output = C_O, sparade före uppdatering.
- Lägg till plan_es = Σ planerade es_eff × andel och V_fore.
- Varning om plan_es > 1,5 × V.

5) Fördelning av utfall på klara uppgifter (faktisk_*):
- andel_i = es_eff_i × andel_klar_i / Σ, i stället för andel av tokenprognosen.
- Lägg i motiveringen eller i en ny kolumn 'faktisk_metod' att värdet är 'fördelat efter est_sprintar, ej mätt'. Det används aldrig för att utvärdera skattningar per uppgift.

6) Ny uppgift ('ny') och 'justera':
- est räknas direkt med gällande k.
- Ändring av est_sprintar räknar om est_* för uppgiften och loggas.
- Ändring av bas_* påverkar bara uppgifter med est_sprintar = 0.

7) Engångsbyte:
- Kommandot 'modellbyte --sprint 5' skriver param-raderna (gammalt = gamla globala faktorer, nytt = C/V-värden), räknar om alla öppna uppgifter med metoden 'modellbyte' och skriver en TOTAL-rad för kvar_total, kvar_output och kvar_minuter, med orsaken 'byte från kvot-EMA till kapacitetsmodell, n=5'. Raderna hålls isär från sprintutfall så att efterhandsanalysen inte blandar ihop dem.

## Uppdatering efter varje sprint

EFTER SPRINT n, i ordning:

1. Mät utfallet:
- T_n = matning.totalt.total
- O_n = matning.totalt.output
- V_n = Σ_klara est_sprintar × andel. Använd es_eff för uppgifter med est_sprintar = 0. Manuella uppgifter räknas inte.
- D_n = (slut − start) / 60000
- G_n = start_n − slut_(n−1)
- Spara också svar, huvud.total och huvud.svar.
- Lägg till allt i kal.obs.

2. Spara 'före'-kvoter i sprintar.csv:
- kostnadskvot_T = T_n / C_T_fore
- kostnadskvot_O = O_n / C_O_fore
- leveranskvot = V_n / V_fore
- tidskvot = D_n / D_fore
- Dessutom huvud_per_svar = huvud.total / huvud.svar
- Den gamla kvoten faktiskt/prognos blandade ihop kostnad och leverans. Den skrivs inte längre.

3. Uppdatera varje parameter X ∈ {C_T, C_O, V, D, G}:
- w = max(1/n, 0,2)
- X_ny = X + w × (utfall − X)
- B_ny = Σbas_klart / Σes_klart, poolat över alla sprintar.
- Driftregel: om kostnadskvot_T har samma tecken på avvikelsen (> 1 eller < 1) tre sprintar i rad och varje avvikelse är större än 10 %, sätt w = 0,5 för C_T i den uppdateringen och logga metod 'drift'. Skälet är att huvudloopens kontext växer cirka 12 k per svar och sprint. Samma regel gäller V.
- Strukturbrott: om laget ändras (antal agenter eller roller), om orkestrerarens session startas om eller kompakteras, eller om sprintlängden systematiskt passerar 7 min, sätt n_eff = 1 för C_T och C_O. Börja då om med kumulativt medel från nästa sprint och logga 'strukturbrott: <orsak>'.

4. Logga en rad per parameter i prognoslogg.csv:
- id = 'PARAM', falt = C_T | C_O | V | D | G | B
- gammalt, nytt, faktor = w
- metod = 'kapacitet: X+w(utfall−X)' eller 'drift' eller 'strukturbrott'
- orsak = 'sprint n: utfall=<värde>, n=<n>, sd=<sd>'
- Spara samma värden i kal.historik som {sprint, param_fore, param_efter, utfall, w, kvoter}, så att varje steg kan återskapas exakt.

5. Räkna om alla öppna uppgifter med de nya k_T, k_O och k_min:
- Logga varje ändrat fält som i dag (gammalt, nytt, faktor = k_T eller k_O).
- metod = 'omräkning kapacitet', orsak = 'sprint n: k_T=<..>, se PARAM-rader nr <a>-<b>'.
- Raderna är mekaniska men behålls, eftersom användaren kräver att alla justeringar loggas. Metoden gör dem lätta att filtrera bort.

6. Skriv TOTAL-rader för kvar_total, kvar_output och kvar_minuter. Orsaken delas upp i fyra termer som summerar till förändringen:
- (a) levererat = −V_n_faktiskt × C_T_fore / V_fore (med gamla parametrar)
- (b) kostnad = Σes_kvar_efter / V_fore × (C_T_ny − C_T_fore)
- (c) hastighet = Σes_kvar_efter × C_T_ny × (1/V_ny − 1/V_fore)
- (d) scope = summan av justera- och ny-rader under sprinten, som redan loggats när de gjordes
- Format: 'kvar 473,2→X M: levererat −a, kostnad/sprint C→C' ±b, hastighet V→V' ±c, scope ±d; intervall [lo, hi]'.

7. Kontrollregel: om |kostnadskvot_T − 1| > 0,3, skriv en extra loggrad id = 'TOTAL', falt = 'avvikelse'. Orsaken ska ange vilken roll som drev avvikelsen (svar × tokens per svar per roll och huvudloopen), så att den kan analyseras i efterhand.

8. Stegen 'Ingen EMA av kvoter' och 'inga epos-faktorer' gäller permanent. Epos-faktorer återinförs inte förrän ett epos har minst 3 egna sprintar och en egen kostnadskvot som avviker signifikant, och även då bara som ett multiplikativt led på V, aldrig på C.

## Backtest

Min egen omräkning gjordes med skript i /tmp/claude-0/s/110202904289/scratchpad/t/ana.mjs och /tmp/claude-0/s/110202904289/scratchpad/t/b.mjs. Inga filer i repot är ändrade.

TOTAL, rullande prognos av nästa sprint (fel för S2/S3/S4/S5, MAPE, bias):
- Kumulativt medel = föreslaget schema: -24/+3/+23/-6, MAPE 14,1 %, bias -1,1 %
- Median: -24/+3/+21/-9, MAPE 14,2 %
- EMA 0,3: -24/-3/+19/-10, MAPE 13,8 %, bias -4,5 %
- EMA 0,5: MAPE 15,2 %
- Poolad kvot med bas: -12/-38/+63/+11, MAPE 31,1 %
- Poolad kvot med est_sprintar: -5/-31/+63/+6, MAPE 26,6 %
- Gamla modellen (loggad): -18/-43/+89/+21, MAPE 42,7 %
- Agenter som medel plus huvudloop som EMA eller med trend: 14,4–16,4 %, alltså ingen vinst.

OUTPUT, rullande S2–S5:
- Medel: -49/+32/+30/-5, MAPE 29,3 %
- Median: -49/+32/+7/-20, MAPE 27,2 %
- EMA 0,2: 20,9 %, men med bias -11 %
- Poolad kvot med bas: 35,1 %
- Gamla modellen: 32,7 %
- Ingen tydlig vinnare för output (CV 0,31).

Test utanför stickprovet på S5 (parametrar från S1–S4):
- Medel: -6,2 % (total) och -5,5 % (output)
- Median: -8,8 % och -20,2 %
- Gamla modellen: +21,1 % och +22,8 %

LOO på S1–S4, total: medel 15,6 %, poolad kvot 31,9 %. Output: median 18,1 %, medel 33,3 %. Med S5 försvinner medianens fördel.

Velocity, rullande:
- est_sprintar: -20/+50/-25/-12, MAPE 26,6 %
- bas_total: -13/+67/-24/-15, MAPE 30,0 %
- Det är detta som avgör restprognosens träffsäkerhet, och här ligger den största osäkerheten.

Tid, konstant D rullande: -34/-1/+17/-18, MAPE 17,5 %.

Restprognosens förlopp med den nya modellen (est_sprintar, kumulativt medel):
- 486,4 → 497,3 → 551,5 → 481,9 → 471,4 M
- Ändring per sprint: +2,2 / +10,9 / -12,6 / -2,2 %, medel 7,0 %
- Gamla loggade förloppet: 428,6 → 467,0 → 623,5 → 506,8 → 470,5, med ändringar +9,0 / +33,5 / -18,7 / -7,2 %, medel 17,1 %.

Förbehåll: 4 rullande punkter. Bara skillnaden konstant C mot kvot/EMA för total är robust: den syns i rullande prognos, i LOO och utanför stickprovet, och den har en mekanisk förklaring (k ∝ 1/prognos).

## Motivering

De tre förslagen säger i grunden samma sak: kostnaden följer sprinten och inte uppgiften, och de skiljer sig bara i detaljer. Data bekräftar slutsatsen, och sprint 5, som ingen av dem hade sett, bekräftar den utanför stickprovet. Konstant medel C missade S5 med -6 % mot den gamla modellens +21 %. Utfallet per sprint är 2,95–4,18 M (CV 0,14) och okorrelerat med prognosen för det klara arbetet (r = -0,03). Den gamla kvoten k blir därför i praktiken en konstant delad med en brusig nämnare, och faktorn med alfa 0,5 förstärkte bruset (1,08 → 1,20 → 1,65 → 1,26 → 1,15).

Syntesen tar delar från alla tre:
- från statistikern: kostnad per sprint × sprintar från velocity, intervall i stället för punktvärde, och logg av kostnadskvot och leveranskvot var för sig
- från processlinsen: est_sprintar som storleksmått (velocity-MAPE 26,6 % mot 30,0 % för bas, och det är enheten arkitekten planerar i), fördelning av utfall efter est_sprintar, huvudloopen som indikator, och tydlig hantering av strukturbrott
- från planeraren: viktschemat max(1/n, 0,2), D för minuter och uppdelningen av restprognosens förändring i fyra termer, som gör varje justering analyserbar i efterhand

Det som avvisas:
- statistikerns median för output (-20 % på S5)
- komponent- och trendmodellerna (ingen vinst rullande, och en trend i huvudloopen kan inte förlängas över 135 sprintar)
- planerarens start i teamets förhandsvärde och bas_total som enhet
- epos-faktorerna

Nya hål som täpps:
- O1, O3 och M2 har est_sprintar = 0 men är AI-uppgifter. De skulle få 0 tokens om inget görs, och får därför es_eff via B.

Kvarvarande risker att följa:
- Huvudloopens kontext växer cirka 12 k per svar och sprint (177 → 227 k), och dess andel nådde 43 % i S5. Därför finns driftregeln och strukturbrottsregeln.
- Sprintarna använder bara 3,7–5,6 av 10 minuter. Om sprintarna fylls stiger C, ungefär 0,61 M per extra minut.
- Velocity är det osäkra talet, ±26 % per sprint. Den hittills levererade mixen (små motor- och spel-uppgifter) säger lite om de tunga renderingsuppgifterna.
- Total räknar cache-läsningar fullt (90–95 % av volymen). Om målet är kronor behövs ett prisviktat mått.

## Invändningar som fällde eller justerade förslagen

- **alla tre (gemensamt fel)**: Backtesten mäter fel sak. Siffrorna 16 % mot 41–50 % (min kontroll: rullande S2–S4 16,7 % mot 49,9 %, LOO 15,6 % mot 40,7 %) gäller prognosen av NÄSTA sprints kostnad givet planen. De gäller inte restprognosen. Räknar man restprognosen i bas-enheter blir 'ny modell' (Σbas_kvar/V)·C exakt den poolade kvoten Σfaktiskt/Σbas. Planeraren visar det själv (k_T = 1,252 = pooled). Den poolade kvoten har 37,8 % rullande fel på samma test (31,1 % över S2–S5). Restprognosen förbättras alltså bara av två saker: summa/summa i stället för kedjad EMA av kvoter (ger lugnare förlopp) och valet av storleksenhet. Restprognosens osäkerhet styrs av V. Velocity har rullande fel -20/+50/-25/-12 % (MAPE 26,6 % i est_sprintar, 30,0 % i bas_total), och inget förslag backtestar det hela vägen.
- **alla tre**: Sprint 5 har körts och ligger i repot (sprintar.csv rad 5, matningar/sprint-5.json: total 3 696 596, output 27 593, 5,5 min, levererat 1,225 est_sprintar). Förslagen bygger på 4 sprintar, så S5 är ett riktigt test utanför stickprovet. Prognos för S5 med data från S1–S4: konstant medel C ger -6,2 % (total) och -5,5 % (output). Median ger -8,8 % och -20,2 %. EMA 0,5 ger -11,0 % och -13,5 %. Poolad kvot bas ger +11,0 % och +6,8 %. Nuvarande loggad prognos ger +21,1 % och +22,8 %. Slutsatsen att tidsrutan styr kostnaden håller. Gamla modellen hade S2–S5 MAPE 42,7 % (total) och 32,7 % (output). Konstant medel hade 14,1 % och 29,3 %.
- **statistiker**: Medianen för C_output är överanpassad till en utliggare (S2, 39,9 k). På S5 missade medianen med -20 % och medlet med -5,5 %. Rullande S2–S5 ger median 27,2 % och medel 29,3 %, alltså ingen skillnad inom bruset. Med n = 5 är output-CV nu 0,31 och inte 0,36. Använd samma estimator för total och output (medel med viktgolv). Övriga siffror stämmer när jag räknar om dem: r = -0,11 och 0,21, kritiskt r(df=2) = 0,950, 775 k/min, V 1,081, rest 139 sprintar, KI ±45 %, restförlopp 486/497/552/482.
- **process**: Strukturmodellen med trend i huvudloopen bygger på 4 punkter. Den träffade S5 per svar (förutsade 228 k, utfall 227 k), men huvudloopens svar hoppade från 4 till 7 och dess del blev 1,59 M, alltså 43 % av sprinten. Rullande S2–S5 slår komponentmodellerna inte enkelt medel: A_medel + H_ema 14,4 %, A + H_senaste 16,4 %, medel 14,1 %. EMA α 0,3 är likvärdigt med medel (13,8 % mot 14,1 %) men har bias -4,5 %. Ett påstående bör stramas upp: '2,95–4,18 M' är min–max och inget intervall. Fördelningen av utfall efter levererade est_sprintar är bra och tas med. Process påpekar inte att O1 och O3 (AI-genomförbarhet 'hel', bas 0,4–0,5 M) och M2 ('delvis') har est_sprintar = 0. I en modell som räknar i est_sprintar blir deras prognos 0 tokens, vilket är ett hål.
- **planerare**: 'total ≈ 141 k per svar (R² 0,97)' är vilseledande. 141 k är lutningen i OLS med intercept -1,21 M. Snittet är 99–116 k per svar. 'k_T ±0,15 (±12 %)' underskattar osäkerheten: kvotskattarens standardfel på S1–S4 är 0,198 (±16 %). Den rullande starten i teamets förhandsvärde (2,6 M, 50,8 k output) ger -10,9 % och +12,5 % på S5, sämre än att starta i data. Planeraren medger detta själv. bas_total som storleksmått ger sämre velocity än est_sprintar: CV 0,23 mot 0,21, rullande MAPE 30,0 % mot 26,6 %, nästa-sprint-kvot 31,1 % mot 26,6 %. Viktschemat w = max(1/(n+1), 0,2) och uppdelningen av restprognosens förändring i fyra termer är däremot de bästa idéerna i materialet och tas med. Utan förhandsvärde är schemat identiskt med kumulativt medel till och med n = 5.
- **alla tre**: Ingen modell går att utvärdera per uppgift. faktisk_* i prognos.csv fördelas proportionellt mot prognosen (prognos.mjs steg 1), så kvoten per uppgift är per konstruktion samma som sprintens. Alla tre påpekar detta korrekt. Påståendet att kostnaden inte beror på storleken gäller bara inom det intervall som observerats: 0,75–1,33 est_sprintar och 1,8–3,4 M bas per sprint, med 3,7–5,6 av 10 minuter. Med S5 är r(T, bas) = -0,03 och r(T, minuter) = 0,91.
