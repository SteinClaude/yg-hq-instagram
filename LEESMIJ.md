# @ygdigital.nl: automatisch plaatsen (YG Digital HQ)

Sinds 9 november 2026 is het Instagram-account @ygdigital.nl van **YG Digital HQ**, niet meer van Manon
(besluit Andries, 9 nov: *"nee de yg-digital.nl instagram word van het yg-digital HQ en niet meer van manon"*).
Deze map is de eigen automaat van het account. De techniek komt uit `yg-instagram` (Manon), die daar sinds
september werkt; hier staat alleen wat @ygdigital.nl nodig heeft.

Sinds 25 november 2026 is het account **Engelstalig, zoals de site** (besluit Andries, wo 25 nov: *"Engels, zoals de site"*);
het merkplan van 9 nov (`yg-digital HQ/concept/merkplan-2026-11-09.md`) noemde nog Nederlands. Het concept voor de
eerste reeks (EN01 t/m EN09) staat in `yg-digital HQ/concept/instagram-2026-11-25/` en komt pas hierheen na
"pakket OK" per bericht.

**Stand 29 nov:** de sleutel werkt weer sinds 28 nov (Andries zette een nieuwe; geldig tot rond 27 jan 2027). Op zo 29 nov 2026
plaatste de automaat de eerste reeks, negen losse beelden L01 t/m L09 (pakket OK Andries, zie de commit van 29 nov).

## Hoe het werkt

Elk uur kijkt GitHub Actions in `planning.json` wat er aan de beurt is, plaatst dat via de Instagram API
(`graph.instagram.com`, Instagram-login) en schrijft het weg in `gedaan.json`, zodat niets twee keer gebeurt.
Je computer mag uit. Kosten: geen (Meta rekent niets, Actions is gratis voor openbare mappen).

Let op: GitHub houdt het uurschema niet strak aan. Van 23 tot 25 nov draaide de automaat maar een paar keer per dag.
Alles wat bij een run aan de beurt is, gaat in die ene run uit, in de volgorde van de planning (tot 18 uur te laat).
Moet iets op een vast moment uit: *Actions → Plaatsen op Instagram (@ygdigital.nl) → Run workflow*.

| | |
|---|---|
| `planning.json` | Wat er wanneer geplaatst wordt. **Leeg zolang het account op pauze staat.** |
| `beeld/` | De platen als JPEG. Instagram haalt ze hier zelf op. |
| `pakketten/` | Goedgekeurde pakketten: platen, `bijschrift.txt`, `beeldbeschrijvingen.txt`. |
| `gedaan.json` | Wat al geplaatst is. Wordt vanzelf bijgewerkt. |
| `sleutel.json` | Vingerafdruk en datum van de sleutel, om op tijd te waarschuwen (verschijnt na de eerste run). |
| `src/plaatsen.cjs` | Het script dat het werk doet. |
| `src/instagram.cjs` | De koppeling met Instagram. |
| `gereedschap/plan-carrousel.cjs` | Zet één goedgekeurde carrousel uit een pakket in de planning. Codes als EN01; `--taal=en` (standaard) zet de platen in `beeld/berichten/en/`. Eerst met `--proef`. |
| `gereedschap/plan-reel.cjs` | Zet één goedgekeurde video (reel, 9:16) met omslag en bijschrift in de planning. Eerst met `--proef`. |
| `gereedschap/controleer.cjs` | Toetst of sleutel en accountnummer werken. |
| `gereedschap/vernieuw-token.cjs` | Elke twee maanden: vernieuwt de sleutel. |

**Video's (reels).** Er is nog geen video door de automaat gegaan (stand 30 nov 2026). De eerste keer daarom: na de push eerst de
proefstand, *Run workflow* met het adres van de video in het veld `proefvideo` (en de omslag in `proefomslag`). Instagram haalt de
video dan op en zet hem om, maar er wordt niets geplaatst. Pas als dat goed gaat de echte run, met lege velden. Een video komt altijd
ook in het raster van het profiel; de automaat zet er geen muziek onder en geeft geen beeldbeschrijving mee.

De map is **openbaar**, want Instagram haalt de platen op van een openbaar adres. De sleutel staat in GitHub Secrets en nooit in de bestanden.

## Eenmalig instellen (Andries, ongeveer 15 minuten)

1. **Map op GitHub.** `SteinClaude/yg-hq-instagram`, openbaar. (Gedaan 9 nov.)
2. **Nieuwe sleutel voor @ygdigital.nl.** In de bestaande Meta-app *YG Digital plaatser* (ontwikkelmodus;
   @ygdigital.nl heeft daar al de rol Instagram Tester): *Instagram* → *API setup with Instagram login* →
   bij @ygdigital.nl **Generate token**. Kopieer de sleutel en het accountnummer (Instagram user ID).
   De sleutel van 9 november wordt sinds 13 november geweigerd; dan dus opnieuw **Generate token** (staat het account
   er niet meer bij: *Add account*). Het accountnummer blijft meestal hetzelfde; dan hoeft alleen `IG_TOKEN` opnieuw.
   Plak de sleutel alleen in GitHub, nergens anders.
3. **Twee geheimen zetten** in deze map op GitHub: *Settings → Secrets and variables → Actions → New repository secret*:
   - `IG_TOKEN`: de sleutel
   - `IG_USER_ID`: het accountnummer
4. **Proef:** *Actions → Plaatsen op Instagram (@ygdigital.nl) → Run workflow*. Met een lege planning
   meldt hij "Sleutel werkt, account @ygdigital.nl" en "Niets te plaatsen". Er wordt niets geplaatst.

Pas daarna haalt Eva @ygdigital.nl uit de automaat van Manon (geheimen `IG_TOKEN` en `IG_USER_ID` daar weg),
zodat er nooit twee automaten voor hetzelfde account draaien.

## Regels

- **Niets in de planning zonder "pakket OK <code>" van Andries** voor dat pakket. Elk OK letterlijk,
  met datum en tijd, in de commit die erop volgt.
- Prijs alleen in de "zo werkt het"-post. Geen echte klanten of prospects in beeld of tekst zonder hun toestemming.
- Woordkeus bij een weggeefactie: "weggeefactie/gekozen", nooit "winactie/winnen/kans".
- Claude logt nergens in en plaatst nooit buiten de automaat.

## Sleutel vernieuwen (elke 60 dagen)

De automaat opent zelf een melding "Sleutel vernieuwen" op GitHub, twaalf dagen voordat de sleutel verloopt.
Dan op je eigen computer: `node gereedschap/vernieuw-token.cjs HUIDIGE_SLEUTEL` en de nieuwe sleutel bij
`IG_TOKEN` zetten. Of in de Meta-app een nieuwe genereren (stap 2).
