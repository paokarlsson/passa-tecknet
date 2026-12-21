# Lessons learned: sprintserien för Passa tecknet

Skriven efter sprint 83 (2026-12-21), när serien stoppades. Underlaget (`sprintar.csv`, `matningar/` och `sprintloggar/`) togs bort ur repot tillsammans med prognosverktygen och finns kvar i git-historiken.

## Kort sammanfattning

Ett AI-team (arkitekt, utvecklare, testare och release) körde 83 sprintar under cirka 13,5 timmar. Varje sprint publicerades automatiskt till GitHub Pages.

| Mått | Värde |
|---|---|
| Spelbara tecken | 215 |
| Tester | 1 115 |
| CI | grönt i 76 av 78 körningar |
| Tokens totalt | cirka 526 M, utan huvudsessionen |
| Kvar i backloggen | cirka 55 punkter |

Tekniskt fungerade upplägget: koden höll ihop, testerna växte och ingen trasig version publicerades. Det blev ändå allt dyrare och långsammare per levererad del.

| Sprintar | Tokens per sprint |
|---|---|
| 1–20 | 3,4 M |
| 61–83 | 8,8 M |

Under sprint 78–83 sjönk leveransen till nästan noll, trots att tiden per sprint var oförändrad.

## Det här gick bra

- **Automatisk publicering.**
  - Grenen testas och flyttas till main, och sidan publiceras utan manuella steg.
  - Testerna stoppade fel innan de nådde användarna, till exempel i sprint 72.
- **Skript i stället för agenter för mekaniska steg.**
  - Uppgifterna gjordes av skript, bland annat `kandidater.py`, `forbered.py`, `sprintlogg.py`, `release.sh` och `testa.sh`:
    - plocka fram öppna punkter
    - räkna nya tecken
    - logga sprinten
    - köra testerna tyst
  - Det gav mindre läsning, färre fel och en komplett logg per sprint.
- **Tydliga produktprinciper,** till exempel "Spelet är för sällskapsspel. Plugg är för ensamt plugg."
  - De gjorde att arkitekten kunde prioritera själv utan att fråga.
- **Parallella spår.** Flera utvecklare arbetade samtidigt på olika filer utan konflikter.

## Lärdomar

### 1. Den fasta kostnaden per sprint måste mätas innan tidsmålet sätts
- **Vad hände:** Målet var 10 minuter per sprint. Men tre steg tog cirka 10 minuter tillsammans, hur lite som än byggdes:
  - arkitekt, cirka 1 min
  - testare, 2–4 min
  - release, cirka 6 min: npm test 87 s, push och väntan på CI
- **Följd:** Efter varje sprint som drog över gjordes nästa mindre. Då uppstod en nedåtspiral.
  - Tiden låg kvar på 750–890 s.
  - Leveransen sjönk från K8 0,3 + R10 0,3 + 5 tecken i sprint 78 till K8 0,045 i sprint 83.
  - Prognosen steg från 58 till 83 sprintar kvar.
- **Nästa gång:**
  - Mät steg för steg vad en tom sprint kostar.
  - Låt tidsmålet bara gälla det som byggs.
  - Ändra processen när det går för långsamt. Att bara krympa innehållet hjälper inte.

### 2. Kostnaden styrs av antalet steg gånger kontextens storlek
- **Vad hände:**
  - 94 % av alla tokens var omläsning av cachad kontext. Bara 0,7 % var text som agenterna själva skrev.
  - Varje agent startade med cirka 68 000 tokens innan den gjort något, och kontexten växte till 90 000–115 000.
  - Det mesta är system- och verktygstext, bland annat från anslutna tjänster som sprintarna inte använder.
  - Utvecklarna gjorde cirka 1 300 verktygsanrop under sprint 60–83 och stod för 73 % av alla tokens.
- **Nästa gång:**
  - Färre och större steg per agent, med flera kommandon i samma anrop.
  - Korta verktygssvar.
  - Koppla bort tjänster som inte behövs i den miljö där sprintarna körs.
  - Använd en billigare modell för mekaniska roller.

### 3. Vänta inte på CI inne i sprinten
- **Vad hände:** Release-agenten väntade cirka 6 minuter per sprint på test, push och CI. Under tiden stod allt annat still.
- **Nästa gång:** Låt nästa sprint börja medan CI kör. Ett CI-fel tas om hand i sprinten efter.

### 4. Agenter ska inte skriva fritt i data som maskiner läser
- **Vad hände:** I sprint 72 skrev arkitekten texten "oförändrad" i ett talfält i prognosen. Testerna blev röda, och leveransen fick vänta en sprint.
- **Nästa gång:**
  - Alla ändringar i strukturerad data går via ett skript som kontrollerar värdet.
  - Ännu bättre är att agenten inte ändrar sådan data alls.

### 5. Behörighetsregler kräver exakt samma kommando
- **Vad hände:** I sprint 76 lade release-agenten till en pipe och `echo` efter det godkända kommandot. Då gällde inte regeln, och releasen stoppades.
- **Nästa gång:** Låt ett skript sköta allt runt kommandot, så att agenten bara behöver köra ett exakt kommando. Hantera en stoppad release som ett normalfall, inte som ett fel.

### 6. Leveranser ska räknas av maskiner, inte uppskattas av agenter
- **Vad hände:**
  - Testare rapporterade andelar på olika sätt, ibland som del av planen och ibland som del av hela uppgiften.
  - Leveranser räknades dubbelt: E4 i sprint 72 och 73, och I10 i sprint 76 och 77.
- **Nästa gång:** Räkna det som går att räkna direkt ur koden, till exempel nya tecken jämfört med förra versionen, som `forbered.py` gör. Spärra också mot att samma leverans räknas två gånger.

### 7. En enkel prognos räcker
- **Vad hände:**
  - Prognosmodellen med kapacitet, kvoter och intervall fick rättas för hand flera gånger.
  - Spannet var ändå mycket brett: 137 M–1,18 miljarder tokens.
- **Nästa gång:** Använd ett enkelt mått som "levererat per sprint de senaste fem sprintarna". Logga allt, men rätta inte modellen för hand. Det beslutades först sent i serien.

### 8. Backloggen växer under arbetet
- **Vad hände:** Under körningen tillkom bland annat I9, I10, I11, K8 och M6. Det var bra önskemål, men de flyttade slutdatumet.
- **Nästa gång:** Räkna med att backloggen växer i prognosen, och visa skilt vad som är nytt och vad som är kvar.

### 9. Mänskliga beroenden ska fram tidigt
- **Vad hände:** Flera punkter kan inte bli helt klara utan en människa:
  - granskning av tecken mot lexikonet
  - test med skärmläsare
  - användartester
  - beslut om kontrast och K8
- **Nästa gång:** Lista sådana beroenden från början och lägg dem i en egen kö som människan betar av parallellt. Annars blir de liggande till slutet.

### 10. Tecken bör produceras i större satser
- **Vad hände:** Sprintarna gav 1–5 tecken var. Med en fast kostnad på 4–9 M tokens per sprint blev varje tecken mycket dyrt.
- **Nästa gång:** Gör 20–30 tecken per agent och kontrollera dem med skript. Låt en människa granska i efterhand.

### 11. Huvudsessionen ska också mätas
- **Vad hände:** Huvudsessionens tokens kom aldrig med i mätningen. Det gäller planering, felsökning, sammanfattningar och de långa sessionerna som komprimerades. Den verkliga totalen är därför högre än 526 M.
- **Nästa gång:** Mät huvudsessionen också, och starta en ny session i stället för att låta en köra i många timmar.

## Om arbetet tas upp igen

1. Ta bort målet på 10 minuter, eller låt det bara gälla bygget.
2. Låt CI köra parallellt med nästa sprint.
3. Använd en billigare modell för release, testare och teckenrecept.
4. Gör större satser och färre steg per agent.
5. Koppla bort tjänster som inte används i sprintmiljön.
6. Ta fram en lista över mänskliga beroenden och be om svar direkt. Två frågor är öppna:
   - Ska ljusa tröjor och hår nå kontrasten 3:1?
   - Är det rätt tolkning av K8 att sex namngivna personer ersätter de slumpade tecknarna?
