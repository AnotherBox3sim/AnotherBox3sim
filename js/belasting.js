// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Belastingberekening per jaar: 2029-stelsel, huidig stelsel, VAB, box 1 en heffingskorting; de simulatie over alle jaren.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// 2029-stelsel: vrijstelling en daarna twee schijven.
function heffing2029(p, resultaat) {
  const personen = aantalPersonen(p);
  const belastbaar = Math.max(0, resultaat - p.vrij * personen);
  const grens = p.grens * personen;
  const laag = Math.min(belastbaar, grens) * p.t1 / 100;
  const hoog = Math.max(0, belastbaar - grens) * p.t2 / 100;
  return laag + hoog;
}

// Maandelijkse inleg of onttrekking: twaalf bedragen aan het einde van elke maand. Rekenen we met één jaarbedrag aan het einde van het jaar,
// dan mist het rendement dat elk maandbedrag in de rest van het jaar maakt. Deze factor geeft de waarde aan het einde van het jaar van
// twaalf gelijke maandbedragen, uitgedrukt in het jaarbedrag (bij een gelijkmatig rendement over het jaar); 1 = geen verschil.
function maandFactor(rendement) {
  if (!(1 + rendement > 0) || Math.abs(rendement) < 1e-9) return 1;
  return rendement / (12 * (Math.pow(1 + rendement, 1 / 12) - 1));
}

// Verloop van de schuld in één jaar. schuld = stand op 1 januari; geeft de rente, de aflossing en de stand op 31 december.
// Per maand (aan het einde van elke maand): het vaste maandbedrag, of het bedrag waarmee de schuld eind afKlaar weg is als dat hoger is.
// Per manier van aflossen is in te vullen hoeveel uit spaargeld komt: een bedrag (per keer) of een deel; maanden = [bedrag, gewenst uit spaargeld].
// Aan het einde van het jaar: eerst de extra aflossingen, daarna aflossen in één keer. De bedragen stijgen niet mee met de inflatie.
function schuldJaar(p, schuld, jaar) {
  const uit = { schuld, schuldRente: schuld * p.rd / 100, aflosMaand: 0, aflosExtra: 0, aflosIneens: 0, aflossing: 0, aflosSpaar: 0, schuldEind: schuld, maanden: [] };
  if (!(schuld > 0)) return uit;
  const binnen = (van, tot) => jaar >= van && (!(tot > 0) || jaar <= tot);
  const vast = binnen(p.afStart, p.afEind) ? p.afMaand || 0 : 0;
  const plan = p.afKlaar > 0 && jaar >= p.afVan && jaar <= p.afKlaar ? schuld / (12 * (p.afKlaar - jaar + 1)) : 0;
  const perMaand = Math.max(vast, plan);
  const uitSpaar = (bedrag, bron) => Math.min(bedrag, bron?.bedrag || bedrag * (bron?.pct || 0));
  const bronMaand = plan > vast ? p.afKlaarUit : p.afMaandUit;
  let rest = schuld;
  if (perMaand > 0) {
    uit.schuldRente = 0;
    for (let maand = 1; maand <= 12; maand++) {
      uit.schuldRente += rest * p.rd / 1200; // rente over wat er deze maand nog openstaat
      const bedrag = maand === 12 && plan >= vast && jaar === p.afKlaar ? rest : Math.min(rest, perMaand);
      rest -= bedrag;
      uit.aflosMaand += bedrag;
      const spaar = uitSpaar(bedrag, bronMaand);
      uit.maanden.push([bedrag, spaar]);
      uit.aflosSpaar += spaar;
    }
  }
  (p.aflossingen || []).filter(e => e.jaar === jaar).forEach(e => {
    const bedrag = Math.min(rest, e.bedrag);
    rest -= bedrag;
    uit.aflosExtra += bedrag;
    uit.aflosSpaar += uitSpaar(bedrag, e.uit);
  });
  if (p.afJaar > 0 && jaar === p.afJaar) {
    uit.aflosIneens = rest;
    uit.aflosSpaar += uitSpaar(rest, p.afIneensUit);
    rest = 0;
  }
  uit.aflossing = uit.aflosMaand + uit.aflosExtra + uit.aflosIneens;
  uit.schuldEind = rest;
  return uit;
}

// Maandelijks aflossen: geld dat voor het einde van het jaar weggaat, mist de opbrengst over de resterende maanden.
// Uit de portefeuille is dat rendement (groeiAflos), uit spaargeld is dat rente (renteMinder). Is het spaargeld boven het minimum
// op, dan komt de rest uit de portefeuille. Het spaargeld verschilt per stelsel.
function gemisteOpbrengst(p, maanden, spaar, rendement) {
  let vrij = Math.max(0, spaar - p.spaarMin);
  let groeiAflos = 0, renteMinder = 0;
  maanden.forEach(([bedrag, gewenst], i) => {
    const uitSpaar = Math.min(vrij, gewenst), deel = (11 - i) / 12;
    vrij -= uitSpaar;
    renteMinder += uitSpaar * p.rs / 100 * deel;
    if (1 + rendement > 0) groeiAflos += (bedrag - uitSpaar) * (Math.pow(1 + rendement, deel) - 1);
  });
  return { groeiAflos, renteMinder };
}

// Hieronder staat j voor de omstandigheden van één jaar, gelijk voor alle stelsels (zie simuleer):
// rendement (na fondskosten), g (schaal voor schijfgrenzen en kortingen), aow (AOW-leeftijd bereikt), box1 (inkomen), schuld en schuldRente.

// Box 1-belasting (inclusief premies volksverzekeringen) over het bruto inkomen van dat jaar.
function box1Belasting(p, { g, aow, box1 }) {
  const grens1 = p.b1g1 * g, grens2 = p.b1g2 * g;
  const tarief1 = aow ? p.b1ta1 : p.b1t1; // vanaf de AOW-leeftijd betaal je geen AOW-premie meer
  return Math.min(box1, grens1) * tarief1 / 100
    + Math.max(0, Math.min(box1, grens2) - grens1) * p.b1t2 / 100
    + Math.max(0, box1 - grens2) * p.b1t3 / 100;
}

// Algemene heffingskorting (onder de AOW-leeftijd). Box 1 en box 3 inkomen tellen samen mee voor de afbouw.
// De korting wordt eerst gebruikt tegen de box 1-belasting; wat overblijft gaat van de box 3-belasting af.
// Alleen actief als het vinkje aanstaat. Is het box 1 inkomen 0, dan telt de hele korting (na afbouw door
// box 3 inkomen) voor box 3.
function heffingskorting(p, j, box3Inkomen) {
  const { g, aow, box1 } = j;
  if (!(p.ahkaan >= 1)) return { actief: false, g, box1: 0, box1Belasting: 0, verzamelinkomen: box3Inkomen, ahk: 0, gebruikt: 0, rest: 0 };
  const verzamelinkomen = box1 + box3Inkomen;
  const ahk = Math.max(0, (aow ? p.ahkamax : p.ahkmax) * g - (aow ? p.ahkaperc : p.ahkperc) / 100 * Math.max(0, verzamelinkomen - p.ahkpunt * g));
  // Vanaf de AOW-leeftijd komen daar de ouderenkorting (met afbouw) en, zonder fiscaal partner, de alleenstaandeouderenkorting bij.
  const ouderen = aow ? Math.max(0, p.okmax * g - p.okperc / 100 * Math.max(0, verzamelinkomen - p.okpunt * g)) : 0;
  const alleenstaand = aow && !(p.partner >= 1) ? p.aokmax * g : 0;
  const totaal = ahk + ouderen + alleenstaand;
  const belasting1 = box1Belasting(p, j);
  const gebruikt = Math.min(totaal, belasting1);
  return { actief: true, g, aow, box1, box1Belasting: belasting1, verzamelinkomen, ahk, ouderen, alleenstaand, totaal, gebruikt, rest: totaal - gebruikt };
}

// Hoe een onttrekking wordt betaald; voor alle stelsels hetzelfde. Eerst het dividend, daarna (naar keuze) spaargeld en dan verkoop.
// stroom bevat de geldstromen van dat jaar: onttrekking en inleg, pct (som van de percentage-onttrekkingen), herbelegVast (vast bedrag dat
// direct wordt herbelegd), herbelegDeel (deel van de percentage-onttrekking dat direct wordt herbelegd), aflosSpaar (aflossing die uit
// spaargeld moet komen), renteMinder, groeiInleg en stroomGroei (zie metPensioen).
// vermogen: dividend, voorVerkoop (beleggingen na rendement, zonder dividend), totaal (alles vóór de onttrekking) en spaarVrij (spaargeld boven het minimum).
function betaalOnttrekking(p, stroom, vermogen, belasting, kosten, transactie) {
  const { pct, herbelegVast, herbelegDeel } = stroom;
  const { dividend, voorVerkoop, totaal, spaarVrij } = vermogen;
  // Aflossing uit spaargeld (naar keuze): zoveel als er boven het minimum staat; de rest komt uit de gewone volgorde.
  const aflosUitSpaar = Math.min(stroom.aflosSpaar, spaarVrij);
  // Het deel van een onttrekking dat je direct herbelegt, verlaat de portefeuille niet echt.
  const basisNodig = stroom.onttrekking - herbelegVast - stroom.inleg + (p.uit ? belasting : 0) + kosten + transactie - aflosUitSpaar;
  // Percentage-onttrekking: percentage van het totale vermogen (beleggingen plus spaargeld) op het moment van onttrekken.
  // De belasting komt daar bovenop; is er niet genoeg, dan wordt een kleiner bedrag onttrokken.
  const pctGewenst = pct * totaal;
  const echtOnttrokken = 1 - herbelegDeel; // deel van de percentage-onttrekking dat echt weggaat
  const pctUitgevoerd = pct > 0 ? Math.max(0, Math.min(pctGewenst, echtOnttrokken > 0 ? (totaal - aflosUitSpaar - basisNodig) / echtOnttrokken : pctGewenst)) : 0;
  const opnieuwBelegd = herbelegVast + herbelegDeel * pctUitgevoerd;
  const nodig = basisNodig + pctUitgevoerd * echtOnttrokken;
  // Herbeleggen: al het dividend telt mee en een overschot wordt bijgekocht. Uitkeren: dividend dekt alleen wat nodig is; een overschot verlaat de portefeuille.
  const dividendGebruikt = p.herbeleg >= 1 ? dividend : Math.min(dividend, Math.max(0, nodig));
  const restNodig = nodig - dividendGebruikt;
  // Spaargeld wordt eerst gebruikt (naar keuze); anders alleen als de beleggingen tekortschieten.
  const uitSpaar = Math.min(Math.max(0, p.spaarEerst >= 1 ? restNodig : restNodig - voorVerkoop), spaarVrij - aflosUitSpaar);
  return { pctGewenst, pctUitgevoerd, opnieuwBelegd, nodig, dividendGebruikt, uitgekeerd: dividend - dividendGebruikt,
    spaarGebruikt: uitSpaar + aflosUitSpaar, teVerkopen: restNodig - uitSpaar }; // teVerkopen: negatief = bijkopen
}

// Rente op spaargeld: wordt elk jaar bijgeschreven, min de rente die wegvalt door maandelijks aflossen uit spaargeld.
const renteOver = (p, spaar, stroom) => spaar * p.rs / 100 - stroom.renteMinder;

// Alles wat er is op het moment van onttrekken, na het rendement van dat jaar.
function vermogenVoorOnttrekking(p, { waarde, spaar }, rendement, rente) {
  const dividend = waarde * p.dy / 100;
  const voorVerkoop = waarde * (1 + rendement - p.dy / 100);
  return { dividend, voorVerkoop, totaal: voorVerkoop + dividend + spaar + rente, spaarVrij: Math.max(0, spaar + rente - p.spaarMin) }; // het minimum blijft op de spaarrekening staan
}

// Onttrekking aan het begin van het jaar: op 1 januari uit spaargeld (naar keuze eerst) en door verkoop, dus vóór het rendement van dat jaar.
// begin: bedrag (vast, na aftrek van het nettopensioen) en pct (deel van het vermogen op 1 januari). Wordt dividend uitgekeerd, dan telt het
// dividend van dat jaar mee en gaat er op 1 januari alleen af wat dat dividend niet dekt.
// Geeft de stand na die onttrekking, wat er is verkocht en uit spaargeld kwam, en rest: wat nog niet is betaald en aan het einde van het jaar volgt.
function beginOnttrekking(p, stand, { bedrag, pct }) {
  const { waarde, spaar, aankoopprijs } = stand;
  const vrij = Math.max(0, spaar - p.spaarMin);
  const pctGewenst = pct * (waarde + spaar), pctUitgevoerd = Math.max(0, Math.min(pctGewenst, waarde + vrij - bedrag));
  const gewenst = bedrag + pctUitgevoerd;
  if (!(gewenst > 0)) return { stand, verkocht: 0, uitSpaar: 0, winst: 0, pctGewenst, pctUitgevoerd, rest: 0 };
  const dividend = p.herbeleg >= 1 ? 0 : p.dy / 100; // deel van de waarde dat dit jaar als dividend op de rekening komt
  const eerstSpaar = p.spaarEerst >= 1 ? Math.min(vrij, Math.max(0, gewenst - waarde * dividend)) : 0;
  const verkocht = Math.min(waarde, Math.max(0, gewenst - eerstSpaar - waarde * dividend) / (1 - dividend));
  const uitSpaar = eerstSpaar + Math.min(vrij - eerstSpaar, Math.max(0, gewenst - eerstSpaar - verkocht - (waarde - verkocht) * dividend));
  const deel = waarde > 0 ? verkocht / waarde : 0;
  return { stand: { ...stand, waarde: waarde - verkocht, spaar: spaar - uitSpaar, aankoopprijs: aankoopprijs * (1 - deel) },
    verkocht, uitSpaar, winst: verkocht - aankoopprijs * deel, pctGewenst, pctUitgevoerd, rest: gewenst - verkocht - uitSpaar };
}

// Hieronder is stand de stand op 1 januari en stroom.begin wat er die dag is onttrokken (zie beginOnttrekking); stroom.begin.stand rendeert dat jaar.

// Eén jaar in het 2029-stelsel: belasting over dividend, rente en gerealiseerde winst.
// vast: vóór het ingangsjaar geldt het huidige stelsel; dan wordt de belasting (met kortingen) daarvan overgenomen.
function jaar2029(p, stand, j, stroom, vast = null) {
  const { waarde: start, spaar: spaarStart, verlies: verliesVooraf } = stand;
  const { begin } = stroom, { aankoopprijs: aankoopVooraf } = begin.stand;
  const rente = renteOver(p, begin.stand.spaar, stroom); // belast, net als dividend
  const vermogen = vermogenVoorOnttrekking(p, begin.stand, j.rendement, rente);
  const { dividend, voorVerkoop } = vermogen;
  const kosten = start * p.kosten / 100; // brokerkosten: percentage van het vermogen op 1 januari, altijd uit de portefeuille betaald
  const aftrekbaar = p.aftrek >= 1 ? kosten : 0;
  const vrijTotaal = p.vrij * aantalPersonen(p);
  const tk = (p.tk || 0) / 100; // transactiekosten: percentage van elke aan- en verkoop

  // De belasting hangt af van de verkoop, en de verkoop van de belasting.
  // Daarom herhalen we de berekening tot het bedrag niet meer verandert.
  let transactie = 0, belasting = 0, betaling, verkoop, opnieuwBelegd, winst, resultaat, belastingVoorKorting, korting;
  for (let ronde = 0; ronde < 40; ronde++) {
    const vorigeBelasting = belasting, vorigeTransactie = transactie;
    betaling = betaalOnttrekking(p, stroom, vermogen, belasting, kosten, transactie);
    verkoop = Math.min(voorVerkoop, betaling.teVerkopen); // negatief = bijkopen
    // Verkocht wordt wat nodig is plus het deel dat direct wordt teruggekocht (de winst daarover is belast).
    opnieuwBelegd = Math.min(betaling.opnieuwBelegd, Math.max(0, voorVerkoop - Math.max(verkoop, 0)));
    const verkocht = Math.max(verkoop, 0) + opnieuwBelegd;
    winst = begin.winst + (verkocht > 0 && voorVerkoop > 0 ? verkocht * (1 - aankoopVooraf / voorVerkoop) : 0);
    // Rente op schulden is aftrekbaar van het werkelijke rendement (de betaling zelf zit al in de geldstromen).
    resultaat = dividend + rente + winst - aftrekbaar - (p.aftrek >= 1 ? transactie : 0) - j.schuldRente;
    if (vast) ({ belastingVoorKorting, korting, belasting } = vast);
    else {
      belastingVoorKorting = resultaat > 0 ? heffing2029(p, Math.max(0, resultaat - verliesVooraf)) : 0;
      korting = heffingskorting(p, j, resultaat > 0 ? Math.max(0, resultaat - verliesVooraf - vrijTotaal) : 0);
      belasting = Math.max(0, belastingVoorKorting - korting.rest); // restkorting gaat van de box 3-belasting af
    }
    // Transactiekosten over wat er nu is verkocht en gekocht (een deel dat direct wordt teruggekocht telt twee keer); de volgende ronde rekent hiermee.
    transactie = tk * (begin.verkocht + Math.abs(verkoop) + 2 * opnieuwBelegd);
    if (belasting === vorigeBelasting && transactie === vorigeTransactie) break; // een volgende ronde geeft precies hetzelfde
  }
  const { pctGewenst, pctUitgevoerd, nodig, dividendGebruikt, uitgekeerd, spaarGebruikt } = betaling;
  const benodigd = stroom.onttrekking - stroom.herbelegVast + pctUitgevoerd * (1 - stroom.herbelegDeel) - stroom.inleg + (p.uit ? belasting : 0) + kosten + transactie - dividendGebruikt - spaarGebruikt;

  // Verlies boven de drempel schuift door; winst verbruikt eerder verlies.
  const verliesNa = resultaat < 0
    ? verliesVooraf + Math.max(0, -resultaat - VERLIESDREMPEL)
    : Math.max(0, verliesVooraf - resultaat);

  // Verkoop verlaagt de aankoopprijs naar rato; (her)aankopen tegen de huidige koers tellen er volledig bij.
  const verkochtTotaal = Math.max(verkoop, 0) + opnieuwBelegd;
  const gekochtTotaal = Math.max(-verkoop, 0) + opnieuwBelegd;
  let aankoopNa = (voorVerkoop > 0 ? aankoopVooraf * (1 - verkochtTotaal / voorVerkoop) : 0) + gekochtTotaal;
  // Het rendement op maandelijkse inleg is nog geen aankoop: het hoort bij de waarde, niet bij de aankoopprijs.
  if (verkoop < 0) aankoopNa -= Math.min(gekochtTotaal, -verkoop, Math.max(0, stroom.groeiInleg));
  let eind = voorVerkoop - verkoop;

  // Tax gain harvesting: blijft het resultaat onder het vrije resultaat, dan wordt extra winst tot die grens
  // gerealiseerd en direct teruggekocht. De waarde blijft gelijk, de aankoopprijs stijgt met de winst.
  // De belasting verandert niet (het valt binnen de vrijstelling); later betaal je over minder winst.
  let geoogst = 0;
  if (p.harvest >= 1 && resultaat < vrijTotaal) {
    geoogst = Math.max(0, Math.min(vrijTotaal - Math.max(0, resultaat), eind - aankoopNa));
    aankoopNa += geoogst;
    const oogstKosten = tk * 2 * geoogst; // verkopen en direct terugkopen kost ook transactiekosten
    eind -= oogstKosten;
    transactie += oogstKosten;
  }

  const spaarEind = begin.stand.spaar + rente - spaarGebruikt;
  // Verdeling van het dividend: eerst naar wat nodig is, de rest herbeleggen (of uitkeren); is het te weinig, dan extra verkopen.
  const dividendVoorUitgaven = Math.min(dividend, Math.max(0, nodig));
  return {
    start, dividend, uitgekeerd, dividendVoorUitgaven, dividendHerbelegd: p.herbeleg >= 1 ? dividend - dividendVoorUitgaven : 0,
    extraVerkoop: Math.max(0, verkoop), voorVerkoop, verkoop, winst, resultaat, belasting,
    belastingVoorKorting, korting, kortingToegepast: belastingVoorKorting - belasting,
    fondskosten: begin.stand.waarde * p.fonds / 100, kosten, transactie, aftrekbaar, geoogst, aankoopVooraf, aankoopNa, verliesVooraf, verliesNa,
    pctGewenst, pctUitgevoerd, opnieuwBelegd, vermogenVoor: vermogen.totaal,
    spaarStart, rente, spaarGebruikt, spaarEind, eind, eindTotaal: eind + spaarEind,
    tekort: Math.max(0, benodigd - verkoop),
  };
}

// Vermogen aan het einde van het jaar in een stelsel waarin de belasting niet afhangt van wat je verkoopt (forfait en VAB):
// eerst is de belasting bekend, daarna volgt wat er moet worden onttrokken en wat er overblijft.
function kasstroom(p, stand, j, stroom, rente, belasting) {
  const { waarde: start, spaar } = stand, { begin } = stroom;
  const vermogen = vermogenVoorOnttrekking(p, begin.stand, j.rendement, rente);
  const kosten = start * p.kosten / 100;
  // De transactiekosten hangen af van wat er wordt verkocht en gekocht, en dat van de kosten: herhaal tot het bedrag niet meer verandert.
  const tk = (p.tk || 0) / 100;
  let transactie = 0, betaling;
  for (let ronde = 0; ronde < (tk > 0 ? 30 : 1); ronde++) {
    betaling = betaalOnttrekking(p, stroom, vermogen, belasting, kosten, transactie);
    const volgende = tk * (begin.verkocht + Math.abs(betaling.teVerkopen) + 2 * betaling.opnieuwBelegd); // direct teruggekocht telt dubbel
    if (Math.abs(volgende - transactie) < 0.005) break;
    transactie = volgende;
  }
  const { pctGewenst, pctUitgevoerd, opnieuwBelegd, uitgekeerd, spaarGebruikt } = betaling;
  const eind = Math.max(0, vermogen.voorVerkoop - betaling.teVerkopen);
  const spaarEind = begin.stand.spaar + rente - spaarGebruikt;
  return { start, spaar, rente, dividend: vermogen.dividend, uitgekeerd, fondskosten: begin.stand.waarde * p.fonds / 100, kosten, transactie,
    pctGewenst, pctUitgevoerd, opnieuwBelegd, vermogenVoor: vermogen.totaal, spaarGebruikt, spaarEind, eind, eindTotaal: eind + spaarEind };
}

// Eén jaar in het huidige stelsel (forfait, met tegenbewijs).
function jaarHuidig(p, stand, j, stroom) {
  // Forfaitair rendement: spaargeld en beleggingen hebben elk een eigen percentage; het heffingsvrije vermogen
  // wordt naar verhouding over het totaal verdeeld.
  const { waarde: start, spaar } = stand;
  const { schuldRente } = j, na = stroom.begin.stand; // de peildatum is 1 januari: wat je die dag onttrekt, telt nog mee in de grondslag
  const rente = renteOver(p, na.spaar, stroom);
  const totaal = start + spaar;
  // Schulden boven de drempel verlagen de grondslag en het forfaitaire rendement (met een eigen forfaitpercentage).
  const schuldBoven = Math.max(0, j.schuld - p.sdr * aantalPersonen(p));
  // Rendementsgrondslag = bezittingen min aftrekbare schulden; daarvan gaat het heffingsvrije vermogen af (grondslag sparen en beleggen).
  // Het forfaitaire rendement telt voor het deel van de rendementsgrondslag dat boven het heffingsvrije vermogen uitkomt.
  const rendementsgrondslag = totaal - schuldBoven;
  const grondslag = Math.max(0, rendementsgrondslag - p.hvv * aantalPersonen(p));
  const forfaitRendement = start * p.f / 100 + spaar * p.fs / 100 - schuldBoven * p.fd / 100;
  const forfait = rendementsgrondslag > 0 ? Math.max(0, forfaitRendement) * grondslag / rendementsgrondslag : 0;
  const werkelijk = na.waarde * j.rendement + rente - schuldRente + stroom.stroomGroei; // tegenbewijs: werkelijk rendement na rente op schulden
  const box3Inkomen = Math.max(0, Math.min(forfait, werkelijk));
  const belastingVoorKorting = p.th / 100 * box3Inkomen;
  const korting = heffingskorting(p, j, box3Inkomen);
  const belasting = Math.max(0, belastingVoorKorting - korting.rest); // brokerkosten zijn hier niet aftrekbaar
  return { ...kasstroom(p, stand, j, stroom, rente, belasting),
    totaal, schuldBoven, rendementsgrondslag, forfaitRendement, schuldRente, grondslag, forfait, werkelijk, belasting, belastingVoorKorting, korting, kortingToegepast: belastingVoorKorting - belasting };
}

// Eén jaar met vermogensaanwasbelasting (VAB): elk jaar belasting over de toename van het vermogen, exclusief inleg en onttrekkingen.
// Toename = rendement op beleggingen (incl. dividend) plus rente op spaargeld, min brokerkosten. Een verlies wordt
// onbeperkt verrekend met winsten uit latere jaren. vast: zie jaar2029.
function jaarVAB(p, stand, j, stroom, vast = null) {
  const { waarde: start, verlies: verliesVooraf } = stand, na = stroom.begin.stand;
  const rente = renteOver(p, na.spaar, stroom);
  const toename = na.waarde * j.rendement + rente - start * p.kosten / 100 - j.schuldRente + stroom.stroomGroei; // rente op schulden is een kostenpost
  const vrijstelling = p.vabvrij * aantalPersonen(p);
  const belastbaar = Math.max(0, Math.max(0, toename - verliesVooraf) - vrijstelling);
  const verliesNa = toename < 0 ? verliesVooraf - toename : Math.max(0, verliesVooraf - toename);
  let belastingVoorKorting = p.vab / 100 * belastbaar;
  let korting = heffingskorting(p, j, belastbaar);
  let belasting = Math.max(0, belastingVoorKorting - korting.rest);
  if (vast) ({ belastingVoorKorting, korting, belasting } = vast);
  return { ...kasstroom(p, stand, j, stroom, rente, belasting),
    toename, verliesVooraf, verliesNa, vrijstelling, belastbaar, belasting, belastingVoorKorting, korting, kortingToegepast: belastingVoorKorting - belasting };
}

// Reële waarden: bedragen omrekenen naar het prijspeil van het startjaar. Percentages, het jaartal en de schaalfactor g blijven staan.
const REEEL_NIET_SCHALEN = new Set(["jaar", "rendement", "rendementNetto", "g"]);
function deflateer(x, factor) {
  if (typeof x === "number") return x * factor;
  if (Array.isArray(x)) return x.map(v => deflateer(v, factor));
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, REEEL_NIET_SCHALEN.has(k) ? v : deflateer(v, factor)]));
  return x;
}

// Valt een jaar in de periode van-tot (tot en met)? tot = 0 betekent: geen eindjaar.
const inPeriode = (jaar, van, tot) => jaar >= van && (!(tot > 0) || jaar <= tot);
const telOp = (lijst, kies) => lijst.reduce((som, x) => som + kies(x), 0);

// Box 1 inkomen in een jaar: meestijgend met inflatie (naar keuze) en vanaf het stopjaar nul, plus pensioen vanaf het pensioenjaar.
function inkomenInJaar(p, jaar, startjaar, index) {
  const aow = jaar >= startjaar + Math.max(0, Math.ceil(p.aow - p.leeftijd)); // AOW-leeftijd bereikt: ander box 1-tarief en andere kortingen
  const inflatie = p.b1inf >= 1 ? index : 1;
  // Vanaf de AOW-leeftijd vervangt het AOW-pensioen het eerdere pensioen (0 = geen pensioen meer).
  const pensioen = (aow ? p.pensA : p.pens > 0 && jaar >= p.pstart ? p.pens : 0) * inflatie;
  const box1 = (p.b1stop > 0 && jaar >= p.b1stop ? 0 : p.b1 * inflatie) + pensioen;
  return { g: p.b1index >= 1 ? index : 1, aow, box1, pensioen }; // g: schaal voor schijfgrenzen en heffingskorting
}

// De kolommen van de onttrekking per maand en per jaar: elk een jaar, een bedrag en een percentage. In een jaar geldt de laatste kolom die al is begonnen.
const maandKolommen = p => [{ jaar: p.wms, bedrag: p.Wm, pct: 0 }, ...p.wmStappen];
const jaarKolommen = p => [{ jaar: p.ws, bedrag: p.W0, pct: p.Wp || 0 }, ...p.wjStappen];
const kolomInJaar = (kolommen, jaar) => kolommen.findLast(k => k.jaar <= jaar) || { bedrag: 0, pct: 0 };

// Gewenste onttrekking in een jaar, vóór aftrek van het nettopensioen. Vaste bedragen stijgen mee met de inflatie (eenmalige naar keuze);
// percentages niet, die volgen het vermogen.
function onttrekkingInJaar(p, jaar, index) {
  const maandelijks = kolomInJaar(maandKolommen(p), jaar).bedrag * 12 * index; // maandbedrag, per jaar twaalf keer
  const jaarlijks = kolomInJaar(jaarKolommen(p), jaar), jaarbedrag = jaarlijks.bedrag * index, jaarlijksPct = jaarlijks.pct / 100;
  const periodiek = jaarbedrag + maandelijks;
  const vandaag = p.eenmalige.filter(e => e.jaar === jaar).map(e => ({ ...e, bedrag: (e.bedrag || 0) * (p.eoinf >= 1 ? index : 1) }));
  const eenmalig = telOp(vandaag, e => e.bedrag);
  const opBegin = p.wbegin >= 1; // de onttrekking per jaar gaat er dan op 1 januari af (zie beginOnttrekking)
  const pct = telOp(vandaag, e => e.pct || 0) + (opBegin ? 0 : jaarlijksPct); // percentages aan het einde van het jaar: eenmalige plus het jaarlijkse
  return { begin: { bedrag: opBegin ? jaarbedrag : 0, pct: opBegin ? jaarlijksPct : 0 }, maandelijks, periodiek, eenmalig, gewenst: periodiek + eenmalig, pct,
    // Deel dat direct wordt herbelegd: vaste bedragen apart, bij percentages als gewogen gemiddelde (het jaarlijkse percentage wordt niet herbelegd).
    herbelegVast: telOp(vandaag, e => e.bedrag * e.herbeleg),
    herbelegDeel: pct > 0 ? telOp(vandaag, e => (e.pct || 0) * e.herbeleg) / pct : 0 };
}

// Inleg in een jaar. De periodieke inleg (inleg per jaar, inkomsten per maand) stopt vanaf het jaar waarin de onttrekking begint; eenmalige inleg blijft staan.
function inlegInJaar(p, jaar, index) {
  const stop = Math.min(...[...maandKolommen(p), ...jaarKolommen(p)].map(k => (k.bedrag > 0 || k.pct > 0 ? k.jaar : Infinity)));
  const inflatie = p.iinf >= 1 ? index : 1; // naar keuze meestijgen met inflatie
  const eenmalig = telOp(p.eenmaligeInleg.filter(e => e.jaar === jaar), e => e.bedrag) * (p.eiinf >= 1 ? index : 1);
  return { inleg: (jaar < stop && inPeriode(jaar, p.is, p.ie) ? p.I0 * inflatie : 0) + eenmalig,
    inkomsten: jaar < stop && inPeriode(jaar, p.ks, p.ke) ? p.Km * 12 * inflatie : 0 }; // maandbedrag, per jaar twaalf keer
}

// Eén jaar van een stelsel, met het nettopensioen dat bij het box 3 inkomen van dat stelsel hoort. Meer box 3 inkomen geeft minder heffingskorting,
// dus minder nettopensioen, een grotere onttrekking en (in het 2029-stelsel) meer winst. Daarom herhalen tot het nettopensioen niet meer verandert.
// Vanaf de AOW-leeftijd hoeven de beleggingen alleen het verschil tussen de gewenste onttrekking en het nettopensioen te leveren.
// bereken krijgt de geldstromen van het jaar en rekent het stelsel door.
function metPensioen(p, j, stand, bereken, metBox3) {
  const { uitgaven, lening, factor, groeiInleg } = j;
  // Netto = box 1 inkomen min box 1 belasting, na de heffingskortingen, naar rato van het pensioen.
  const nettoPensioen = korting => (j.aow && j.pensioen > 0
    ? (j.box1 - box1Belasting(p, j) + (korting.actief ? korting.gebruikt : 0)) * j.pensioen / j.box1 : 0);
  let pensioenNetto = nettoPensioen(heffingskorting(p, j, 0)), vorig = null;
  for (let ronde = 0; ; ronde++) {
    const pensioenGebruikt = Math.min(uitgaven.periodiek, pensioenNetto); // een overschot wordt niet belegd
    const rest = uitgaven.periodiek > 0 ? (uitgaven.periodiek - pensioenGebruikt) / uitgaven.periodiek : 1;
    const groeiOnttrek = uitgaven.maandelijks * rest * (factor - 1);
    const onttrekking = uitgaven.gewenst - pensioenGebruikt;
    const begin = beginOnttrekking(p, stand, { bedrag: uitgaven.begin.bedrag * rest, pct: uitgaven.begin.pct });
    const { groeiAflos, renteMinder } = gemisteOpbrengst(p, lening.maanden, begin.stand.spaar, j.rendement);
    const deel = bereken({
      begin, onttrekking: onttrekking - uitgaven.begin.bedrag * rest + begin.rest + groeiOnttrek, inleg: j.instroom + groeiInleg - lening.aflossing - groeiAflos,
      pct: uitgaven.pct, herbelegVast: uitgaven.herbelegVast, herbelegDeel: uitgaven.herbelegDeel,
      aflosSpaar: lening.aflosSpaar, renteMinder, groeiInleg, stroomGroei: groeiInleg - groeiOnttrek - groeiAflos,
    });
    const volgend = metBox3 ? nettoPensioen(deel.korting) : pensioenNetto;
    const verschil = volgend - pensioenNetto;
    if (Math.abs(verschil) < 0.005 || ronde >= 30) {
      // De onttrekking van 1 januari hoort bij de totalen van het jaar.
      const uit = { ...deel, pctGewenst: deel.pctGewenst + begin.pctGewenst, pctUitgevoerd: deel.pctUitgevoerd + begin.pctUitgevoerd, spaarGebruikt: deel.spaarGebruikt + begin.uitSpaar,
        begin: { verkocht: begin.verkocht, uitSpaar: begin.uitSpaar, winst: begin.winst, pctGewenst: begin.pctGewenst, pctUitgevoerd: begin.pctUitgevoerd, waarde: begin.stand.waarde, spaar: begin.stand.spaar } };
      // Extra onttrokken = deel van de gewenste onttrekking dat niet door dividend, inleg of inkomsten wordt gedekt.
      const extraOnttrokken = Math.max(0, onttrekking + uit.pctUitgevoerd - uit.opnieuwBelegd - j.instroom - uit.dividend);
      return { ...uit, pensioenNetto, pensioenGebruikt, onttrekking, groeiOnttrek, groeiAflos, renteMinder, extraOnttrokken };
    }
    // Schat met de laatste twee rondes waar het uitkomt (secantmethode); dat scheelt rondes. Lukt dat niet, dan gewoon de nieuwe waarde.
    const helling = vorig ? (verschil - vorig.verschil) / (pensioenNetto - vorig.pensioenNetto) : -1;
    vorig = { pensioenNetto, verschil };
    pensioenNetto = helling < -0.5 && ronde < 10 ? Math.max(0, pensioenNetto - verschil / helling) : volgend;
  }
}

// De totalen van één stelsel over alle jaren.
function totalenVan(jaren, stelsel) {
  const t = { belasting: 0, kortingen: 0, onttrokken: 0, extraOnttrokken: 0, opnieuwBelegd: 0, dividend: 0, uitgekeerd: 0, rente: 0, fondskosten: 0, kosten: 0, transactie: 0 };
  jaren.forEach(rij => {
    const x = rij[stelsel];
    t.belasting += x.belasting;
    t.kortingen += x.kortingToegepast;
    t.onttrokken += x.onttrekking + x.pctUitgevoerd;
    t.extraOnttrokken += x.extraOnttrokken;
    t.opnieuwBelegd += x.opnieuwBelegd;
    t.dividend += x.dividend;
    t.uitgekeerd += x.uitgekeerd;
    t.rente += x.rente;
    t.fondskosten += x.fondskosten;
    t.kosten += x.kosten;
    t.transactie += x.transactie;
  });
  return t;
}

// De simulatie: rekent alle jaren door voor de vier stelsels naast elkaar, met dezelfde rendementen.
// De stelsels heten nieuw (2029-stelsel), huidig, vab en geen (zonder box 3-belasting, als referentie). Onder die namen staan zowel de
// uitkomsten per jaar (jaren[i].huidig.belasting) als de totalen (huidig.belasting, huidig.eind, huidig.netto).
function simuleer(p, rendementen) {
  const pGeen = { ...p, th: 0 }; // zonder box 3-belasting is het huidige stelsel met een tarief van 0%
  const startjaar = p.startjaar || STARTJAAR;
  const beginstand = () => ({ waarde: p.V0, spaar: p.S0, aankoopprijs: p.V0, verlies: 0 });
  const stand = { nieuw: beginstand(), huidig: beginstand(), vab: beginstand(), geen: beginstand() };
  let schuldStand = p.D0; // voor alle stelsels gelijk

  const jarenNominaal = rendementen.map((rendement, i) => {
    const jaar = startjaar + i;
    const index = (1 + p.inf / 100) ** i;
    const uitgaven = onttrekkingInJaar(p, jaar, index);
    const { inleg, inkomsten } = inlegInJaar(p, jaar, index);
    const lening = schuldJaar(p, schuldStand, jaar); // de rente en de aflossing worden uit het vermogen betaald
    schuldStand = lening.schuldEind;
    // Fondskosten worden in het fonds van het rendement afgetrokken: het rendement dat jij ontvangt is lager.
    const rendementNetto = rendement - p.fonds / 100;
    // Maandbedragen renderen in dat jaar mee (inleg) of ontlopen een deel van het rendement (onttrekking): het extra bedrag aan het einde van het jaar.
    const factor = maandFactor(rendementNetto);
    const groeiInleg = inkomsten * (factor - 1);
    // Inleg en inkomsten zijn beide geld dat binnenkomt: ze verlagen wat je moet verkopen, of worden belegd als er overschot is.
    const j = { ...inkomenInJaar(p, jaar, startjaar, index), rendement: rendementNetto, schuld: lening.schuld, schuldRente: lening.schuldRente,
      uitgaven, lening, factor, groeiInleg, instroom: inleg + inkomsten - lening.schuldRente };

    // Vóór 2029 geldt voor alle stelsels het huidige stelsel; vanaf 2029 beginnen het 2029-stelsel (met de waarde van dat moment als aankoopprijs) en de VAB.
    const voorRegeling = jaar < REGELINGSJAAR;
    if (jaar === REGELINGSJAAR && startjaar < REGELINGSJAAR) {
      stand.nieuw.aankoopprijs = stand.nieuw.waarde;
      stand.nieuw.verlies = stand.vab.verlies = 0;
    }
    const vast = (staat, stroom) => (voorRegeling ? jaarHuidig(p, staat, j, stroom) : null);
    const reken = (stelsel, bereken) => {
      const uit = metPensioen(p, j, stand[stelsel], stroom => bereken(stand[stelsel], stroom), stelsel !== "geen"); // zonder box 3-belasting is er ook geen box 3 inkomen dat de kortingen verlaagt
      stand[stelsel] = { waarde: uit.eind, spaar: uit.spaarEind, aankoopprijs: uit.aankoopNa || 0, verlies: uit.verliesNa || 0 };
      return uit;
    };
    const nieuw = reken("nieuw", (staat, stroom) => jaar2029(p, staat, j, stroom, vast(staat, stroom)));
    const huidig = reken("huidig", (staat, stroom) => jaarHuidig(p, staat, j, stroom));
    const vab = reken("vab", (staat, stroom) => jaarVAB(p, staat, j, stroom, vast(staat, stroom)));
    const geen = reken("geen", (staat, stroom) => jaarHuidig(pGeen, staat, j, stroom));
    const { maanden, ...schuldrij } = lening;
    return { jaar, voorRegeling, rendement, rendementNetto, gewenst: uitgaven.gewenst, eenmalig: uitgaven.eenmalig, inleg, inkomsten, groeiInleg, ...schuldrij, box1: j.box1, nieuw, huidig, vab, geen };
  });

  // Met reële waarden delen we elk jaar door de inflatie tot dat jaar; totalen worden daarna uit die reële jaarbedragen opgeteld.
  const reeel = p.reeel >= 1;
  const jaren = reeel ? jarenNominaal.map((rij, i) => deflateer(rij, (1 + p.inf / 100) ** -i)) : jarenNominaal;
  const eindFactor = reeel && jaren.length ? (1 + p.inf / 100) ** -(jaren.length - 1) : 1; // eindstanden in prijzen van het laatste jaar
  // Uitgestelde (latente) belasting over winst die nog niet is gerealiseerd; die kent alleen het 2029-stelsel.
  const latent = heffing2029(p, Math.max(0, stand.nieuw.waarde - stand.nieuw.aankoopprijs - stand.nieuw.verlies)) * eindFactor;
  const uitkomst = stelsel => {
    const eind = (stand[stelsel].waarde + stand[stelsel].spaar) * eindFactor; // beleggingen plus spaargeld
    return { ...totalenVan(jaren, stelsel), eind, netto: stelsel === "nieuw" ? eind - latent : eind }; // netto: na uitgestelde belasting
  };
  return {
    jaren, jarenNominaal,
    nieuw: { ...uitkomst("nieuw"), winst: telOp(jaren, r => r.nieuw.winst), geoogst: telOp(jaren, r => r.nieuw.geoogst), latent },
    huidig: uitkomst("huidig"), vab: uitkomst("vab"), geen: uitkomst("geen"),
    // Voor alle stelsels gelijk:
    ingelegd: telOp(jaren, r => r.inleg), inkomsten: telOp(jaren, r => r.inkomsten),
    schuldRente: telOp(jaren, r => r.schuldRente), aflossing: telOp(jaren, r => r.aflossing),
    restschuld: jaren.length ? jaren[jaren.length - 1].schuldEind : p.D0,
  };
}
