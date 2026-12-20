# Receptformat: rörelsesteg

Ett recept i `data/tecken.json` har `form`, `rikt`, `vrid`, valfri `start` och en lista `steg`.
Varje steg har en `typ`. Håll skrivs som namn (`upp`, `ned`, `fram`, `in`, `höger`, `vänster`),
som en lista som summeras (`["fram", "höger"]`) eller som `[x, y, z]`. Längder är i meter.
`motor/validera.js` kontrollerar fälten och ger svenska fel med sökväg, till exempel
`x: steg[0].antal: måste vara ett heltal som är minst 1, fick 0`.

| typ | obligatoriska fält | valfria fält | rörelse |
|---|---|---|---|
| `håll` | – | `tid` | handen står still |
| `för` | `hall` | `langd`, `bage`, `bagHojd`, `rikt`, `vrid`, `form`, `tid`, `mjuk` | rak rörelse, eller båge med `bage` |
| `kontakt` | `mot` eller `kontakt` | `del`, `flytt`, `tid` | en handdel förs till ett läge |
| `slå` | `hall` | `grader`, `form`, `flytt`, `tid` | handen vrids kring handleden |
| `vrid` | `till` | `form`, `tid` | underarmen vrids |
| `form` | `till` | `tid`, `mjuk` | handformen byts |
| `cirkel` | `u`, `w` | `radie`, `varv`, `tid` | cirkel som börjar åt `u` och går mot `w` |
| `sicksack` | `hall`, `tvär`, `antal` | `langd`, `bredd`, `tid` | se nedan |
| `spiral` | `u`, `w`, `radie`, `slutradie` | `varv`, `fram`, `langd`, `tid` | se nedan |
| `upprepa` | `steg` | `n`, `krymp` | stegen körs `n` gånger (standard 2) |

## Nya steg i sprint 19 (B8)

- **`sicksack`** går `langd` (standard 0,1) längs `hall` i `antal` delsträckor, en nyckel per hörn.
  Hörnen växlar ±`bredd`/2 (standard 0,03) längs `tvär`, och sista nyckeln landar på linjens slut.
  Rörelsen är jämn (`lin`). `antal` måste vara ett heltal ≥ 1.
- **`spiral`** är en cirkel där radien går jämnt från `radie` till `slutradie` under `varv` varv
  (10 nycklar per varv). Mindre slutradie ger en spiral inåt, större en spiral utåt. Med `fram`
  (ett håll) och `langd` flyttas mittpunkten samtidigt framåt, som en skruv. Radierna måste vara > 0.
- **`upprepa` med `krymp`** (0 till under 1): varje varv skalar `langd`, `radie`, `slutradie`,
  `bredd` och `bagHojd` med (1 − krymp)^i, där i är varvets nummer från 0. Utan `krymp` är
  upprepningen exakt som förut.

Exempel (påhittade rörelser, inget riktigt tecken):

```json
{ "typ": "sicksack", "hall": "ned", "tvär": "höger", "antal": 4, "langd": 0.12, "bredd": 0.04 }
{ "typ": "spiral", "u": "höger", "w": "upp", "varv": 2, "radie": 0.05, "slutradie": 0.01 }
{ "typ": "upprepa", "n": 3, "krymp": 0.4, "steg": [{ "typ": "för", "hall": "höger", "langd": 0.08 }] }
```

Inga tecken i `data/` använder de nya stegen än. Tecken som gör det är ogranskade utkast
tills döva granskare har godkänt dem.
