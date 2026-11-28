# Small Theft Bicycle

Et top-down open-world-spil til browseren (Chrome/Vivaldi). Lea stjæler cykler i det rigtige Hillerød, bygget ud fra OpenStreetMap, og arbejder sig op hos den mystiske **Kæden** i Allerød, frem mod **The Big Kvikk Lunsj Heist**.

**Spil:** https://dotdkay.github.io/SmallTheftBicycle/
**Bagom:** https://dotdkay.github.io/SmallTheftBicycle/bagom/

## Styring

| | Tastatur | Gamepad |
|---|---|---|
| Gå / styr | WASD / pile (kan sættes til "følg figuren" under Indstillinger) | Venstre pind |
| Træd i pedalerne / brems | W / S | RT (eller A) / LT |
| Løb | Shift | B |
| Stjæl, stig af, køb, gem | E (hold for lås) | Y |
| Slå / skyd | Mellemrum | X |
| Skift våben (og vare i butik) | Q | LB |
| Radio | R | RB |
| Telefon (sms + journal) | T | Back |
| Kort | M | Tryk højre pind ind |
| Pause (med styringsoversigt) | Esc | Start |
| Indstillinger | O | via pausemenuen |
| Konsol | ½ (til venstre for 1) | |

## Udvikling

Ren HTML5/JavaScript uden byggeværktøjer. Åbn `index.html` direkte, eller server mappen.

- `data/*.js`: kortdata. Genskabes med `pwsh tools/osm-fetch.ps1` (henter fra Overpass og konverterer).
- `js/world.js`: bygger verden (bygninger, veje, vand, træer, vejnet).
- `js/render.js`: pixelart-renderer med perspektiv, chunks, lys og vejr.
- `js/game.js`, `js/combat.js`, `js/missions.js`: spillet, politi/våben/butikker og missioner.
- `tools/shot.ps1`: screenshot med headless Chrome, fx `-Query "start&klok=22&sted=station&sim=5"`.

Testparametre i adressen: `?start&klok=22&regn&sted=slot&cykel=racer&efterlyst=3&vaaben&mission=4&sim=10`.

Kortdata © OpenStreetMap contributors, ODbL.
