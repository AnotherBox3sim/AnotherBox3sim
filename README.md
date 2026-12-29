# AnotherBox3sim - Simuleer de ontwikkeling van je vermogen

**Versie 1.03**

Een rekentool in de browser die laat zien hoe je vermogen zich ontwikkelt onder de Nederlandse box 3-belasting, en die de verschillende stelsels naast elkaar zet:

- **2029-stelsel**: belasting over het werkelijke rendement, met uitgestelde (latente) belasting op nog niet gerealiseerde winst.
- **Huidig stelsel**: forfaitair rendement, met tegenbewijsregeling.
- **VAB** (vermogensaanwasbelasting): elk jaar belasting over de toename van het vermogen.
- **Zonder belasting**: als referentie.

De tool is bedoeld voor een laptop of pc, vanwege de hoeveelheid data die wordt getoond. Weergave op mobiel wordt niet goed ondersteund.

Alles draait lokaal in je browser. Er is geen server, geen account en geen externe bibliotheek. Je gegevens verlaten je computer niet.

> **Let op:** dit is een vereenvoudigd rekenmodel met fictieve rendementen. De berekeningen kunnen fouten bevatten. De uitkomsten zijn geen voorspelling en geen belasting- of beleggingsadvies. Zie ook het tabblad *Aannames* in de tool.

## Hoe is dit gemaakt?

Deze tool is gevibecoded met Claude (van Anthropic): de code is geschreven in een gesprek met de AI, met mij als opdrachtgever en tester. Behandel de uitkomsten dus met gezond wantrouwen en controleer belangrijke berekeningen zelf. Fouten of verbeterpunten zijn welkom als issue.

## Gebruiken

1. Open `index.html` (losse bestanden) of `box3-rekentool.html` (alles in één bestand) in een moderne browser. Een webserver is niet nodig, het werkt ook direct vanaf je schijf.
2. Vul op het tabblad *Scenario's* je vermogen, spaargeld, inleg en onttrekking in.
3. Kies op het tabblad *Rendementen en simulaties* waar de rendementen vandaan komen.
4. Bekijk de grafiek, de boxplots en de tabellen. Op *Vergelijken* zet je meerdere scenario's naast elkaar.

### Twee weergaven

- **Simpel** (standaard): de belangrijkste invoer, de grafiek van de waardeontwikkeling en een boxplot van het eindvermogen.
- **Uitgebreid**: alle invoer, tabellen per jaar met de berekening van elk jaar, en de spreiding over alle simulaties.

## Mogelijkheden

- Rekenen per jaar met inflatie (nominaal of reëel), dividend, rente op spaargeld, schulden (met aflossen), kosten (fonds, broker, transactie) en box 1-inkomen met heffingskortingen.
- Onttrekking per jaar als vast bedrag of als percentage van het vermogen (bijvoorbeeld `30000` of `4%`), een vast bedrag per maand, plus eenmalige onttrekkingen en eenmalige inleg. De periodieke inleg stopt vanaf het jaar waarin de onttrekking begint. De onttrekking per jaar en per maand kan in de loop van de tijd veranderen: in een tabel vul je per startjaar een bedrag in (tot zes kolommen); met 0 stopt de onttrekking. Bij de inleg staat een startjaar en een optioneel eindjaar (tot en met).
- Tax gain harvesting, fiscaal partner en een eigen tarief en vrijstelling voor het 2029-stelsel per scenario.
- Meerdere scenario's, te kopiëren, te hernoemen en te vergelijken. Bij Vergelijken neem je met één klik een waarde over in de andere scenario's.
- Rendementen uit historische maandcijfers (willekeurige blokken uit de historische data), een vast rendement, of een normale of Student-t-verdeling.
- Spreiding over duizenden simulaties, getoond als boxplots (mediaan, 25e-75e en 10e-90e percentiel), plus de kans dat het vermogen opraakt en de totalen van de mediane simulatie.
- Doelbedrag: hoeveel je per maand moet inleggen om een bedrag te halen, en welk gemiddeld rendement je nodig hebt bij een bepaalde inleg. Zonder belasting en per belastingstelsel naast elkaar, met instelbaar dividend en naar keuze inflatiecorrectie.
- Exporteren van grafieken en tabellen als PNG of als tekst voor Reddit.
- Gegevens downloaden en weer uploaden als bestand, zodat je een scenario kunt bewaren of delen.

## Historische data

De tool kan werken met maandrendementen van een wereldwijd gespreid fonds of een index. Zonder data rekent hij met een Student-t-verdeling (standaard ongeveer 8% gemiddeld en 15% spreiding).

- Laad de data op het tabblad *Historische data* (uploaden of plakken). Het bestand heeft een kopregel en daarna per regel `MM-YYYY,waarde`, bijvoorbeeld `12-1969,10000`. Indexstanden en maandrendementen worden herkend. Je kunt meerdere datasets laden en kiezen welke de tool gebruikt.
- Staat `chart.csv` (of `charts.csv`) in dezelfde map, dan probeert de tool die automatisch te laden. Op het tabblad *Historische data* staan alle CSV-bestanden uit de map. Zijn het er minder dan 10, dan laadt de tool ze vanzelf (elk kleiner dan 200 KiB en met koersen per maand). Browsers blokkeren dit als je de tool rechtstreeks vanaf je schijf opent; wijs de map dan aan met *Map kiezen*, of start in de map een kleine webserver met `python3 -m http.server 8000 --bind 127.0.0.1` en open `http://127.0.0.1:8000/box3-rekentool.html`.
- Er worden geen koersdata meegeleverd. Let op de gebruiksvoorwaarden van de bron die je gebruikt.

## Bestanden

```
index.html            de pagina (laadt css/ en js/)
box3-rekentool.html   dezelfde tool als één bestand
css/stijl.css         opmaak
js/                   de code: configuratie, berekening, grafieken, export, opslag
hulpmiddelen/         script dat box3-rekentool.html bouwt
tests/                controle van de berekening en van het scherm
LICENSE               MIT-licentie
```

De scripts zijn gewone scripts (geen modules), zodat de tool ook vanaf `file://` werkt. De volgorde waarin ze in `index.html` staan, is belangrijk: `config.js` eerst, `start.js` laatst.

### Zelf aanpassen

Gebruiken kan zonder installatie. Pas je de code aan, dan heb je Python 3 en Node 22 of nieuwer nodig, zonder extra pakketten:

```
python3 hulpmiddelen/bouw.py     bouwt box3-rekentool.html opnieuw uit de losse bestanden (met --check alleen controleren)
node tests/rekentest.cjs         controleert de berekening
node tests/schermtest.mjs        controleert het scherm in Firefox
```

## Opslag en privacy

Scenario's, instellingen en geladen data worden bewaard in de lokale opslag van je browser (`localStorage`). Op het tabblad *Opslaan en laden* kun je ze downloaden, uploaden en wissen. Wis je de gegevens van de site in je browser, dan zijn ze weg.

## Beperkingen

- Het nettopensioen vanaf de AOW-leeftijd telt mee in de gewenste onttrekking (jaarlijks bedrag en bedrag per maand). Reken je de heffingskorting mee, dan verlaagt box 3 inkomen de kortingen op het pensioen. Het nettopensioen kan daardoor per stelsel verschillen.
- Ik heb deze tool voornamelijk voor mezelf gemaakt, om zelf situaties door te rekenen. Het is geen product met support en niet gemaakt voor elke situatie.
- De tarieven en vrijstellingen zijn instelbaar op het tabblad *Belastingtarieven*. Controleer ze altijd zelf met de actuele wet- en regelgeving.
- Het 2029-stelsel is nog niet definitief. De tool volgt een eigen, vereenvoudigde uitwerking. De aannames staan op het tabblad *Aannames*.
- Het model rekent per jaar. Bedragen per maand (inleg en onttrekking) tellen als twaalf stortingen of opnames aan het einde van elke maand, met een gelijkmatig rendement over het jaar. De onttrekking per jaar gaat er standaard op 1 januari af en rendeert dat jaar niet mee; naar keuze op 31 december. Inleg per jaar en eenmalige bedragen worden aan het einde van het jaar verwerkt.
- Het model gaat ervan uit dat de belasting meteen op 1 januari van het nieuwe jaar uit de portefeuille wordt gehaald en apart wordt gezet. Rente op dat saldo is niet meegenomen.

## Licentie

[MIT](LICENSE). Je mag de code vrij gebruiken, aanpassen, verspreiden en commercieel inzetten, zolang je de copyrightregel en de licentietekst meelevert.
