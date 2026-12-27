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

// Eén jaar in het 2029-stelsel.
// Box 1-belasting (inclusief premies volksverzekeringen) over een bruto inkomen. g schaalt de grenzen mee met de inflatie.
function box1Belasting(p, g, inkomen) {
  const grens1 = p.b1g1 * g, grens2 = p.b1g2 * g;
  const tarief1 = p.aowNu ? p.b1ta1 : p.b1t1; // vanaf de AOW-leeftijd betaal je geen AOW-premie meer
  return Math.min(inkomen, grens1) * tarief1 / 100
    + Math.max(0, Math.min(inkomen, grens2) - grens1) * p.b1t2 / 100
    + Math.max(0, inkomen - grens2) * p.b1t3 / 100;
}

// Algemene heffingskorting (onder de AOW-leeftijd). Box 1 en box 3 inkomen tellen samen mee voor de afbouw.
// De korting wordt eerst gebruikt tegen de box 1-belasting; wat overblijft gaat van de box 3-belasting af.
// Alleen actief als het vinkje aanstaat. Is het box 1 inkomen 0, dan telt de hele korting (na afbouw door
// box 3 inkomen) voor box 3.
function heffingskorting(p, g, box3Inkomen, box1) {
  if (!(p.ahkaan >= 1)) return { actief: false, g, box1: 0, box1Belasting: 0, verzamelinkomen: box3Inkomen, ahk: 0, gebruikt: 0, rest: 0 };
  const verzamelinkomen = box1 + box3Inkomen;
  const aow = !!p.aowNu;
  const ahk = Math.max(0, (aow ? p.ahkamax : p.ahkmax) * g - (aow ? p.ahkaperc : p.ahkperc) / 100 * Math.max(0, verzamelinkomen - p.ahkpunt * g));
  // Vanaf de AOW-leeftijd komen daar de ouderenkorting (met afbouw) en, zonder fiscaal partner, de alleenstaandeouderenkorting bij.
  const ouderen = aow ? Math.max(0, p.okmax * g - p.okperc / 100 * Math.max(0, verzamelinkomen - p.okpunt * g)) : 0;
  const alleenstaand = aow && !(p.partner >= 1) ? p.aokmax * g : 0;
  const totaal = ahk + ouderen + alleenstaand;
  const belasting1 = box1Belasting(p, g, box1);
  const gebruikt = Math.min(totaal, belasting1);
  return { actief: true, g, aow, box1, box1Belasting: belasting1, verzamelinkomen, ahk, ouderen, alleenstaand, totaal, gebruikt, rest: totaal - gebruikt };
}

// vast: vóór het ingangsjaar van het 2029-stelsel geldt het huidige stelsel; dan wordt de belasting (met kortingen) daarvan overgenomen.
function jaar2029(p, stand, rendement, onttrekking, inleg, g, box1, eenm = {}, vast = null) {
  // eenm: pct = som van percentage-onttrekkingen, herbelegVast = vast bedrag dat direct wordt herbelegd,
  // herbelegDeel = deel (0-1) van de percentage-onttrekking dat direct wordt herbelegd.
  const { pct = 0, herbelegVast = 0, herbelegDeel = 0, aflosSpaar = 0 } = eenm;
  const start = stand.waarde;
  const dividend = start * p.dy / 100;
  const voorVerkoop = start * (1 + rendement - p.dy / 100);
  const aankoopVooraf = stand.aankoopprijs;
  const verliesVooraf = stand.verlies;
  // Spaargeld: rente wordt elk jaar bijgeschreven en is belast, net als dividend.
  const spaarStart = stand.spaar;
  const rente = spaarStart * p.rs / 100 - (eenm.renteMinder || 0);
  // Brokerkosten: percentage van het vermogen op 1 januari, altijd uit de portefeuille betaald.
  const kosten = start * p.kosten / 100;
  const aftrekbaar = p.aftrek >= 1 ? kosten : 0;
  // Rente op schulden is aftrekbaar van het werkelijke rendement (de betaling zelf zit al in de kasstroom).
  const schuldRente = p.renteNu;
  // Aflossing uit spaargeld (naar keuze): zoveel als er boven het minimum staat; de rest komt uit de gewone volgorde.
  const aflosUitSpaar = Math.min(aflosSpaar, Math.max(0, spaarStart + rente - p.spaarMin));

  // De belasting hangt af van de verkoop, en de verkoop van de belasting.
  // Daarom herhalen we de berekening tot het bedrag niet meer verandert.
  const vrijTot = p.vrij * aantalPersonen(p);
  const tk = (p.tk || 0) / 100; // transactiekosten: percentage van elke aan- en verkoop
  let transactie = 0;
  let belasting = 0, verkoop, winst, resultaat, dividendGebruikt, nodigVoorDividend, pctGewenst = 0, pctUitgevoerd = 0, opnieuwBelegd = 0, vermogenVoor = 0, spaarGebruikt = 0, belastingVoorKorting = 0, korting;
  for (let ronde = 0; ronde < 40; ronde++) {
    const vorigeBelasting = belasting, vorigeTransactie = transactie;
    // Geld dat nodig is vóór dividend. Herbeleggen: al het dividend telt mee en een overschot wordt bijgekocht.
    // Uitkeren: dividend dekt alleen wat nodig is; een overschot verlaat de portefeuille.
    // Het deel van een onttrekking dat je direct herbelegt, verlaat de portefeuille niet echt: er wordt wel voor verkocht
    // (de winst is belast), maar het bedrag wordt direct teruggekocht tegen de huidige koers.
    const basisNodig = onttrekking - herbelegVast - inleg + (p.uit ? belasting : 0) + kosten + transactie - aflosUitSpaar;
    // Percentage-onttrekking: percentage van het totale vermogen (beleggingen plus spaargeld) op het moment van onttrekken.
    // De belasting komt daar bovenop; is er niet genoeg, dan wordt een kleiner bedrag onttrokken.
    vermogenVoor = voorVerkoop + dividend + spaarStart + rente; // alles wat er is vóór de onttrekking (na rendement)
    pctGewenst = pct * vermogenVoor;
    const beschikbaar = vermogenVoor - aflosUitSpaar;
    const echtOnttrokken = 1 - herbelegDeel; // deel van de percentage-onttrekking dat echt weggaat
    pctUitgevoerd = pct > 0 ? Math.max(0, Math.min(pctGewenst, echtOnttrokken > 0 ? (beschikbaar - basisNodig) / echtOnttrokken : pctGewenst)) : 0;
    opnieuwBelegd = herbelegVast + herbelegDeel * pctUitgevoerd;
    nodigVoorDividend = basisNodig + pctUitgevoerd * echtOnttrokken;
    dividendGebruikt = p.herbeleg >= 1 ? dividend : Math.min(dividend, Math.max(0, nodigVoorDividend));
    // Wat na het dividend nog nodig is, komt (naar keuze) eerst uit spaargeld, daarna uit verkoop van beleggingen.
    const restNodig = nodigVoorDividend - dividendGebruikt;
    // Spaargeld wordt eerst gebruikt (naar keuze); anders alleen als de beleggingen tekortschieten.
    const spaarBeschikbaar = Math.max(0, spaarStart + rente - p.spaarMin) - aflosUitSpaar; // het minimum blijft op de spaarrekening staan
    spaarGebruikt = p.spaarEerst >= 1
      ? Math.min(Math.max(0, restNodig), spaarBeschikbaar)
      : Math.min(Math.max(0, restNodig - voorVerkoop), spaarBeschikbaar);
    verkoop = Math.min(voorVerkoop, restNodig - spaarGebruikt); // negatief = bijkopen
    spaarGebruikt += aflosUitSpaar;
    // Verkocht wordt wat nodig is plus het deel dat direct wordt teruggekocht.
    opnieuwBelegd = Math.min(opnieuwBelegd, Math.max(0, voorVerkoop - Math.max(verkoop, 0)));
    const verkocht = Math.max(verkoop, 0) + opnieuwBelegd;
    winst = verkocht > 0 && voorVerkoop > 0 ? verkocht * (1 - aankoopVooraf / voorVerkoop) : 0;
    resultaat = dividend + rente + winst - aftrekbaar - (p.aftrek >= 1 ? transactie : 0) - schuldRente;
    belastingVoorKorting = resultaat > 0 ? heffing2029(p, Math.max(0, resultaat - verliesVooraf)) : 0;
    const box3Inkomen = resultaat > 0 ? Math.max(0, resultaat - verliesVooraf - vrijTot) : 0;
    korting = heffingskorting(p, g, box3Inkomen, box1);
    belasting = Math.max(0, belastingVoorKorting - korting.rest); // restkorting gaat van de box 3-belasting af
    if (vast) { belastingVoorKorting = vast.belastingVoorKorting; korting = vast.korting; belasting = vast.belasting; }
    // Transactiekosten over wat er nu is verkocht en gekocht (een deel dat direct wordt teruggekocht telt twee keer); de volgende ronde rekent hiermee.
    transactie = tk * (Math.abs(verkoop) + 2 * opnieuwBelegd);
    if (belasting === vorigeBelasting && transactie === vorigeTransactie) break; // een volgende ronde geeft precies hetzelfde
  }
  const transactieHandel = transactie;

  // Verlies boven de drempel schuift door; winst verbruikt eerder verlies.
  stand.verlies = resultaat < 0
    ? verliesVooraf + Math.max(0, -resultaat - VERLIESDREMPEL)
    : Math.max(0, verliesVooraf - resultaat);

  // Bij verkoop daalt de aankoopprijs evenredig, bij bijkopen stijgt hij.
  // Verkoop verlaagt de aankoopprijs naar rato; (her)aankopen tegen de huidige koers tellen er volledig bij.
  const verkochtTotaal = Math.max(verkoop, 0) + opnieuwBelegd;
  const gekochtTotaal = Math.max(-verkoop, 0) + opnieuwBelegd;
  stand.aankoopprijs = (voorVerkoop > 0 ? aankoopVooraf * (1 - verkochtTotaal / voorVerkoop) : 0) + gekochtTotaal;
  // Het rendement op maandelijkse inleg is nog geen aankoop: het hoort bij de waarde, niet bij de aankoopprijs.
  stand.aankoopprijs -= Math.min(gekochtTotaal, Math.max(0, verkoop < 0 ? Math.min(-verkoop, eenm.groeiInleg || 0) : 0));
  stand.waarde = voorVerkoop - verkoop;
  stand.spaar = spaarStart + rente - spaarGebruikt;

  // Tax gain harvesting: blijft het resultaat onder het vrije resultaat, dan wordt extra winst tot die grens
  // gerealiseerd en direct teruggekocht. De waarde blijft gelijk, de aankoopprijs stijgt met de winst.
  // De belasting verandert niet (het valt binnen de vrijstelling); later betaal je over minder winst.
  const vrijTotaal = p.vrij * aantalPersonen(p);
  let geoogst = 0;
  if (p.harvest >= 1 && resultaat < vrijTotaal) {
    const ruimte = vrijTotaal - Math.max(0, resultaat);
    geoogst = Math.max(0, Math.min(ruimte, stand.waarde - stand.aankoopprijs));
    stand.aankoopprijs += geoogst;
    const oogstKosten = tk * 2 * geoogst; // verkopen en direct terugkopen kost ook transactiekosten
    stand.waarde -= oogstKosten;
    transactie += oogstKosten;
  }

  const benodigd = onttrekking - herbelegVast + pctUitgevoerd * (1 - herbelegDeel) - inleg + (p.uit ? belasting : 0) + kosten + transactieHandel - dividendGebruikt - spaarGebruikt;
  return {
    start, dividend, uitgekeerd: dividend - dividendGebruikt,
    // Verdeling van het dividend: eerst naar wat nodig is, de rest herbeleggen (of uitkeren); is het te weinig, dan extra verkopen.
    dividendVoorUitgaven: Math.min(dividend, Math.max(0, nodigVoorDividend)),
    dividendHerbelegd: p.herbeleg >= 1 ? dividend - Math.min(dividend, Math.max(0, nodigVoorDividend)) : 0,
    extraVerkoop: Math.max(0, verkoop), voorVerkoop, verkoop, winst, resultaat, belasting,
    belastingVoorKorting, korting, kortingToegepast: belastingVoorKorting - belasting,
    fondskosten: start * p.fonds / 100, kosten, transactie, aftrekbaar, geoogst, aankoopVooraf, aankoopNa: stand.aankoopprijs,
    verliesVooraf, verliesNa: stand.verlies,
    pctGewenst, pctUitgevoerd, opnieuwBelegd, vermogenVoor,
    spaarStart, rente, spaarGebruikt, spaarEind: stand.spaar,
    eind: stand.waarde, eindTotaal: stand.waarde + stand.spaar,
    tekort: Math.max(0, benodigd - verkoop),
  };
}

// Eén jaar in het huidige stelsel (forfait, met tegenbewijs).
// Kasstroom en vermogen van een stelsel waarin de belasting niet afhangt van wat je verkoopt (forfait en VAB):
// eerst is de belasting bekend, daarna volgt wat er moet worden onttrokken en wat er overblijft.
function kasstroom(p, start, rendement, onttrekking, inleg, spaar, eenm, belasting) {
  // De transactiekosten hangen af van wat er wordt verkocht en gekocht, en dat van de kosten: herhaal tot het bedrag niet meer verandert.
  const tk = (p.tk || 0) / 100;
  let transactie = 0, uit;
  for (let ronde = 0; ronde < (tk > 0 ? 30 : 1); ronde++) {
    uit = kasstroomRonde(p, start, rendement, onttrekking, inleg, spaar, eenm, belasting, transactie);
    const nieuw = tk * uit.verhandeld;
    if (Math.abs(nieuw - transactie) < 0.005) break;
    transactie = nieuw;
  }
  return { ...uit, transactie };
}

function kasstroomRonde(p, start, rendement, onttrekking, inleg, spaar, eenm, belasting, transactie) {
  const { pct = 0, herbelegVast = 0, herbelegDeel = 0, aflosSpaar = 0 } = eenm;
  const rente = spaar * p.rs / 100 - (eenm.renteMinder || 0);
  const spaarVrij = Math.max(0, spaar + rente - p.spaarMin); // het minimum blijft staan
  const aflosUitSpaar = Math.min(aflosSpaar, spaarVrij);
  const uitPortefeuille = p.uit ? belasting : 0;
  // Bij uitkeren verlaat het dividend dat niet nodig was de portefeuille.
  const dividend = start * p.dy / 100;
  const kosten = start * p.kosten / 100;
  const basisNodig = onttrekking - herbelegVast - inleg + uitPortefeuille + kosten + transactie - aflosUitSpaar; // herbelegd deel verlaat de portefeuille niet
  const vermogenVoor = start * (1 + rendement) + spaar + rente; // alles vóór de onttrekking (na rendement)
  const pctGewenst = pct * vermogenVoor;
  const beschikbaar = vermogenVoor - aflosUitSpaar;
  const echtOnttrokken = 1 - herbelegDeel;
  const pctUitgevoerd = pct > 0 ? Math.max(0, Math.min(pctGewenst, echtOnttrokken > 0 ? (beschikbaar - basisNodig) / echtOnttrokken : pctGewenst)) : 0;
  const opnieuwBelegd = herbelegVast + herbelegDeel * pctUitgevoerd; // geen belastingeffect bij deze stelsels
  const nodigVoorDividend = basisNodig + pctUitgevoerd * echtOnttrokken;
  const uitgekeerd = p.herbeleg >= 1 ? 0 : Math.max(0, dividend - Math.max(0, nodigVoorDividend));
  const dividendGebruikt = p.herbeleg >= 1 ? dividend : dividend - uitgekeerd;
  const restNodig = nodigVoorDividend - dividendGebruikt;
  const spaarRest = p.spaarEerst >= 1
    ? Math.min(Math.max(0, restNodig), spaarVrij - aflosUitSpaar)
    : Math.min(Math.max(0, restNodig - start * (1 + rendement - p.dy / 100)), spaarVrij - aflosUitSpaar); // anders alleen bij tekort
  const eind = Math.max(0, start * (1 + rendement) - (nodigVoorDividend - spaarRest) - uitgekeerd);
  const spaarGebruikt = spaarRest + aflosUitSpaar;
  const spaarEind = spaar + rente - spaarGebruikt;
  const verhandeld = Math.abs(restNodig - spaarRest) + 2 * opnieuwBelegd; // verkocht plus gekocht (direct teruggekocht telt dubbel)
  return { verhandeld, start, spaar, pctGewenst, pctUitgevoerd, opnieuwBelegd, vermogenVoor, rente, spaarGebruikt, spaarEind,
    eindTotaal: eind + spaarEind, dividend, fondskosten: start * p.fonds / 100, kosten, uitgekeerd, eind };
}

function jaarHuidig(p, start, rendement, onttrekking, inleg, g, box1, spaar, eenm = {}) {
  // Forfaitair rendement: spaargeld en beleggingen hebben elk een eigen percentage; het heffingsvrije vermogen
  // wordt naar verhouding over het totaal verdeeld.
  const rente = spaar * p.rs / 100 - (eenm.renteMinder || 0);
  const totaal = start + spaar;
  // Schulden boven de drempel verlagen de grondslag en het forfaitaire rendement (met een eigen forfaitpercentage).
  const schuldRente = p.renteNu;
  const schuldBoven = Math.max(0, p.schuldNu - p.sdr * aantalPersonen(p));
  // Rendementsgrondslag = bezittingen min aftrekbare schulden; daarvan gaat het heffingsvrije vermogen af (grondslag sparen en beleggen).
  // Het forfaitaire rendement telt voor het deel van de rendementsgrondslag dat boven het heffingsvrije vermogen uitkomt.
  const rendementsgrondslag = totaal - schuldBoven;
  const grondslag = Math.max(0, rendementsgrondslag - p.hvv * aantalPersonen(p));
  const forfaitRendement = start * p.f / 100 + spaar * p.fs / 100 - schuldBoven * p.fd / 100;
  const forfait = rendementsgrondslag > 0 ? Math.max(0, forfaitRendement) * grondslag / rendementsgrondslag : 0;
  const werkelijk = start * rendement + rente - schuldRente + (eenm.stroomGroei || 0); // tegenbewijs: werkelijk rendement na rente op schulden
  const box3Inkomen = Math.max(0, Math.min(forfait, werkelijk));
  const belastingVoorKorting = p.th / 100 * box3Inkomen;
  const korting = heffingskorting(p, g, box3Inkomen, box1);
  const belasting = Math.max(0, belastingVoorKorting - korting.rest); // brokerkosten zijn hier niet aftrekbaar
  return { ...kasstroom(p, start, rendement, onttrekking, inleg, spaar, eenm, belasting),
    totaal, schuldBoven, rendementsgrondslag, forfaitRendement, schuldRente, rente, grondslag, forfait, werkelijk, belasting, belastingVoorKorting, korting, kortingToegepast: belastingVoorKorting - belasting };
}

// Vermogensaanwasbelasting (VAB): elk jaar belasting over de toename van het vermogen, exclusief inleg en onttrekkingen.
// Toename = rendement op beleggingen (incl. dividend) plus rente op spaargeld, min brokerkosten. Een verlies wordt
// onbeperkt verrekend met winsten uit latere jaren.
function jaarVAB(p, start, rendement, onttrekking, inleg, g, box1, spaar, eenm = {}, verliesVooraf = 0, vast = null) {
  const rente = spaar * p.rs / 100 - (eenm.renteMinder || 0);
  const kostenBroker = start * p.kosten / 100;
  const toename = start * rendement + rente - kostenBroker - p.renteNu + (eenm.stroomGroei || 0); // rente op schulden is een kostenpost
  const vrijstelling = p.vabvrij * aantalPersonen(p);
  const naVerlies = Math.max(0, toename - verliesVooraf);
  const belastbaar = Math.max(0, naVerlies - vrijstelling);
  const verliesNa = toename < 0 ? verliesVooraf - toename : Math.max(0, verliesVooraf - toename);
  let belastingVoorKorting = p.vab / 100 * belastbaar;
  let korting = heffingskorting(p, g, belastbaar, box1);
  let belasting = Math.max(0, belastingVoorKorting - korting.rest);
  if (vast) { belastingVoorKorting = vast.belastingVoorKorting; korting = vast.korting; belasting = vast.belasting; } // vóór het ingangsjaar: huidig stelsel
  return { ...kasstroom(p, start, rendement, onttrekking, inleg, spaar, eenm, belasting),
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

// Vierde spoor: zonder box 3-belasting (referentie). Dat is het huidige stelsel met een tarief van 0%.
function simuleer(p, rendementen) {
  const pGeen = Object.create(p); // erft alles van p (ook aowNu, schuldNu en renteNu, die tijdens het rekenen worden gezet)
  pGeen.th = 0;
  const startjaar = p.startjaar || STARTJAAR;
  const stand = { waarde: p.V0, aankoopprijs: p.V0, verlies: 0, spaar: p.S0 };
  let waardeHuidig = p.V0;
  let spaarHuidig = p.S0;
  let waardeVab = p.V0;
  let spaarVab = p.S0;
  let verliesVab = 0;
  let schuldStand = p.D0; // voor alle stelsels gelijk
  let waardeGeen = p.V0;
  let spaarGeen = p.S0;

  const jarenNominaal = rendementen.map((rendement, i) => {
    const jaar = startjaar + i;
    const index = (1 + p.inf / 100) ** i;
    const binnen = (jaar, van, tot) => jaar >= van && (!(tot > 0) || jaar <= tot); // tot = 0 betekent: geen eindjaar
    p.aowNu = jaar >= startjaar + Math.max(0, Math.ceil(p.aow - p.leeftijd)); // AOW-leeftijd bereikt: ander box 1-tarief en andere kortingen
    const g = p.b1index >= 1 ? index : 1; // schaal voor schijfgrenzen en heffingskorting
    // Box 1 inkomen: meestijgend met inflatie (naar keuze) en vanaf het stopjaar nul, plus pensioen vanaf het pensioenjaar.
    const inflatieBox1 = p.b1inf >= 1 ? index : 1;
    const pensioen = p.aowNu ? p.pensA : (p.pens > 0 && jaar >= p.pstart ? p.pens : 0); // vanaf de AOW-leeftijd vervangt het AOW-pensioen het eerdere pensioen (0 = geen pensioen meer)
    const box1 = (p.b1stop > 0 && jaar >= p.b1stop ? 0 : p.b1 * inflatieBox1) + pensioen * inflatieBox1;
    const gewensteMaand = binnen(jaar, p.wms, p.wme) ? p.Wm * 12 * index : 0; // maandbedrag, per jaar twaalf keer
    const gewenstPeriodiek = (binnen(jaar, p.ws, p.we) ? p.W0 * index : 0) + gewensteMaand; // per jaar plus per maand
    // Vanaf de AOW-leeftijd telt het nettopensioen mee in de gewenste onttrekking: de beleggingen hoeven alleen het verschil te leveren.
    // Netto = box 1 inkomen min box 1 belasting, na de heffingskortingen, naar rato van het pensioen.
    // k is de heffingskorting van een stelsel: box 3 inkomen telt mee in de afbouw, dus het nettopensioen verschilt per stelsel.
    const heeftPensioen = p.aowNu && pensioen > 0 && box1 > 0;
    const nettoPensioen = k => heeftPensioen
      ? (box1 - box1Belasting(p, g, box1) + (k.actief ? k.gebruikt : 0)) * (pensioen * inflatieBox1) / box1 : 0;
    const nettoZonderBox3 = nettoPensioen(heffingskorting(p, g, 0, box1));
    // Vaste bedragen stijgen naar keuze mee met de inflatie; percentages niet, die volgen het vermogen.
    const vandaag = p.eenmalige.filter(e => e.jaar === jaar).map(e => ({ ...e, bedrag: (e.bedrag || 0) * (p.eoinf >= 1 ? index : 1) }));
    const eenmalig = vandaag.reduce((som, e) => som + (e.bedrag || 0), 0);    // vaste bedragen
    const eenmaligPct = vandaag.reduce((som, e) => som + (e.pct || 0), 0) + (binnen(jaar, p.ws, p.we) ? (p.Wp || 0) / 100 : 0);    // percentages van het totale vermogen (eenmalig plus jaarlijks)
    // Deel dat direct wordt herbelegd: vaste bedragen apart, bij percentages als gewogen gemiddelde.
    const herbelegVast = vandaag.reduce((som, e) => som + (e.bedrag || 0) * e.herbeleg, 0);
    const herbelegDeel = eenmaligPct > 0 ? vandaag.reduce((som, e) => som + (e.pct || 0) * e.herbeleg, 0) / eenmaligPct : 0; // het jaarlijkse percentage wordt niet herbelegd
    const eenm = { pct: eenmaligPct, herbelegVast, herbelegDeel };
    const gewenst = gewenstPeriodiek + eenmalig; // vóór aftrek van het nettopensioen, voor alle stelsels gelijk
    // De periodieke inleg (per jaar en per maand) stopt vanaf het jaar waarin de onttrekking begint; eenmalige inleg blijft staan.
    const stopInleg = Math.min(p.W0 > 0 || p.Wp > 0 ? p.ws : Infinity, p.Wm > 0 ? p.wms : Infinity);
    const inlegActief = jaar < stopInleg;
    const inflatieInleg = p.iinf >= 1 ? index : 1; // inleg en inkomsten laten meestijgen met inflatie (naar keuze)
    const inleg = (inlegActief && binnen(jaar, p.is, p.ie) ? p.I0 * inflatieInleg : 0) + p.eenmaligeInleg.filter(e => e.jaar === jaar).reduce((som, e) => som + e.bedrag, 0) * (p.eiinf >= 1 ? index : 1); // eenmalige inleg stijgt naar keuze mee met de inflatie
    const inkomsten = inlegActief && binnen(jaar, p.ks, p.ke) ? p.Km * 12 * inflatieInleg : 0; // maandbedrag, per jaar twaalf keer
    // Inleg en inkomsten zijn beide geld dat binnenkomt: ze verlagen wat je moet verkopen, of worden belegd als er overschot is.
    // Fondskosten worden in het fonds van het rendement afgetrokken: het rendement dat jij ontvangt is lager.
    const rendementNetto = rendement - p.fonds / 100;
    // De rente en de aflossing worden uit het vermogen betaald.
    const { maanden, ...lening } = schuldJaar(p, schuldStand, jaar);
    schuldStand = lening.schuldEind;
    p.schuldNu = lening.schuld;
    p.renteNu = lening.schuldRente;
    const { schuldRente } = lening;
    const instroom = inleg + inkomsten - schuldRente;
    // Maandbedragen renderen in dat jaar mee (inleg) of ontlopen een deel van het rendement (onttrekking): het extra bedrag aan het einde van het jaar.
    const factor = maandFactor(rendementNetto);
    const groeiInleg = inkomsten * (factor - 1), instroomBasis = instroom + groeiInleg - lening.aflossing; // wat aan het einde van het jaar in het vermogen gaat
    // Eén jaar van een stelsel, met het nettopensioen dat bij het box 3 inkomen van dat stelsel hoort. Meer box 3 inkomen geeft minder heffingskorting,
    // dus minder nettopensioen, een grotere onttrekking en (in het 2029-stelsel) meer winst. Daarom herhalen tot het nettopensioen niet meer verandert.
    // bereken krijgt de onttrekking uit het vermogen, de gegevens over eenmalige en maandelijkse bedragen en de instroom.
    const metPensioen = (spaar, bereken, metBox3 = true) => {
      const { groeiAflos, renteMinder } = gemisteOpbrengst(p, maanden, spaar, rendementNetto);
      let pensioenNetto = nettoZonderBox3, vorig = null;
      for (let ronde = 0; ; ronde++) {
        const pensioenGebruikt = Math.min(gewenstPeriodiek, pensioenNetto); // een overschot wordt niet belegd
        const rest = gewenstPeriodiek > 0 ? (gewenstPeriodiek - pensioenGebruikt) / gewenstPeriodiek : 1;
        const groeiOnttrek = gewensteMaand * rest * (factor - 1);
        const onttrekking = gewenst - pensioenGebruikt;
        const uit = bereken(onttrekking + groeiOnttrek, { ...eenm, aflosSpaar: lening.aflosSpaar, renteMinder, groeiInleg, stroomGroei: groeiInleg - groeiOnttrek - groeiAflos }, instroomBasis - groeiAflos);
        const volgend = metBox3 ? nettoPensioen(uit.korting) : pensioenNetto;
        if (Math.abs(volgend - pensioenNetto) < 0.005 || ronde >= 30) return { ...uit, pensioenNetto, pensioenGebruikt, onttrekking, groeiOnttrek, groeiAflos, renteMinder };
        // Schat met de laatste twee rondes waar het uitkomt (secantmethode); dat scheelt rondes. Lukt dat niet, dan gewoon de nieuwe waarde.
        const verschil = volgend - pensioenNetto;
        const helling = vorig ? (verschil - vorig.verschil) / (pensioenNetto - vorig.pensioenNetto) : -1;
        vorig = { pensioenNetto, verschil };
        pensioenNetto = helling < -0.5 && ronde < 10 ? Math.max(0, pensioenNetto - verschil / helling) : volgend;
      }
    };
    // Vóór 2029 geldt voor alle stelsels het huidige stelsel; vanaf 2029 beginnen het 2029-stelsel (met de waarde van dat moment als aankoopprijs) en de VAB.
    const voorRegeling = jaar < REGELINGSJAAR;
    if (jaar === REGELINGSJAAR && startjaar < REGELINGSJAAR) { stand.aankoopprijs = stand.waarde; stand.verlies = 0; verliesVab = 0; }
    const vooraf = { ...stand }; // jaar2029 werkt de stand bij; elke ronde begint bij het begin van het jaar
    const nieuw = metPensioen(stand.spaar, (uit, e, instroomRek) => {
      Object.assign(stand, vooraf);
      const vast = voorRegeling ? jaarHuidig(p, stand.waarde, rendementNetto, uit, instroomRek, g, box1, stand.spaar, e) : null;
      return jaar2029(p, stand, rendementNetto, uit, instroomRek, g, box1, e, vast);
    });
    const huidig = metPensioen(spaarHuidig, (uit, e, instroomRek) => jaarHuidig(p, waardeHuidig, rendementNetto, uit, instroomRek, g, box1, spaarHuidig, e));
    waardeHuidig = huidig.eind;
    spaarHuidig = huidig.spaarEind;
    const vab = metPensioen(spaarVab, (uit, e, instroomRek) => {
      const vast = voorRegeling ? jaarHuidig(p, waardeVab, rendementNetto, uit, instroomRek, g, box1, spaarVab, e) : null;
      return jaarVAB(p, waardeVab, rendementNetto, uit, instroomRek, g, box1, spaarVab, e, verliesVab, vast);
    });
    waardeVab = vab.eind;
    spaarVab = vab.spaarEind;
    verliesVab = vab.verliesNa;
    // Zonder box 3-belasting is er ook geen box 3 inkomen dat de heffingskortingen verlaagt.
    const geen = metPensioen(spaarGeen, (uit, e, instroomRek) => jaarHuidig(pGeen, waardeGeen, rendementNetto, uit, instroomRek, g, box1, spaarGeen, e), false);
    waardeGeen = geen.eind;
    spaarGeen = geen.spaarEind;
    // Extra onttrokken = deel van de gewenste onttrekking dat niet door dividend, inleg of inkomsten wordt gedekt.
    const extra = u => Math.max(0, u.onttrekking + u.pctUitgevoerd - u.opnieuwBelegd - instroom - u.dividend);
    const extraOnttrokken = extra(nieuw), extraOnttrokkenHuidig = extra(huidig), extraOnttrokkenVab = extra(vab), extraOnttrokkenGeen = extra(geen);
    return { jaar, voorRegeling, rendement, rendementNetto, gewenst, eenmalig, inleg, inkomsten, groeiInleg, ...lening, box1, extraOnttrokken, extraOnttrokkenHuidig, extraOnttrokkenVab, extraOnttrokkenGeen, nieuw, huidig, vab, geen };
  });

  // Met reële waarden delen we elk jaar door de inflatie tot dat jaar; totalen worden daarna uit die reële jaarbedragen opgeteld.
  const reeel = p.reeel >= 1;
  const jaren = reeel ? jarenNominaal.map((rij, i) => deflateer(rij, (1 + p.inf / 100) ** -i)) : jarenNominaal;
  const eindFactor = reeel && jaren.length ? (1 + p.inf / 100) ** -(jaren.length - 1) : 1; // eindstanden in prijzen van het laatste jaar
  const som = kies => jaren.reduce((totaal, rij) => totaal + kies(rij), 0);
  return {
    jaren,
    jarenNominaal,
    onttrokken2029: som(r => r.nieuw.onttrekking + r.nieuw.pctUitgevoerd),
    onttrokkenHuidig: som(r => r.huidig.onttrekking + r.huidig.pctUitgevoerd),
    opnieuwBelegd2029: som(r => r.nieuw.opnieuwBelegd),
    opnieuwBeleggdHuidig: som(r => r.huidig.opnieuwBelegd),
    ingelegd: som(r => r.inleg),
    inkomsten: som(r => r.inkomsten),
    schuldRente: som(r => r.schuldRente),
    aflossing: som(r => r.aflossing),
    restschuld: jaren.length ? jaren[jaren.length - 1].schuldEind : p.D0,
    geoogst: som(r => r.nieuw.geoogst),
    fondskosten2029: som(r => r.nieuw.fondskosten),
    fondskostenHuidig: som(r => r.huidig.fondskosten),
    kortingen2029: som(r => r.nieuw.kortingToegepast),
    kortingenHuidig: som(r => r.huidig.kortingToegepast),
    kosten2029: som(r => r.nieuw.kosten),
    transactie2029: som(r => r.nieuw.transactie),
    transactieHuidig: som(r => r.huidig.transactie),
    transactieVab: som(r => r.vab.transactie),
    kostenHuidig: som(r => r.huidig.kosten),
    extraOnttrokken: som(r => r.extraOnttrokken),
    extraOnttrokkenHuidig: som(r => r.extraOnttrokkenHuidig),
    dividend2029: som(r => r.nieuw.dividend),
    dividendHuidig: som(r => r.huidig.dividend),
    winst2029: som(r => r.nieuw.winst),
    uitgekeerd2029: som(r => r.nieuw.uitgekeerd),
    uitgekeerdHuidig: som(r => r.huidig.uitgekeerd),
    belasting2029: som(r => r.nieuw.belasting),
    belastingHuidig: som(r => r.huidig.belasting),
    renteTotaal2029: som(r => r.nieuw.rente),
    renteTotaalHuidig: som(r => r.huidig.rente),
    onttrokkenVab: som(r => r.vab.onttrekking + r.vab.pctUitgevoerd),
    opnieuwBeleggdVab: som(r => r.vab.opnieuwBelegd),
    fondskostenVab: som(r => r.vab.fondskosten),
    kortingenVab: som(r => r.vab.kortingToegepast),
    kostenVab: som(r => r.vab.kosten),
    extraOnttrokkenVab: som(r => r.extraOnttrokkenVab),
    dividendVab: som(r => r.vab.dividend),
    uitgekeerdVab: som(r => r.vab.uitgekeerd),
    belastingVab: som(r => r.vab.belasting),
    renteTotaalVab: som(r => r.vab.rente),
    onttrokkenGeen: som(r => r.geen.onttrekking + r.geen.pctUitgevoerd),
    opnieuwBeleggdGeen: som(r => r.geen.opnieuwBelegd),
    fondskostenGeen: som(r => r.geen.fondskosten),
    kortingenGeen: som(r => r.geen.kortingToegepast),
    kostenGeen: som(r => r.geen.kosten),
    transactieGeen: som(r => r.geen.transactie),
    extraOnttrokkenGeen: som(r => r.extraOnttrokkenGeen),
    dividendGeen: som(r => r.geen.dividend),
    uitgekeerdGeen: som(r => r.geen.uitgekeerd),
    belastingGeen: som(r => r.geen.belasting),
    renteTotaalGeen: som(r => r.geen.rente),
    eindGeen: (waardeGeen + spaarGeen) * eindFactor,
    eindVab: (waardeVab + spaarVab) * eindFactor,
    eind2029: (stand.waarde + stand.spaar) * eindFactor, // beleggingen plus spaargeld
    eindHuidig: (waardeHuidig + spaarHuidig) * eindFactor,
    latent: heffing2029(p, Math.max(0, stand.waarde - stand.aankoopprijs - stand.verlies)) * eindFactor,
  };
}
