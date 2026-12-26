# Passa tecknet – koncept

Ett sällskapsspel för en mobil och ett helt sällskap, där man lär sig
grunderna i svenskt teckenspråk (STS). Byggt i samma anda som
[Kluriga kartan](https://github.com/paokarlsson/svea): installerbar webbapp,
inga konton, ingen server, fungerar offline.

> Arbetsnamn. Allt i spelet är svenskt teckenspråk, inte TAKK eller tecken som stöd.
> Spelet ersätter inte en kurs eller döva lärare.

## Tesen

Lär dig rätt liten del av tecknen och klara vardagsmötet.

- I Svensk teckenspråkskorpus (Börstell, Hörberg & Östling 2016, 44 786 tecken)
  står de 20 vanligaste tecknen för drygt en fjärdedel av allt som tecknas.
  Ungefär vart sjätte tecken är en pekning, och bokstavering är cirka 4 %.
- För nyzeeländskt teckenspråk räcker 116 tecken till hälften och 665 till 80 %.
  Någon sådan kurva är inte publicerad för STS.
- 80 % av tecknen är inte 80 % av förståelsen. Målet är att klara ett enkelt
  vardagsmöte, inte att följa ett samtal i full fart.
- Den som formar tecknet med egna händer minns det bättre, och nybörjare har
  lättast för ikoniska tecken.
- Appen övar i dag bara att känna igen tecken. Att göra dem själv uppmuntras när facit visas
  (Gör tecknet tillsammans!), men appen rättar det inte (analysens L7).

## Material och källor

Recepten bygger på Svenskt teckenspråkslexikon (Stockholms universitet, CC BY-NC-SA 4.0),
med erkännande, och teckendatat släpps under samma licens (se data/LICENS.md). Ingen film
eller bild från lexikon eller kurser används i appen. Tecknen ritas av en egen motor ur
korta recept, och recepten jämförs mot lexikonet som facit. Döva tecknare ska granska
varje tecken innan det kommer med i spelet.

## Motorn

Motorn ligger i koden och tecknen i datat. Ett recept på cirka 0,5 kB säger
handform, riktning, vridning, läge, rörelse och munrörelse. Motorn räknar själv
ut fingrar, armar, armbågar, tidslinje och mjuka övergångar, och anpassar
rörelserna till tecknarens kropp. Se [motor/](../motor/).

- Tio munsegment enligt Bergman & Wallin (2001).
- Utbytbar tecknare: hudton, hår, kön, ålder, kroppsform, kläder, skor och
  huvudbonad. Etnicitet är inget eget reglage, utan hudton, hår och hårfärg väljs var för sig.
- Testat: sex tecken (hej, tack, bil, äta, dricka, kaffe) jämförda ruta för ruta
  mot film, och 400 slumpade tecknare × sex tecken utan räknefel.
- Saknas: ögonbryn, huvudrörelser, blick, spelande fingrar och övergångar mellan tecken.

## Spelet

**Passa tecknet** bygger på bomben i Kluriga kartan: mobilen är en bomb med
dold timer, och den som håller den när det smäller förlorar ett liv.

- **Förstå:** mobilen tecknar, du väljer betydelse och skickar vidare när du har rätt.
  Svarar du fel har du bomben kvar. Sist kvar vinner. Reglerna är de i Passa flaggan.
- **Hemlig omröstning:** det lugna läget, också från Passa flaggan. Alla svarar i smyg på samma
  tecken och satsar 1–3 poäng. Sedan visas allas svar, och alla gör tecknet tillsammans.
- **Stafett:** du ser tecknet, lägger ner mobilen och tecknar för nästa
  spelare, som tar mobilen och svarar. Händerna behövs, så mobilen ligger på bordet.
- **Bomben syns:** pulsen syns i skärmens kant och vibrerar, så spelet går
  att spela tyst och tillsammans med döva.
- **Felsvar räknas ur recepten:** samma handform, samma läge eller samma
  kategori, och mer lika ju högre nivå. Minst två av tre kommer ur samma
  kategori, så att det inte räcker att ana vad tecknet handlar om.
- **Sorter** som i Kluriga kartan: Bara munnen, Udda fågeln, Spegeln,
  Bokstavera, Hur många?, Vad säger tecknaren?, Fråga eller inte?, Pussla meningen.
- **Pluggkort** med Kluriga kartans lådschema, plus "Teckna själv".
- **Bokstäver**: titta på handalfabetet, bokstavera sitt namn och träna på att läsa bokstäver och ord.
- **Meningar**: läs en hel tecknad mening, ett tecken i taget.
- **Samtal**: titta när två personer pratar med varandra och svara på frågor om vad de sa.
- **Möt tecknarna**: de tio personerna presenterar sig själva med korta tecknade meningar.

## Nybörjartrappan

Lätt med hög effekt först. Tiderna är uppskattningar.

| Steg | Vad | Tid | Effekt |
| --- | --- | --- | --- |
| 1 | Räddningslinan: titta på ansiktet, igen, långsamt, förstår inte, vad betyder | 10 min | Avgör allt |
| 2 | Pekningar: jag, du, den där, här, min | 20 min | Mycket hög |
| 3 | Ja, nej, inte och ansiktet: nick, skakning, frågeansikte, handflator upp | 20 min | Mycket hög |
| 4 | Läs munnen: substantiv bär ofta början av det svenska ordet | – | Hög |
| 5 | Gratistecknen: ett trettiotal ikoniska tecken | 1 h | Hög |
| 6 | Frågeord och limtecken: vad, var, vem, hur, men, ha, vill, kan, bra | 2 h | Hög |
| 7 | Fem handformer: flata handen, pekfingret, knutna handen, sprethanden, klohanden | 1 h | Medel–hög |
| 8 | Handalfabet och siffror | 3–4 h | Medel |
| 9 | Vardagsord efter frekvens, med repetition | Löpande | Avtagande |
| 10 | Rummet: riktade verb, avbildande tecken, rollbyte | Sent | Kräver riktiga tecknare |

Steg 1–5 är ett femtiotal tecken och räcker till en första spelkväll.

## Innehåll i första versionen

Cirka 300 tecken i 14 kategorier och 60 meningar: hälsa och be om hjälp, jag, du
och andra, frågor och svar, känslor, familj, mat och fika, tid, siffror, färger, djur,
hemma, skola och jobb, resa, väder och natur, saker man gör och beskrivande ord.

## Öppna frågor

- Granskning: vilka döva tecknare granskar, och hur ersätts de?
- Licens: får lexikonets textbeskrivningar användas som underlag för recept?
  Lexikonet är CC BY-NC-SA 4.0. Fråga SU.
- Prestanda på riktiga mobiler är inte mätt.
- STS-LEX (SU) väntas ge öppen data om frekvens och ikonicitet per tecken.

## Källor

- Börstell, Hörberg & Östling (2016), *Distribution and duration of signs and parts of speech in Swedish Sign Language*.
- Bergman & Wallin (2001), om munrörelser i svenskt teckenspråk.
- Gimeno-Martínez, Sánchez & Baus (2023), *Language Learning* 73(3): flera tecknare hjälpte minnet av nya tecken i vissa uppgifter.
- [Svenskt teckenspråkslexikon](https://teckensprakslexikon.su.se/) (endast som facit, inget material kopierat).
- Handformsstatistik räknad på lexikonets öppna data via [zrajm/teckentranskription](https://github.com/zrajm/teckentranskription).

Backloggen finns i [backlogg.md](backlogg.md).
