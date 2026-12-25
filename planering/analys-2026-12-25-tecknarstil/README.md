# Ska tecknarna ritas om i ny stil? Analys 2026-12-25

Underlaget är en bild med en figur i fem poser: tjock svart kontur, plana färger, stora ögon och tydliga muddar. Frågan är om Passa tecknets tio personer ska tecknas så.

> **Uppdaterat samma dag:** variant C är byggd i motorn. Stilen är provad och godkänd för släpp i appen. Kragarna, glasögonen, brynen och konturen över axlarna är rättade sedan exemplen nedan gjordes, och Nour är utbytt mot Lea. Bilderna visar provet, inte den färdiga stilen. Patchen i `underlag/` gäller motorn före bytet.

## Slutsats

**Ja till stilen, nej till att kopiera den rakt av.** Ta ansiktet, den kraftigare konturen runt kroppen och de tydliga muddarna. Behåll dagens händer, med något kraftigare kontur. Det är variant C nedan. Behåll 3D-motorn och byt inte till färdigritade bilder.

## Så är exemplen gjorda

Exemplen är ritade av appens egen motor med riktiga recept ur `data/tecken.json`. Bara ritningen skiljer, rörelserna är desamma.

| Variant | Kontur kropp / hand | Handflata och naglar | Ansikte |
|---|---|---|---|
| A. I dag | 4,2 / 2,7 mm | Ljusare handflata, naglar | Små ögon, svag näsa |
| B. Som bilden | 8,8 / 7,8 mm | Samma färg på båda sidor, inga naglar | Som bilden |
| C. Blandning | 6,8 / 4,2 mm | Som i dag, plus en linje i handflatan | Som bilden, med svaga kinder |

- [01-hej-och-ansikte.png](bilder/01-hej-och-ansikte.png): en figur lik den i bilden
- [02-tecken-i-mobilstorlek.png](bilder/02-tecken-i-mobilstorlek.png): teckenspråk, mamma, arg och igen på en 390 px bred duk
- [03-handformer.png](bilder/03-handformer.png): fem handformer, handflata och handrygg
- [04-alla-tio.png](bilder/04-alla-tio.png): alla personer i A och C

![Hej och ansikte](bilder/01-hej-och-ansikte.png)

## Det som blir bättre

- **Ansiktet syns på håll.** Större ögonvitor, mörkare bryn och en tydlig näslinje gör blick och min lättare att läsa. De är en del av teckenspråket, inte dekor.
- **Figuren passar appen.** Knappar och kort har redan 3 px svarta konturer (R5). Dagens tecknare har tunnare linjer än allt runt omkring.
- **Muddarna visar var handen börjar.**
- **Personerna känns igen.** Hår, kläder, glasögon, sjal och rullstol fungerar i stilen.

## Det som blir sämre om bilden kopieras rakt av

![Handformer](bilder/03-handformer.png)

- **Handflata och handrygg blir lika.** I bilden har de samma färg. Vart handflatan är vänd kan skilja två tecken åt, så den ljusare handflatan och naglarna måste vara kvar.
- **Konturen äter upp fingrarna.** På en 390 px bred duk är ett pekfinger ungefär 9 px brett. Bildens kontur blir då ungefär 3 px på var sida, och mellanrummen fylls med svart. Det syns i Klo och Knuten, och i tecknet igen.
- **Handen syns för dåligt mot tröjan.** Färgerna i bilden ger kontrasten 2,3:1 mellan hand och tröja. Appens gräns är 2,6:1. Använd inte bildens färger, bara dess form.
- **Svart kontur hjälper inte på mörka kläder.** Kofi och Ravi har mörka tröjor, och där försvinner linjen. De behöver fortfarande kontrasten mellan hud och tyg.

## Varför inte färdigritade bilder

Bildens uttryck kommer delvis av att varje pose är ritad för sig. Appen har 215 tecken, tio personer, sidovy, spegling och ändrad fart. Med ritade bilder skulle varje kombination behöva egna bilder. Händerna måste dessutom vara exakta: i bildens hälsning syns bara tre fingrar och tumme, vilket duger i en illustration men inte i ett tecken.

En stillbild passar däremot på startskärmen eller vinnarskärmen, där ingen ska lära sig ett tecken av den. Kontrollera i så fall först vem som har rätt till den.

## Vad ett byte kräver

Provet ändrar 6 filer i `motor/`, mest i `motor/rita/`. Vi körde 37 tester på motorn, kontrasten och personerna med C påslagen:

- 34 går igenom, bland dem alla som jämför tecknens rörelser med facit.
- 3 faller. Ett är ritarens facit, som ska skrivas om vid ett avsett byte. Två letar efter halsen på dess gamla plats, som provet har flyttat.

Kvar att göra innan C kan bli standard:

1. Snygga till kragen, där en mörk kant sticker fram, och skarven vid handleden, som finns redan i dag.
2. Se över glasögonen mot de större ögonen (Ingrid, Mei och Ravi).
3. Granska alla 215 tecken i mobilstorlek och mäta farten på en äldre mobil. Farten är inte mätt.
4. Låta döva granskare jämföra A och C. Det här är en expertbedömning, ingen har provat stilarna.

## Provet

[underlag/stilprov.patch](underlag/stilprov.patch) innehåller hela ändringen. Lägg på den med `git apply` och välj stil i motorns testsida med `?stil=bland` eller `?stil=bild`. Utan `stil` ritas allt som i dag.
