// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Standaardwaarden en constanten: invoervelden met standaardwaarden, groepering, sleutels voor localStorage, kleuren, tabnamen en vaste teksten.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const STARTJAAR = Math.max(2027, new Date().getFullYear()); // standaard startjaar: het huidige jaar, minimaal 2027 (instelbaar per tabblad)

// De invoervelden: [id, naam, standaardwaarde, soort (checkbox, jaar of tekst; anders een getal), voorbeeldtekst].
const VELDEN = [
  ["V0", "Startvermogen aandelen (€)", 0],
  ["S0", "Spaargeld bij de start (€, naast het beleggingsvermogen)", 0],
  ["rs", "Rente op spaargeld (% per jaar, jaarlijks belast)", 2],
  ["D0", "Schulden bij de start (€)", 0],
  ["rd", "Rente op schulden (% per jaar)", 5],
  ["afMaand", "Schuld aflossen per maand (€)", 0],
  ["afStart", "Aflossen per maand start in (jaartal)", STARTJAAR],
  ["afEind", "Aflossen per maand tot en met (jaartal)", 0, "jaar"],
  ["afMaandSpaar", "Aflossen per maand: uit spaargeld (€ per maand of %)", "", "tekst", "200 of 100%"],
  ["afKlaar", "Schuld volledig afgelost eind (jaartal)", 0, "jaar"],
  ["afVan", "Aflossen tot gekozen jaar begint in (jaartal)", 0, "jaar"],
  ["afKlaarSpaar", "Aflossen tot gekozen jaar: uit spaargeld (€ per maand of %)", "", "tekst", "200 of 100%"],
  ["afJaar", "Schuld in één keer aflossen in (jaartal)", 0, "jaar"],
  ["afIneensSpaar", "In één keer aflossen: uit spaargeld (€ of %)", "", "tekst", "5000 of 100%"],
  ["W0", "Bedrag per jaar (€ of % van het vermogen, ex box 1, inc. pensioen, inclusief dividend)", "", "tekst"],
  ["I0", "Inleg per jaar (€, prijspeil startjaar)", 0],
  ["is", "Inleg start in (jaartal)", 2030],
  ["ie", "Inleg per jaar tot en met (jaartal)", 0, "jaar"],
  ["Km", "Inleg per maand (€, prijspeil startjaar, onbelast)", 0],
  ["ks", "Inleg per maand start in (jaartal)", 2030],
  ["ke", "Inleg per maand tot en met (jaartal)", 0, "jaar"],
  ["iinf", "Inleg per jaar en per maand laten meestijgen met inflatie", 0, "checkbox"],
  ["eiinf", "Eenmalige inleg laten meestijgen met inflatie", 0, "checkbox"],
  ["eoinf", "Eenmalige onttrekking laten meestijgen met inflatie", 0, "checkbox"],
  ["ws", "Onttrekking per jaar start in (jaartal)", 2030],
  ["wbegin", "Onttrekking per jaar op 1 januari (uit = op 31 december)", 1, "checkbox"],
  ["Wm", "Onttrekking per maand (€, ex box 1, inc. pensioen, prijspeil startjaar)", 0],
  ["wms", "Onttrekking per maand start in (jaartal)", 2030],
  ["ahkaan", "Algemene heffingskorting meerekenen", 0, "checkbox"],
  ["b1", "Bruto box 1 inkomen per jaar (€)", 0],
  ["b1inf", "Box 1 inkomen laten meestijgen met inflatie", 1, "checkbox"],
  ["pens", "Pensioen voor AOW-leeftijd per jaar (€ bruto, prijspeil startjaar)", 0],
  ["pstart", "Startjaar pensioen voor AOW", 2040],
  ["pensA", "Pensioen vanaf AOW-leeftijd per jaar (€ bruto, prijspeil startjaar)", 0],
  ["b1stop", "Box 1 inkomen stopt in (jaartal; dat jaar en later geen inkomen, 0 = loopt door)", 0],
  ["b1index", "Schijfgrenzen en heffingskorting meestijgen met inflatie", 1, "checkbox"],
  ["inf", "Inflatie (%)", 2],
  ["reeel", "Reële waarden tonen (gecorrigeerd voor inflatie)", 0, "checkbox"],
  ["startjaar", "Startjaar simulatie (jaartal)", STARTJAAR],
  ["leeftijd", "Leeftijd bij de start", 20],
  ["aow", "AOW-leeftijd", 69],
  ["n", "Aantal jaren", 30],
  ["dy", "Dividend (% van de waarde, onderdeel van het totaalrendement)", 2],
  ["herbeleg", "Dividend herbeleggen (uit = uitkeren)", 1, "checkbox"],
  ["spaarEerst", "Onttrekking na dividend eerst uit spaargeld halen", 0, "checkbox"],
  ["spaarMin", "Minimaal spaargeld dat je overhoudt (€, vast bedrag; hieruit wordt niet onttrokken)", 0],
  ["fonds", "Fondskosten (% per jaar, uit het rendement betaald)", 0],
  ["kosten", "Brokerkosten (% van het vermogen per jaar)", 0],
  ["tk", "Transactiekosten (% van elke aan- en verkoop)", 0],
  ["aftrek", "Brokerkosten aftrekbaar in het 2029-stelsel", 1, "checkbox"],
  ["harvest", "Tax gain harvesting in het 2029-stelsel", 0, "checkbox"],
  ["partner", "Fiscaal partner", 0, "checkbox"],
  ["uit", "Belasting uit de portefeuille betalen", 1, "checkbox"],
  ["st2029", "2029-stelsel", 1, "checkbox"],
  ["sthuidig", "Huidig stelsel", 1, "checkbox"],
  ["stvab", "VAB", 0, "checkbox"],
  ["stgeen", "Zonder belasting", 0, "checkbox"],
  ["eigen2029", "Eigen tarief en vrijstelling 2029-stelsel", 0, "checkbox"],
  ["gemrend", "Reken met vast gemiddeld rendement dataset", 0, "checkbox"],
  ["gemmu", "Reken met vast gemiddeld rendement", 0, "checkbox"],
  ["e1", "Eigen tarief 2029 laag (%)", 35.5],
  ["e2", "Eigen tarief 2029 hoog (%)", 38.5],
  ["evrij", "Eigen heffingsvrij resultaat p.p. (€)", 1800],
  ["t1", "Tarief 2029 laag (%)", 35.5],
  ["t2", "Tarief 2029 hoog (%)", 38.5],
  ["grens", "Schijfgrens p.p. (€)", 60000],
  ["vrij", "Vrij resultaat p.p. (€)", 1800],
  ["th", "Tarief huidig (%)", 36],
  ["f", "Forfait overige bezittingen huidig (%)", 6.38],
  ["hvv", "Heffingsvrij vermogen p.p. (€)", 60280],
  ["fs", "Forfait bank en spaargeld huidig (%)", 1.27],
  ["fd", "Forfait schulden huidig (%)", 2.85],
  ["sdr", "Drempel schulden p.p. (€)", 3800],
  ["vab", "Tarief over de toename van het vermogen (%)", 36],
  ["vabvrij", "Vrijgesteld rendement p.p. (€ per jaar)", 1800],
  ["b1t1", "Box 1 tarief schijf 1 (%, onder AOW-leeftijd, 2027)", 35.84],
  ["b1g1", "Box 1 einde schijf 1 (€)", 39337],
  ["b1t2", "Box 1 tarief schijf 2 (%)", 38.02],
  ["b1g2", "Box 1 einde schijf 2 (€)", 80819],
  ["b1t3", "Box 1 tarief schijf 3 (%)", 49.5],
  ["ahkmax", "Algemene heffingskorting maximaal (€, 2027)", 3164],
  ["ahkpunt", "Afbouw heffingskorting vanaf verzamelinkomen (€)", 30910],
  ["ahkperc", "Afbouwpercentage heffingskorting (%)", 6.34],
  ["b1ta1", "Box 1 tarief schijf 1 vanaf AOW-leeftijd (%)", 17.94],
  ["ahkamax", "Algemene heffingskorting vanaf AOW-leeftijd maximaal (€)", 1584],
  ["ahkaperc", "Afbouwpercentage heffingskorting vanaf AOW-leeftijd (%)", 3.174],
  ["okmax", "Ouderenkorting maximaal (€)", 2100],
  ["okpunt", "Afbouw ouderenkorting vanaf verzamelinkomen (€)", 46718],
  ["okperc", "Afbouwpercentage ouderenkorting (%)", 15],
  ["aokmax", "Alleenstaandeouderenkorting (€)", 549],
];

const REGELINGSJAAR = 2029; // vanaf dit jaar gelden het 2029-stelsel en de VAB; daarvoor alleen het huidige stelsel

// Deze velden staan op het tabblad Belastingtarieven en gelden voor alle scenario's.
const TARIEVEN = [
  "t1", "t2", "grens", "vrij", // 2029-stelsel
  "th", "f", "hvv", "fs", "fd", "sdr", // huidig stelsel
  "vab", "vabvrij", // VAB
  "b1t1", "b1g1", "b1t2", "b1g2", "b1t3", "ahkmax", "ahkpunt", "ahkperc", // box 1 en heffingskorting
  "b1ta1", "ahkamax", "ahkaperc", "okmax", "okpunt", "okperc", "aokmax", // vanaf de AOW-leeftijd
];

const SIMVELDEN = VELDEN.filter(([id]) => !TARIEVEN.includes(id));

// Indeling van de invoervelden in groepen (de tabbladen van het invoerblok). Een naam met # is een kopje, een naam met @ is een lijst met
// knop Toevoegen (zie start.js). Velden die hier niet in staan komen in de laatste groep.
const GROEPEN = [
  ["Vermogen, inkomen en inleg", [
    "#Vermogen", "V0", "S0", "D0",
    "#Dividend en rente", "dy", "rs", "rd",
    "#Inleg per maand (onbelast)", "Km", "ks", "ke", "iinf",
    "#Inleg per jaar (onbelast)", "I0", "is", "ie",
  ]],
  ["Eenmalige inleg en onttrekking", [
    "#Eenmalige inleg", "@inleg", "eiinf",
    "#Eenmalige onttrekking", "@eenmalig", "eoinf",
  ]],
  ["Box 1 inkomen", [
    "#Inkomen", "b1", "b1stop",
    "#Pensioen", "pens", "pstart", "pensA",
    "#Indexering en heffingskorting", "b1inf", "b1index", "ahkaan",
  ]],
  ["Schuld aflossen", [
    "#Per maand", "afMaand", "afStart", "afEind", "afMaandSpaar",
    "#Afgelost in een gekozen jaar", "afKlaar", "afVan", "afKlaarSpaar",
    "#In één keer", "afJaar", "afIneensSpaar",
    "#Extra aflossingen", "@aflossing",
  ]],
  ["Onttrekking", [
    "#Onttrekking per maand", "wms", "Wm", "@wmStappen",
    "#Onttrekking per jaar", "ws", "W0", "@wjStappen", "wbegin",
    "#Dividend en spaargeld", "herbeleg", "spaarEerst", "spaarMin",
  ]],
  ["Kosten en belasting", [
    "#Kosten", "fonds", "kosten", "tk", "aftrek",
    "#Belasting", "partner", "uit", "harvest", "eigen2029", "e1", "e2", "evrij",
    "#Stelsels tonen in dit scenario", "st2029", "sthuidig", "stvab", "stgeen",
  ]],
  ["Looptijd en inflatie", [
    "#Looptijd en inflatie", "startjaar", "n", "inf", "reeel",
    "#Leeftijd", "leeftijd", "aow",
    "#Rekenen met vast rendement", "gemrend", "gemmu",
  ]],
];
{
  const ingedeeld = GROEPEN.flatMap(([, ids]) => ids);
  GROEPEN[GROEPEN.length - 1][1].push(...SIMVELDEN.map(([id]) => id).filter(id => !ingedeeld.includes(id)));
}

const TARIEFVELDEN = VELDEN.filter(([id]) => TARIEVEN.includes(id));

// Indeling van de belastingtarieven in groepen. Velden die hier niet in staan komen onder "Overig".
const TARIEFGROEPEN = [
  ["Box 3 vanaf 2029 (werkelijk rendement)", ["t1", "t2", "grens", "vrij"]],
  ["Box 3 huidig stelsel (forfaitair)", ["th", "f", "fs", "fd", "sdr", "hvv"],
    "Dit zijn de tarieven van 2027 die je gebruikt als je een voorlopige aanslag indient: bank en spaargeld 1,27%, overige bezittingen 6,38%, schulden 2,85% en een heffingsvrij vermogen van € 60.280 per persoon."],
  ["Vermogensaanwasbelasting (VAB)", ["vab", "vabvrij"]],
  ["Box 1 en algemene heffingskorting (2027)", ["b1t1", "b1g1", "b1t2", "b1g2", "b1t3", "ahkmax", "ahkpunt", "ahkperc"]],
  ["Box 1 en heffingskortingen vanaf de AOW-leeftijd (2027)", ["b1ta1", "ahkamax", "ahkaperc", "okmax", "okpunt", "okperc", "aokmax"],
    "Vanaf de AOW-leeftijd geldt een lager tarief in de eerste schijf (geen AOW-premie meer). De schijfgrenzen en de tarieven van schijf 2 en 3 blijven gelijk aan die hierboven. De algemene heffingskorting is lager en wordt afgebouwd vanaf hetzelfde verzamelinkomen. Daarbij komen de ouderenkorting en, als je geen fiscaal partner hebt, de alleenstaandeouderenkorting. Het afbouwpercentage van de algemene heffingskorting vanaf de AOW-leeftijd is afgeleid uit het maximum en de grens waar de korting nul wordt (€ 80.819)."],
];
{
  const ingedeeld = TARIEFGROEPEN.flatMap(([, ids]) => ids);
  const overig = TARIEFVELDEN.map(([id]) => id).filter(id => !ingedeeld.includes(id));
  if (overig.length) TARIEFGROEPEN.push(["Overig", overig]);
}

// Uitleg bij invoervelden: een kortere naam in het formulier en (als er een tip is) de uitleg achter het vraagtekenicoon.
// De volledige naam in VELDEN blijft gelden voor de tabel op het tabblad Vergelijken.
const VELDUITLEG = {
  S0: { label: "Spaargeld bij de start (€)" },
  rs: { label: "Rente op spaargeld (% per jaar)", tip: "De rente op spaargeld wordt elk jaar belast." },
  D0: { label: "Schulden bij de start (€)", tip: "De schuld blijft gelijk, tenzij je aflossingen invult op het tabblad Schuld aflossen (weergave Uitgebreid). De rente betaal je elk jaar uit de portefeuille. Het eindvermogen is zonder aftrek van de schuld." },
  afMaand: { tip: "Een vast bedrag dat je aan het einde van elke maand aflost, tot de schuld weg is. Het komt uit de portefeuille of uit spaargeld, bovenop je onttrekking. Het bedrag stijgt niet mee met de inflatie." },
  afKlaar: { tip: "De tool lost elke maand een gelijk deel af, zodat de schuld eind dit jaar weg is. Het geld komt uit de portefeuille of uit spaargeld. Los je tussendoor extra af, dan wordt het maandbedrag vanaf het volgende jaar lager. Vul je ook een vast maandbedrag in, dan geldt het hoogste van de twee." },
  afVan: { tip: "Het jaar waarin dit aflossen begint. Leeg: vanaf het startjaar van de simulatie." },
  afJaar: { tip: "Aan het einde van dit jaar los je alles af wat nog openstaat." },
  afMaandSpaar: { tip: "Hoeveel van het maandbedrag uit spaargeld komt. Leeg: alles uit de portefeuille. Een bedrag (bijvoorbeeld 200 per maand) of een percentage; met 100% komt alles uit spaargeld. Je minimale spaargeld (in te vullen bij Onttrekking) blijft staan: is dat bereikt, dan komt de rest uit de portefeuille." },
  afKlaarSpaar: { tip: "Hoeveel van het maandbedrag dat de tool berekent uit spaargeld komt. Leeg: alles uit de portefeuille. Een bedrag (bijvoorbeeld 200 per maand) of een percentage; met 100% komt alles uit spaargeld. Je minimale spaargeld (in te vullen bij Onttrekking) blijft staan: is dat bereikt, dan komt de rest uit de portefeuille." },
  afIneensSpaar: { tip: "Hoeveel van deze aflossing uit spaargeld komt. Leeg: alles uit de portefeuille. Een bedrag (bijvoorbeeld 5000) of een percentage; met 100% komt alles uit spaargeld. Je minimale spaargeld (in te vullen bij Onttrekking) blijft staan: is dat bereikt, dan komt de rest uit de portefeuille." },
  rd: { label: "Rente op schulden (% per jaar)", tip: "Aftrekbaar van het rendement in het 2029-stelsel en de VAB. In het huidige stelsel tellen schulden boven de drempel mee in de forfaitaire berekening; de rente telt mee bij het tegenbewijs." },
  dy: { label: "Dividend (% van de waarde)", tip: "Het dividend is een onderdeel van het totaalrendement en komt dus niet bovenop het rendement." },
  I0: { label: "Inleg per jaar (€)", tip: "Bedrag in prijzen van het startjaar. Het komt aan het einde van het jaar in je vermogen. De inleg stopt vanaf het jaar waarin de onttrekking begint." },
  Km: { label: "Inleg per maand (€)", tip: "Onbelast bedrag per maand in prijzen van het startjaar, bijvoorbeeld een uitkering of maandelijkse storting. Per jaar is het twaalf keer dit bedrag. De tool rekent de maandbedragen als twaalf stortingen, aan het einde van elke maand: elk bedrag krijgt dus nog rendement over de rest van dat jaar. De inleg stopt vanaf het jaar waarin de onttrekking begint." },
  iinf: { label: "Inflatie meerekenen (maand en jaar)", tip: "De inleg per jaar en de inleg per maand stijgen elk jaar mee met de inflatie. Voor eenmalige inleg is er een apart vinkje." },
  eiinf: { label: "Inflatie meerekenen", tip: "Aan: de bedragen zijn in prijzen van het startjaar en stijgen mee met de inflatie tot het jaar van de inleg. Uit: je legt precies het ingevulde bedrag in." },
  eoinf: { label: "Inflatie meerekenen", tip: "Aan: de bedragen zijn in prijzen van het startjaar en stijgen mee met de inflatie tot het jaar van de onttrekking. Uit: je onttrekt precies het ingevulde bedrag. Voor percentages van het vermogen maakt dit geen verschil." },
  pens: { label: "Pensioen voor AOW per jaar (€)", tip: "Bruto pensioen zonder de AOW-uitkering, in prijzen van het startjaar. Dit loopt tot de AOW-leeftijd; daarna geldt het pensioen vanaf de AOW-leeftijd. Het telt mee in box 1 en stijgt mee met de inflatie als \"Box 1 inkomen indexeren\" aanstaat." },
  pstart: { label: "Startjaar pensioen voor AOW", tip: "Vanaf dat jaar komt het pensioen voor de AOW-leeftijd bij het box 1 inkomen, tot de AOW-leeftijd. Het stopt niet bij het stopjaar van het andere box 1 inkomen." },
  pensA: { label: "Pensioen na AOW per jaar (€)", tip: "Bruto bedrag per jaar in prijzen van het startjaar, inclusief de AOW-uitkering als je die wilt meerekenen. Vanaf het jaar waarin je de AOW-leeftijd bereikt vervangt dit het pensioen hierboven. Met 0 stopt het pensioen. Het nettopensioen (na box 1 belasting en heffingskortingen) telt vanaf de AOW-leeftijd mee in de gewenste onttrekking: de beleggingen leveren alleen het verschil. Box 3 inkomen telt mee in de afbouw van de kortingen (als \"AHK meerekenen\" aanstaat), dus het nettopensioen kan per stelsel verschillen. Een overschot wordt niet belegd. Ander box 1 inkomen telt niet mee, alleen voor de belasting en heffingskortingen." },
  b1inf: { label: "Box 1 inkomen indexeren", tip: "Het box 1 inkomen stijgt elk jaar mee met de inflatie." },
  b1index: { label: "Schijfgrenzen indexeren", tip: "De schijfgrenzen en de heffingskorting stijgen elk jaar mee met de inflatie." },
  ahkaan: { label: "AHK meerekenen", tip: "AHK is de algemene heffingskorting, afgebouwd volgens de regels van 2027 (zie het tabblad Aannames). Vanaf de AOW-leeftijd gaat het om de lagere AHK plus de ouderenkorting en, zonder fiscaal partner, de alleenstaandeouderenkorting." },
  leeftijd: { label: "Leeftijd bij de start", tip: "Je leeftijd op 1 januari van het startjaar. Samen met de AOW-leeftijd bepaalt dit vanaf welk jaar de box 1-tarieven en heffingskortingen voor AOW'ers gelden." },
  aow: { label: "AOW-leeftijd", tip: "Vanaf het jaar waarin je deze leeftijd bereikt, gelden voor de hele jaarberekening het AOW-tarief en de kortingen voor AOW'ers. Bij een fiscaal partner rekent de tool met dezelfde leeftijd voor beiden." },
  startjaar: { label: "Startjaar", tip: "Het eerste jaar van de simulatie (minimaal 2027; standaard het huidige jaar). Begin je vóór 2029 (bijvoorbeeld in 2027), dan geldt in de jaren tot 2029 voor alle stelsels alleen het huidige stelsel. Het 2029-stelsel en de VAB gaan in 2029 in; het 2029-stelsel rekent dan met de waarde van dat moment als aankoopprijs. Bedragen met 'prijspeil startjaar' zijn in prijzen van het startjaar." },
  Wm: { label: "Bedrag per maand (€, ex box 1, inc. pensioen)", tip: "Een vast bedrag dat je elke maand onttrekt, in prijzen van het startjaar. Per jaar is het twaalf keer dit bedrag. De tool rekent de maandbedragen als twaalf opnames, aan het einde van elke maand: het vermogen rendeert dus nog over de maanden dat het bedrag nog niet is opgenomen. Het komt bovenop de onttrekking per jaar en wordt elk jaar met de inflatie verhoogd.\n\nHet nettopensioen vanaf de AOW-leeftijd (na box 1 belasting en heffingskortingen) telt mee voor dit gewenste bedrag: de beleggingen leveren alleen het verschil. Ander box 1 inkomen telt niet mee." },
  ie: { label: "Inleg per jaar tot en met (jaartal)", tip: "Het laatste jaar waarin je de inleg per jaar nog doet. Laat leeg om door te gaan tot het einde van de simulatie. De inleg stopt sowieso vanaf het jaar waarin de onttrekking begint." },
  ke: { label: "Inleg per maand tot en met (jaartal)", tip: "Het laatste jaar waarin je de inleg per maand nog doet. Laat leeg om door te gaan tot het einde van de simulatie. De inleg stopt sowieso vanaf het jaar waarin de onttrekking begint." },
  wbegin: { label: "Opnemen op 1 januari", tip: "Aan: de onttrekking per jaar gaat er op 1 januari af, zodat je het geld dat hele jaar kunt gebruiken. Het rendeert dat jaar niet meer mee. Een percentage gaat over je vermogen op 1 januari.\n\nUit: de onttrekking gaat er op 31 december af en rendeert dat jaar nog mee.\n\nEenmalige onttrekkingen vallen altijd aan het einde van het jaar." },
  wms: { label: "Onttrekking per maand start in (jaartal)", tip: "Vanaf dit jaar wordt het bedrag per maand onttrokken." },
  W0: { label: "Bedrag per jaar (€ of %, ex box 1, inc. pensioen)", tip: "Een bedrag (bijvoorbeeld 30000) of een percentage van je totale vermogen (bijvoorbeeld 4%). Een bedrag is het totaal per jaar, inclusief dividend, in prijzen van het startjaar en wordt elk jaar met de inflatie verhoogd. Een percentage is een deel van je vermogen (beleggingen plus spaargeld) op het moment van onttrekken (zie Opnemen op 1 januari). De onttrekking telt als uitgaven: alleen de winst op wat je verkoopt, het dividend en de rente zijn belast.\n\nHet nettopensioen vanaf de AOW-leeftijd (na box 1 belasting en heffingskortingen) telt mee voor dit gewenste bedrag: de beleggingen leveren alleen het verschil. Ander box 1 inkomen telt niet mee." },
  herbeleg: { label: "Dividend herbeleggen", tip: "Uit betekent dat het dividend wordt uitgekeerd." },
  spaarEerst: { label: "Spaargeld eerst gebruiken", tip: "Wat je na het dividend nog moet onttrekken, haal je eerst uit spaargeld." },
  spaarMin: { label: "Minimaal spaargeld (€)", tip: "Een vast bedrag dat je op de spaarrekening overhoudt. Hieruit wordt niet onttrokken." },
  fonds: { label: "Fondskosten (% per jaar)", tip: "De fondskosten worden uit het rendement betaald." },
  kosten: { label: "Brokerkosten (% per jaar)", tip: "Percentage van het vermogen. De brokerkosten worden uit de portefeuille betaald." },
  tk: { label: "Transactiekosten (%)", tip: "Percentage over elke verkoop en aankoop van beleggingen: verkoop voor onttrekkingen, belasting en kosten, aankoop van inleg en herbelegd dividend, en verkopen en direct terugkopen (herbeleggen, tax gain harvesting; die tellen dubbel). De kosten worden uit de portefeuille betaald. Aftrekbaar in het 2029-stelsel als brokerkosten aftrekbaar zijn; in de andere stelsels niet." },
  aftrek: { label: "Brokerkosten aftrekbaar", tip: "Alleen in het 2029-stelsel: de brokerkosten (en transactiekosten) mogen van het rendement worden afgetrokken." },
  reeel: { label: "Reële waarden", tip: "Toon alle bedragen in tabellen en grafieken gecorrigeerd voor inflatie, in prijzen van het startjaar. Elk jaar wordt gedeeld door de opgebouwde inflatie, eindbedragen door de inflatie tot het laatste jaar. De simulatie zelf verandert niet; de berekening van het gekozen jaar blijft in nominale bedragen." },
  st2029: { label: "2029-stelsel", tip: "Welke stelsels dit scenario toont in de grafieken en tabellen. Minimaal één stelsel blijft geselecteerd. Standaard staan het 2029-stelsel en het huidige stelsel aan." },
  sthuidig: { label: "Huidig stelsel", tip: "Toon het huidige stelsel (forfaitair, met tegenbewijs) in dit scenario. Zonder het huidige stelsel verdwijnen ook de percentages ten opzichte van het huidige stelsel." },
  eigen2029: { label: "Eigen tarief en vrijstelling", tip: "Gebruik voor het 2029-stelsel in dit scenario een eigen tarief en heffingsvrij resultaat, in plaats van de waarden op het tabblad Belastingtarieven. Alleen dit scenario; de andere stelsels en scenario's blijven ongewijzigd." },
  gemmu: { label: "Reken met vast gemiddeld rendement", tip: "Elk jaar krijgt in dit scenario hetzelfde rendement: het gemiddelde (samengestelde jaarrendement) van de gekozen normale of Student-t-verdeling, zoals ingesteld bij Rendementen en simulaties. De spreiding over de simulaties blijft op de verdeling gebaseerd. Dit geldt alleen voor dit scenario." },
  gemrend: { label: "Reken met vast gemiddeld rendement dataset", tip: "Elk jaar krijgt in dit scenario hetzelfde rendement: het samengestelde jaargemiddelde van de geladen historische data (met dividend zoals ingesteld). Dit geldt alleen voor dit scenario en alleen als er data is geladen; de spreiding over de simulaties blijft op de historische data gebaseerd." },
  e1: { label: "Tarief laag (%)", tip: "Tarief over het deel van het resultaat tot de schijfgrens (zie Belastingtarieven). Alleen gebruikt als 'Eigen tarief en vrijstelling' aan staat." },
  e2: { label: "Tarief hoog (%)", tip: "Tarief over het deel van het resultaat boven de schijfgrens. Alleen gebruikt als 'Eigen tarief en vrijstelling' aan staat." },
  evrij: { label: "Heffingsvrij resultaat p.p. (€)", tip: "In het 2029-stelsel is de vrijstelling een bedrag aan resultaat (rendement) per persoon, geen vermogen. Alleen gebruikt als 'Eigen tarief en vrijstelling' aan staat." },
  stgeen: { label: "Zonder belasting", tip: "Toon ook het verloop zonder box 3-belasting, als referentie. Standaard uit." },
  stvab: { label: "VAB", tip: "Toon de vermogensaanwasbelasting in dit scenario." },
  partner: { label: "Fiscaal partner", tip: "Je rekent dan met twee personen, dus met de vrijstellingen voor twee personen." },
  uit: { label: "Belasting uit portefeuille", tip: "Aan: de belasting wordt betaald uit de portefeuille, door daarvoor beleggingen te verkopen." },
  harvest: { label: "Tax gain harvesting", tip: "Alleen in het 2029-stelsel: in jaren waarin je onttrekking onder de vrijstelling blijft, verkoop je tot aan de vrijstelling en herbeleg je dat direct." },
  b1stop: { label: "Box 1 inkomen stopt in (jaartal)", tip: "Vanaf dat jaar is er geen box 1 inkomen meer. Met 0 loopt het inkomen door." },
};
// Korte namen voor velden die onder een eigen kopje staan (Inleg per maand, Onttrekking per jaar enzovoort); het kopje zegt al waar het over gaat.
const KORTE_NAMEN = {
  afMaand: "Bedrag (€)", afStart: "Start in (jaartal)", afEind: "Tot en met (jaartal)",
  afKlaar: "Afgelost eind (jaartal)", afVan: "Start in (jaartal)", afJaar: "Aflossen in (jaartal)",
  afIneensSpaar: "Uit spaargeld (€ of %)", afMaandSpaar: "Uit spaargeld (€ of %)", afKlaarSpaar: "Uit spaargeld (€ of %)",
  Km: "Bedrag (€)", ks: "Start in (jaartal)", ke: "Tot en met (jaartal)", iinf: "Inflatie meerekenen (maand en jaar)",
  I0: "Bedrag (€)", is: "Start in (jaartal)", ie: "Tot en met (jaartal)",
  Wm: "Bedrag (€, ex box 1, inc. pensioen)", wms: "Start in (jaartal)",
  W0: "Bedrag (€ of %, ex box 1, inc. pensioen)", ws: "Start in (jaartal)",
};
Object.entries(KORTE_NAMEN).forEach(([id, label]) => { VELDUITLEG[id] = { ...VELDUITLEG[id], label }; });

// Uitleg bij de velden van eenmalige inleg, eenmalige onttrekking en extra aflossingen (achter het vraagtekenicoon).
const EENMALIG_TIPS = {
  aflossing: "Een extra bedrag dat je aan het einde van het gekozen jaar aflost. Is de schuld lager, dan los je alleen af wat nog openstaat.",
  aflosSpaar: "Hoeveel van deze aflossing uit spaargeld komt. Leeg: alles uit de portefeuille. Een bedrag (bijvoorbeeld 5000) of een percentage; met 100% komt alles uit spaargeld. Je minimale spaargeld (in te vullen bij Onttrekking) blijft staan: is dat bereikt, dan komt de rest uit de portefeuille.",
  inleg: "Een bedrag dat je in het gekozen jaar eenmalig inlegt. Het komt bovenop de jaarlijkse inleg en wordt belegd, of verlaagt wat je dat jaar moet verkopen voor je onttrekking.",
  bedrag: "Vul een bedrag in (bijvoorbeeld 50000) of een percentage van het totale vermogen op het moment van onttrekken (bijvoorbeeld 25%). Bij een percentage komt de belasting er bovenop; is er niet genoeg, dan wordt een kleiner percentage onttrokken.",
  herbeleg: "Het deel van het onttrokken bedrag (na belasting) dat je direct opnieuw belegt. Daarvoor wordt wel verkocht (de winst is belast), maar de aankoopprijs van het teruggekochte deel is de huidige koers.",
};

// Onttrekking per maand en per jaar: een tabel met per kolom een startjaar en een bedrag. De eerste kolom bestaat uit gewone velden (jaar en bedrag),
// de volgende kolommen staan als lijst { jaar, bedrag } bij het scenario onder de naam van de tabel.
const STAPTABELLEN = {
  wmStappen: { jaar: "wms", bedrag: "Wm", naam: "Bedrag (€)", plek: "0" },
  wjStappen: { jaar: "ws", bedrag: "W0", naam: "Bedrag (€ of %)", plek: "€ of %" },
};
const MAX_STAPKOLOMMEN = 6; // zoveel passen er naast elkaar op een scherm van 1440 breed
const STAPUITLEG = "Exclusief box 1, inclusief pensioen. Een bedrag geldt tot de volgende kolom.";
const STAPTIP = "\n\nHet bedrag geldt vanaf het startjaar tot het jaar in de volgende kolom. Is het bedrag in de laatste kolom 0, dan stopt de onttrekking in dat jaar. Laat het jaar in de laatste kolom leeg om door te gaan tot het einde van de simulatie. Vul je er een bedrag in, dan komt er een kolom bij.";

// Breedte van de subgroepen per groep (CSS grid-template-columns); andere groepen verdelen de ruimte zelf.
const DRIE_KOLOMMEN = "1fr 1fr 1fr";
const KOLOMBREEDTES = { "Box 1 inkomen": DRIE_KOLOMMEN, "Onttrekking": "1.3fr 1.3fr 0.8fr", "Kosten en belasting": DRIE_KOLOMMEN, "Looptijd en inflatie": DRIE_KOLOMMEN };


const VERLIESDREMPEL = 500;

const MINIMUM_MAANDEN = 24;

const GEEN_DATA = "Er is nog geen (of te weinig) historische data geladen. Laad eerst maandrendementen via het tabblad Historische data.";

// Kolommen van de tabel per jaar. Met "standaard" bepaal je welke kolommen vanaf het begin zichtbaar zijn;
// de rest kan de gebruiker aanvinken onder "Kolommen kiezen".
const JAARKOLOMMEN = [
  { id: "jaar", kop: "Jaar", waarde: r => r.jaar, standaard: true, vast: true },
  { id: "rendement", kop: "Totaalrendement", waarde: r => procent(r.rendement), standaard: true },
  { id: "rendementNetto", kop: "Rendement na fondskosten", waarde: r => procent(r.rendementNetto) },
  { id: "dividend", kop: "Dividend", waarde: r => euro(r.nieuw.dividend), standaard: true },
  { id: "dividendHerbelegd", kop: "Dividend herbelegd", waarde: r => euro(r.nieuw.dividendHerbelegd) },
  { id: "onttrekking", kop: "Gewenste onttrekking", waarde: r => euro(r.gewenst + r.nieuw.pctGewenst), standaard: true },
  { id: "pensioenGebruikt", kop: "Waarvan nettopensioen 2029", waarde: r => euro(r.nieuw.pensioenGebruikt), standaard: true },
  { id: "pensioenHuidig", kop: "Waarvan nettopensioen huidig", waarde: r => euro(r.huidig.pensioenGebruikt) },
  { id: "pensioenVab", kop: "Waarvan nettopensioen VAB", waarde: r => euro(r.vab.pensioenGebruikt) },
  { id: "pctUitgevoerd", kop: "Waarvan als % van vermogen uitgevoerd 2029", waarde: r => euro(r.nieuw.pctUitgevoerd) },
  { id: "opnieuwBelegd", kop: "Direct herbelegd 2029", waarde: r => euro(r.nieuw.opnieuwBelegd) },
  { id: "inleg", kop: "Inleg", waarde: r => euro(r.inleg) },
  { id: "inkomsten", kop: "Inleg per maand", waarde: r => euro(r.inkomsten) },
  { id: "box1", kop: "Box 1 inkomen", waarde: r => euro(r.box1) },
  { id: "extraOnttrokken", kop: "Extra onttrokken 2029", waarde: r => euro(r.nieuw.extraOnttrokken) },
  { id: "verkoop", kop: "Verkoop (− = aankoop)", waarde: r => euro(r.nieuw.begin.verkocht + r.nieuw.verkoop), standaard: true },
  { id: "winst", kop: "Belaste winst", waarde: r => euro(r.nieuw.winst), standaard: true },
  { id: "geoogst", kop: "Geoogste winst", waarde: r => euro(r.nieuw.geoogst) },
  { id: "kosten", kop: "Brokerkosten", waarde: r => euro(r.nieuw.kosten) },
  { id: "transactie", kop: "Transactiekosten", waarde: r => euro(r.nieuw.transactie) },
  { id: "korting", kop: "Heffingskorting verrekend 2029", waarde: r => euro(r.nieuw.kortingToegepast) },
  { id: "belasting2029", kop: "Belasting 2029", waarde: r => nadruk(euro(r.nieuw.belasting)), standaard: true },
  { id: "schuldRente", kop: "Rente schulden", waarde: r => euro(r.schuldRente) },
  { id: "aflossing", kop: "Aflossing schuld", waarde: r => euro(r.aflossing) },
  { id: "schuldEind", kop: "Schuld einde jaar", waarde: r => euro(r.schuldEind) },
  { id: "rente", kop: "Rente spaargeld", waarde: r => euro(r.nieuw.rente) },
  { id: "spaarEind", kop: "Spaargeld 2029", waarde: r => euro(r.nieuw.spaarEind) },
  { id: "vermogen2029", kop: "Vermogen 2029 (incl. spaargeld)", waarde: r => euro(r.nieuw.eindTotaal), standaard: true },
  { id: "belastingHuidig", kop: "Belasting huidig", waarde: r => euro(r.huidig.belasting), standaard: true },
  { id: "vermogenHuidig", kop: "Vermogen huidig (incl. spaargeld)", waarde: r => euro(r.huidig.eindTotaal), standaard: true },
  { id: "vabToename", kop: "Belastbare toename VAB", waarde: r => euro(r.vab.belastbaar) },
  { id: "belastingVab", kop: "Belasting VAB", waarde: r => euro(r.vab.belasting), standaard: true },
  { id: "vermogenVab", kop: "Vermogen VAB (incl. spaargeld)", waarde: r => euro(r.vab.eindTotaal), standaard: true },
  { id: "vermogenGeen", kop: "Vermogen zonder belasting (incl. spaargeld)", waarde: r => euro(r.geen.eindTotaal), standaard: true },
];

const KOLOMOPSLAG = "box3-kolommen";

// Een tabblad bewaart de ingevoerde waarden. Zaad en reeksnummer zijn voor alle tabbladen gelijk, dus ook de rendementen.
const OPSLAG = "box3-tabbladen";

// Bovenste rij: Scenario's, Vergelijken, Belastingtarieven, Historische data, Rendementen en simulaties.
const HOOFDTABS = ["Scenario's", "Vergelijken", "Belastingtarieven", "Historische data", "Rendementen en simulaties", "Aannames", "Opslaan en laden"];

// De stelsels: [id, naam], in de volgorde waarin ze op het scherm staan.
const STELSELS = [["2029", "2029-stelsel"], ["huidig", "Huidig stelsel"], ["vab", "VAB"], ["geen", "Zonder belasting"]];
// De uitkomsten van een stelsel uit een simulatie, een jaar of een spreiding; daar heet het 2029-stelsel nieuw.
const vanStelsel = (uitkomst, id) => uitkomst[id === "2029" ? "nieuw" : id];

// Weergave van de scenario-tabbladen (geldt voor alle tabbladen): "eenvoudig" of "uitgebreid".
const WEERGAVEOPSLAG = "box3-weergave";
// Vergelijken: de indeling van de invoertabel in de simpele weergave.
const SIMPELE_GROEPEN = [
  ["Vermogen en inkomen", ["V0", "S0", "D0", "dy", "rs", "rd"]],
  ["Inleg en onttrekking", ["Km", "ks", "Wm", "wms", "iinf"]],
  ["Kosten en instellingen", ["startjaar", "n", "inf", "reeel", "st2029", "sthuidig", "stvab", "stgeen", "partner", "uit", "gemrend", "gemmu"]],
];
// Uitgebreide weergave bij Vergelijken: dezelfde groepen als in het invoerformulier, maar de drie langste zijn gesplitst,
// zodat elk tabblad onder de grafiek op het scherm past. Per groep: het kopje waar het tweede deel begint en de twee namen.
const VERGELIJKSPLITSING = {
  "Vermogen, inkomen en inleg": ["#Inleg per maand (onbelast)", "Vermogen en inkomen", "Inleg"],
  "Onttrekking": ["#Dividend en spaargeld", "Onttrekking", "Dividend en spaargeld"],
  "Kosten en belasting": ["#Belasting", "Kosten", "Belasting"],
};
const VERGELIJKGROEPEN = GROEPEN.flatMap(([titel, ids]) => {
  if (titel === "Schuld aflossen") return [[titel, ids.filter(id => !id.startsWith("#"))]]; // zonder kopjes, anders past de tabel niet onder de grafiek
  if (!VERGELIJKSPLITSING[titel]) return [[titel, ids]];
  const [kopje, eerste, tweede] = VERGELIJKSPLITSING[titel], plek = ids.indexOf(kopje);
  return [[eerste, ids.slice(0, plek)], [tweede, ids.slice(plek)]];
});
// Korte namen voor de invoertabel bij Vergelijken, zodat er ruimte is voor veel scenario's. De volledige naam staat erachter als je de muis erop houdt.
const VERGELIJKNAMEN = {
  S0: "Spaargeld bij de start (€)", dy: "Dividend (% van de waarde)", rs: "Rente op spaargeld (% per jaar)",
  eiinf: "Inleg stijgt mee met inflatie", eoinf: "Onttrekking stijgt mee met inflatie",
  b1stop: "Box 1 inkomen stopt in (jaartal)", pens: "Pensioen voor AOW (€ bruto per jaar)", pensA: "Pensioen vanaf AOW (€ bruto per jaar)",
  b1inf: "Box 1 inkomen stijgt met inflatie", b1index: "Schijven en korting stijgen met inflatie", ahkaan: "Algemene heffingskorting",
  afMaand: "Aflossen per maand (€)", afStart: "Per maand start in (jaartal)", afEind: "Per maand tot en met (jaartal)", afMaandSpaar: "Per maand uit spaargeld (€ of %)",
  afKlaar: "Volledig afgelost eind (jaartal)", afVan: "Daarvoor aflossen vanaf (jaartal)", afKlaarSpaar: "Daarvoor uit spaargeld (€ of %)",
  afJaar: "In één keer aflossen in (jaartal)", afIneensSpaar: "In één keer uit spaargeld (€ of %)",
  wbegin: "Op 1 januari (nee = 31 december)", herbeleg: "Dividend herbeleggen (nee = uitkeren)",
  spaarEerst: "Eerst uit spaargeld onttrekken", spaarMin: "Minimaal spaargeld (€)",
  fonds: "Fondskosten (% per jaar)", kosten: "Brokerkosten (% per jaar)", tk: "Transactiekosten (%)", aftrek: "Brokerkosten aftrekbaar (2029)",
  harvest: "Tax gain harvesting (2029)", uit: "Belasting uit de portefeuille", eigen2029: "Eigen tarief en vrijstelling (2029)",
  reeel: "Reële waarden tonen", gemrend: "Vast gemiddeld rendement (dataset)", gemmu: "Vast gemiddeld rendement",
};
// In de simpele weergave staan er geen kopjes boven en bestaan inleg en onttrekking per jaar niet.
const SIMPELE_NAMEN = {
  Km: "Inleg per maand (€, onbelast)", ks: "Inleg start in (jaartal)", iinf: "Inleg stijgt mee met inflatie",
  Wm: "Onttrekking per maand (€)", wms: "Onttrekking start in (jaartal)",
};
const EENVOUDIGE_BLOKKEN = ["Vermogen", "Dividend en rente", "Inleg per maand (onbelast)", "Stelsels tonen in dit scenario", "Looptijd en inflatie", "Belasting"];
const STELSELOPSLAG = "box3-stelsels";
const INVOERTABOPSLAG = "box3-invoertab", VERGELIJKTABOPSLAG = "box3-vergelijktab", AANNAMESTABOPSLAG = "box3-aannamestab"; // de gekozen groep in de blokken met invoer

const KLEUREN = ["#1f77b4", "#e8730c", "#2ca02c", "#d62728", "#9467bd", "#8c564b", "#e377c2", "#17a2b8"];

const STELSELKLEUR = { "2029": "#0a6c8f", bruto2029: "#8cc3d6", huidig: "#e8730c", vab: "#7b4fb5", geen: "#5f6b6d" };

const MAANDOPSLAG = "box3-maanden";
const KOERSOPSLAG = "box3-koersdata"; // alleen nog om oude gegevens te lezen: 1 = koersen na dividenduitkering
const BANNEROPSLAG = "box3-databanner-gesloten"; // 1 = de melding dat er geen historische data is, is weggeklikt

// Zoekt het databestand in dezelfde map. Dat lukt alleen als de pagina via een server wordt geopend;
// bij openen van schijf (file://) blokkeren browsers dit meestal.
const CSV_NAMEN = ["chart.csv", "charts.csv"]; // zonder eigen bestandsnamen probeert de tool beide namen
const CSVWEGOPSLAG = "box3-csvweg"; // bestanden uit de map die de gebruiker heeft weggehaald
const MAX_CSV_AANTAL = 9, MAX_CSV_GROOTTE = 200 * 1024; // vanzelf laden: minder dan 10 bestanden, elk kleiner dan 200 KiB
const CSVNAAMOPSLAG = "box3-csvnaam"; // de bestandsnamen die de gebruiker zelf heeft ingevuld, met komma's ertussen

const INLEG_UITLEG = `<button type="button" id="inlegToevoegen">+ Toevoegen</button><div id="inleggen"></div>`;

const AFLOSSING_UITLEG = `<button type="button" id="aflossingToevoegen">+ Toevoegen</button><div id="aflossingen"></div>`;

const EENMALIG_UITLEG = `<button type="button" id="eenmaligToevoegen">+ Toevoegen</button><div id="eenmalige"></div>`;

const TARIEFOPSLAG = "box3-tarieven";

const REEKSOPSLAG = "box3-reeks";

const BRONUITLEG = {
  historisch: "Elk jaar komt uit aaneengesloten blokken maanden uit de geladen data (de bootstrap).",
  "data-gemiddeld": "Elk jaar krijgt hetzelfde rendement: het samengestelde jaargemiddelde van de geladen data. De extra simulaties blijven historische data gebruiken.",
  vast: "Elk jaar krijgt het rendement dat je hierboven invult. Er is geen historische data voor nodig. De extra simulaties gebruiken historische data als die geladen is, anders zijn ze allemaal gelijk.",
  normaal: "Maandelijkse logrendementen zijn normaal verdeeld (jaarrendementen lognormaal); de maanden zijn onafhankelijk van elkaar. De extra simulaties gebruiken dezelfde verdeling.",
  student: "Zoals de normale verdeling, maar met zwaardere staarten: vaker grote dalingen en stijgingen, zoals in echte maandrendementen. Dat is meestal de betere pasvorm. De extra simulaties gebruiken dezelfde verdeling."
};
