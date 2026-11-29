# Small Theft Bicycle

Et top-down open-world-spil til browseren (Chrome/Vivaldi). Lea stjæler cykler i det rigtige Hillerød, bygget ud fra OpenStreetMap, og arbejder sig op hos den mystiske **Kæden** i Allerød, frem mod **The Big Kvikk Lunsj Heist**.

**Spil:** https://dotdkay.github.io/SmallTheftBicycle/
**Bagom:** https://dotdkay.github.io/SmallTheftBicycle/bagom/

## Styring

| | Tastatur | Gamepad |
|---|---|---|
| Gå / styr | WASD / pile (kan sættes til "følg figuren" under Indstillinger) | Venstre pind |
| Træd i pedalerne / brems | W / S | RT / LT |
| Hop / skrid (på cykel) | Mellemrum / Shift | A / B |
| Wheelie / i luften: drej, no hands | W+S / A-D, Q | RT+LT / pind, LB |
| Løb | Shift | B |
| Stjæl, stig af, køb, gem | E (hold for lås) | Y |
| Slå / skyd | Mellemrum | X |
| Skift våben (og vare i butik) | Q | LB |
| Radio | R | RB |
| Telefon (sms, journal, samling, bander, avis) | T (Q skifter fane) | Back (LB skifter fane) |
| Valg i historien | E / Q | Y / LB |
| Lejlighed og garage | E ved døren, pile + Enter | Y, D-pad + A, B lukker |
| Kort | M | Tryk højre pind ind |
| Pause (med styringsoversigt) | Esc | Start |
| Indstillinger | O | via pausemenuen |
| Konsol | ½ (til venstre for 1) | |

## Historien

Kæden sender Lea opgaver som sms (se dem igen på telefonen, T):

1. Velkommen til Hillerød – stjæl en cykel og sælg den i Cykelkælderen
2. Den gule racer – fra Frederiksborg Slot til Kongens Vænge på tid (belønning: boltsaks)
3. Våde nætter i gågaden – to cykler i regnvejr (belønning: boldtræ)
4. Betjentens cykel – stjæl en politicykel og ryst politiet af
5. Toget til Allerød – S-toget med en racer eller elcykel til Kædens hæler
6. Kædens indkøbsliste – to cykler i Allerød
7. Kvikk Lunsj-jagten – tre gemte Kvikk Lunsj i Allerød
8. **The Big Kvikk Lunsj Heist** – finalen på del 1

**Del 2: Ringklokkerne** (en rivaliserende cykelbande fra Hillerød)

9. Tyven med ringklokken – fang en flygtende tyv i Allerød
10. Ringklokkernes lager – hent Kædens guldcykler ved Erhvervshuset, forbi bøllerne
11. Rundt om Slotssøen – checkpoint-løb på tid
12. Pizza på rekordtid – tre pizzaer fra Slots Pizza til rigtige adresser
13. Flyglet – en skrøbelig ladcykel fra Royal Stage til Hillerød Bibliotek
14. Dommerens elcykel – fra Retten i Hillerød med S-toget til Allerød
15. Klokkeren ved Fangetårnet – bosskamp
16. Fred i Allerød – afslutningen

**Del 3: Den falske Kæde**

17. Kvikk Lunsj-smuglerne – ægte vare ud til seks kunder på tid
18. Den falske Kæde – fang bedrageren i Allerød
19. Kæden er forsvundet – følg sporene rundt i Hillerød
20. Befri Kæden – Hørsholm-Henrik og hans bande ved Badstueslottet
21. Hjem med Kæden – ladcykel, politi og S-tog

**Del 4: Bandekrigen** (med valg og fire slutninger)

22. Fru Hansens røde damecykel – giv den tilbage, eller sælg den til Lyssky Lars?
23. Krigserklæring – vælg side: Ringklokkerne eller Hørsholm-banden
24. Pizzamandens tip – følg pizzaruten til rivalernes lager
25. Dommerens dilemma – skaf regnskabsbogen og giv den til loven eller til Kæden
26. Slaget om Torvet – stort slagsmål med dine allierede ved din side
27. Hillerøds nye orden – slutningen afhænger af dine valg

Valg: E (gamepad Y) eller Q (gamepad LB), når valgboksen dukker op.

**Sidejob** (kan tages igen og igen, i begge byer): Cykelbud (pakker på tid), Bestillingstyveri (en bestemt cykel i en bestemt farve), Gadeløb (checkpoints på tid), Pantjagt (flasker før tiden løber ud), Cykeltaxa (passagerer på ladcykel) og Politiflugt (hold dig fri i 75 sekunder med 3 stjerner).

**Nyt (29. nov):** cykelkunst (hop, skrid, wheelie, 360, ramper, trappehop, stil-point), klap hunden, bip-tale, S-tog, busser, svaner og katte, fem låsetyper, betjente på cykel, skjulesteder, byen der husker tyverier (skilte, plakater, Hillerød Posten), døgnrytme og Leas garage med pynt, opgraderinger og cykelsamling (12 typer). Fase 6: 38 bedrifter, 30 kunst-stjerner over ramper og trapper, Kvikk Lunsj under træer og over ramper, 12 postkort (selfies ved seværdigheder), Kædens daglige opgaver og Leas lejlighed med trofævæg og møbler (telefonens fane "Samling"). Fase 5: tre bander (Kæden, Ringklokkerne, Hørsholm-banden) med kvarterer på kortet, rygte, bandejob og seks evner (telefonens fane "Bander"). Fase 9: årstider der skifter hver 7. spil-dag (sne, glatte veje, julelys, nisser, efterårsblade), torvedag, julemarked med julemanden, Slotsfest, Hillerød Cykelløb og nytårsaften med fyrværkeri.

Derudover: cyklister man kan hive af cyklen, vrede ejere, pølsevogne (liv), butikker (våben, cykler, ny frisure), Kvikk Lunsj gemt rundt omkring og radio på cyklen.

## Udvikling

Ren HTML5/JavaScript uden byggeværktøjer. Åbn `index.html` direkte, eller server mappen.

- `data/*.js`: kortdata. Genskabes med `pwsh tools/osm-fetch.ps1` (henter fra Overpass og konverterer).
- `js/world.js`: bygger verden (bygninger, veje, vand, træer, vejnet).
- `js/render.js`: pixelart-renderer med perspektiv, chunks, lys og vejr.
- `js/game.js`, `js/combat.js`, `js/missions.js`: spillet, politi/våben/butikker og missioner.
- `tools/shot.ps1`: screenshot med headless Chrome, fx `-Query "start&klok=22&sted=station&sim=5"`.

Testparametre i adressen: `?start&klok=22&regn&sted=slot&cykel=racer&efterlyst=3&vaaben&mission=4&sim=10`.

Kortdata © OpenStreetMap contributors, ODbL.
