// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Resultaten tonen: totalen, spreiding over simulaties, tabel per jaar, berekening, cache en herberekenen.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

function tabel(id, koppen, rijen) {
  const kop = koppen.map(k => `<th>${k}</th>`).join("");
  const inhoud = rijen.map(rij => "<tr>" + rij.map(cel => `<td>${cel}</td>`).join("") + "</tr>").join("");
  element(id).innerHTML = `<thead><tr>${kop}</tr></thead><tbody>${inhoud}</tbody>`;
}

const nadruk = tekst => `<span class="n">${tekst}</span>`;

// Percentage waarmee het 2029-stelsel afwijkt van het huidige stelsel, gekleurd.
// Bij vermogen is een plus gunstig (groen); bij belasting is een min gunstig, dus die kleuren zijn omgekeerd.
function verschilSpan(nieuw, huidig, laagIsGoed = false) {
  if (!huidig) return "n.v.t.";
  let deel = nieuw / huidig - 1;
  if (Math.abs(deel) < 0.00005) deel = 0; // geen "-0%"
  const goed = laagIsGoed ? deel < 0 : deel > 0;
  const klasse = deel === 0 ? "" : goed ? "pos" : "neg";
  return `<span class="${klasse}">${(deel > 0 ? "+" : "") + procent(deel)}</span>`;
}

// Bedrag gevolgd door dat verschil tussen haakjes.
const metVerschil = (bedrag, nieuw, huidig, laagIsGoed = false) => `${bedrag} <span class="erbij">(${verschilSpan(nieuw, huidig, laagIsGoed)})</span>`;

// Tabel met blokkoppen: elk element van rijen is een rij (lijst cellen) of { blok: "Titel" }.
function tabelBlokken(id, koppen, rijen) {
  const kop = koppen.map(k => `<th>${k}</th>`).join("");
  const inhoud = rijen.map(rij => rij.blok
    ? `<tr class="blok"><th colspan="${koppen.length}">${rij.blok}</th></tr>`
    : "<tr>" + rij.map(cel => `<td>${cel}</td>`).join("") + "</tr>").join("");
  element(id).innerHTML = `<thead><tr>${kop}</tr></thead><tbody>${inhoud}</tbody>`;
}

const totalenOpen = new Set(); // regels die openstaan in de tabel met totalen: "onttrokken", "kosten" en "belasting"

// Past de volledige tabel met totalen samen met de invoer op het scherm (zonder scrollen), dan staan alle regels er gewoon.
// Past dat niet, dan zijn de onderdelen in te klappen. volleHoogte = hoogte met alle regels, 0 zolang de tabel niet zichtbaar was.
let totalenInklapbaar = true, volleHoogte = 0;

const totalenPassen = () => volleHoogte > 0 && element("tot").getBoundingClientRect().top + window.scrollY + volleHoogte <= window.innerHeight;

function toonTotalen() {
  totalenInklapbaar = false;
  tekenTotalen();
  volleHoogte = element("tot").getBoundingClientRect().height;
  if (totalenPassen()) return;
  totalenInklapbaar = true;
  tekenTotalen();
}

// Na een andere schermgrootte, weergave of hoogte van de invoer: alleen opnieuw tekenen als de uitkomst anders wordt.
function controleerTotalen() {
  if (typeof uitkomst === "undefined" || !uitkomst || !element("tot").offsetHeight) return;
  if (!volleHoogte || totalenPassen() === totalenInklapbaar) toonTotalen();
}

// Totalen van de getoonde reeks.
function tekenTotalen() {
  tekenTotalentabel("tot", uitkomst, totalenInklapbaar);
  koppelUitklapknoppen("tot", totalenOpen, tekenTotalen);
}

// De knoppen in een tabel met totalen klappen de onderdelen van een regel in of uit. open: de regels die openstaan; teken: tekent de tabel opnieuw.
function koppelUitklapknoppen(tabelId, open, teken) {
  element(tabelId).querySelectorAll(".uitklapknop").forEach(knop => {
    knop.onclick = () => {
      const sleutel = knop.dataset.uitklap;
      if (!open.delete(sleutel)) open.add(sleutel);
      teken();
      element(tabelId).querySelector(`[data-uitklap="${sleutel}"]`).focus({ preventScroll: true });
    };
  });
}

// De uitkomst van de mediane simulatie, gemeten in één stelsel. Die simulatie wordt opnieuw doorgerekend, want van de simulaties zijn alleen de eindbedragen bewaard.
function mediaanUitkomst(p, spreiding, stelsel) {
  const nummer = vanStelsel(spreiding, stelsel).mediaanNummer;
  return uitCache(`m|${spreidingSleutel(p)}|${nummer}`, () => simuleer(p, maakSimulatieRendementen(p, nummer)));
}

// Dezelfde totalen voor de mediane simulatie: de simulatie met het middelste netto eindvermogen, gemeten in het eerste stelsel dat getoond wordt.
// Alle stelsels rekenen met de rendementen van die ene simulatie, zodat ze eerlijk te vergelijken zijn. leeg: tekst in plaats van de bedragen.
function toonMediaan(spreiding, leeg) {
  const [id, naam] = STELSELS.find(([stelsel]) => stelselsVan(invoer).has(stelsel));
  const u = leeg ? uitkomst : mediaanUitkomst(invoer, spreiding, id);
  tekenTotalentabel("mcTotalen", u, false);
  if (leeg) element("mcTotalen").querySelectorAll("td:not(:first-child)").forEach(cel => { cel.textContent = leeg; }); // zelfde regels, zodat er niets verspringt
  element("mcTotalen").dataset.exporttitel = `Totalen van de mediane simulatie (van ${simulatieTekst(invoer)})`;
  element("mediaantoelichting").textContent = heeftVastRendement(invoer) ? "Dit scenario rekent met een vast rendement. Dan is er geen mediane simulatie."
    : `De simulatie waarvan het netto eindvermogen (${naam}) precies in het midden ligt. Alle stelsels rekenen met de rendementen van die ene simulatie; het eindvermogen van de andere stelsels kan daardoor afwijken van hun eigen mediaan bij Eindvermogen.`;
}

// Tabel met totalen, geordend van inkomsten via uitgaven en belasting naar eindvermogen. inklapbaar: de onderdelen zijn in te klappen.
function tekenTotalentabel(tabelId, u, inklapbaar) {
  const st = stelselsVan(invoer);
  const kies = ([label, ...cellen]) => [label, ...cellen.filter((cel, i) => st.has(["2029", "huidig", "vab", "geen"][i]))];
  element(tabelId).classList.toggle("vierstelsels", st.size > 3);
  element(tabelId).classList.toggle("tweestelsels", st.size <= 2);
  const koppen = ["", ...[["2029", "2029-stelsel"], ["Huidig", "Huidig stelsel"], ["VAB", "Vermogensaanwasbelasting"], ["Geen", "Zonder belasting"]].map(([kort, lang]) => `<span title="${lang}">${kort}</span>`)];
  tabelBlokken(tabelId, kies(koppen), totalenRijen(u, st.has("huidig"), inklapbaar ? totalenOpen : null).map(rij => (rij.blok ? rij : kies(rij))));
}

// De regels van de tabel met totalen: { blok: "Titel" } of [naam, 2029, huidig, VAB, geen]. metH: met het verschil ten opzichte van het huidige stelsel.
// open: de regels waarvan de onderdelen openstaan, of null als alles er gewoon staat. metAflossing: ook de regels over het aflossen van de schuld.
function totalenRijen(u, metH, open, metAflossing = u.aflossing > 0) {
  const geen = "–";
  // Het verschil met het huidige stelsel staat achter het bedrag, of eronder bij vier stelsels op een smaller scherm (zie css/stijl.css).
  const mv = (bedrag, nieuw, huidig, laagIsGoed) => (metH ? `${bedrag} <span class="erbij">(${verschilSpan(nieuw, huidig, laagIsGoed)})</span>` : bedrag);
  // De tabel staat tussen de grafiek en de boxplot: korte namen, met de volledige omschrijving als je de muis erop houdt.
  const naam = (kort, lang) => `<span title="${lang}">${kort}</span>`;
  // Een regel met onderdelen heeft een knop als naam; de onderdelen staan er alleen onder als de regel openstaat.
  const uitklap = (sleutel, kort, lang) => !open ? naam(kort, lang) : `<button type="button" class="uitklapknop" data-uitklap="${sleutel}" aria-expanded="${open.has(sleutel)}" title="${lang}">${kort}</button>`;
  const onderdelen = (sleutel, rijen) => (!open || open.has(sleutel) ? rijen : []);
  // Eén cel per stelsel (2029, huidig, VAB, geen), met de uitkomsten van dat stelsel.
  const perStelsel = cel => [u.nieuw, u.huidig, u.vab, u.geen].map(cel);
  const bedragen = post => perStelsel(x => euroRond(x[post]));
  const gelijk = bedrag => Array(4).fill(euroRond(bedrag)); // voor alle stelsels hetzelfde
  const alleen2029 = bedrag => [euroRond(bedrag), geen, geen, geen];
  const metHuidig = post => perStelsel(x => (x === u.huidig ? euroRond(x[post]) : mv(euroRond(x[post]), x[post], u.huidig[post])));
  // De kosten staan samen op één regel; uitgeklapt volgen de onderdelen.
  const kosten = [
    ["fonds", "Fondskosten (uit het rendement, bij benadering)", x => x.fondskosten],
    ["schuldrente", "Rente op schulden (uit de portefeuille)", () => u.schuldRente],
    ["broker", "Brokerkosten (uit de portefeuille)", x => x.kosten],
    ["transacties", "Transactiekosten (uit de portefeuille)", x => x.transactie],
  ];
  const kostenTotaal = perStelsel(x => euroRond(telOp(kosten, ([, , bedrag]) => bedrag(x))));
  // Bij belasting is een lager bedrag gunstig; de percentages zijn ten opzichte van het huidige stelsel.
  const belasting = [mv(nadruk(euroRond(u.nieuw.belasting)), u.nieuw.belasting, u.huidig.belasting, true), euroRond(u.huidig.belasting),
    mv(euroRond(u.vab.belasting), u.vab.belasting, u.huidig.belasting, true), euroRond(u.geen.belasting)];
  return [
    { blok: "Inkomsten" },
    [naam("Inleg", "Inleg (onbelast)"), ...gelijk(u.inkomsten + u.ingelegd)],
    ["Dividend", ...bedragen("dividend")],
    [naam("Rente", "Rente op spaargeld (belast)"), ...bedragen("rente")],
    [naam("Winst", "Gerealiseerde winst door verkopen (belast)"), ...alleen2029(u.nieuw.winst)],
    [naam("Geoogst", "Winst geoogst en herbelegd (tax gain harvesting)"), ...alleen2029(u.nieuw.geoogst)],
    { blok: "Uitgaven" },
    [uitklap("onttrokken", "Onttrokken", "Totaal onttrokken"), ...bedragen("onttrokken")],
    ...onderdelen("onttrokken", [
      [naam("↳ boven dividend", "Waarvan extra onttrokken (boven dividend)"), ...bedragen("extraOnttrokken")],
      [naam("↳ herbelegd", "Waarvan direct herbelegd"), ...bedragen("opnieuwBelegd")],
    ]),
    [naam("Uitgekeerd", "Dividend uitgekeerd, niet herbelegd"), ...bedragen("uitgekeerd")],
    [uitklap("kosten", "Kosten", "Fondskosten, rente op schulden, brokerkosten en transactiekosten samen"), ...kostenTotaal],
    ...onderdelen("kosten", kosten.map(([kort, lang, bedrag]) => [naam(`↳ ${kort}`, lang), ...perStelsel(x => euroRond(bedrag(x)))])),
    ...(metAflossing ? [[naam("Aflossing", "Aflossing van de schuld (uit de portefeuille of spaargeld)"), ...gelijk(u.aflossing)]] : []),
    { blok: "Belasting" },
    [uitklap("belasting", "Totaal (vóór verkoop)", "Totaal betaalde belasting (na heffingskorting), zonder de uitgestelde belasting die je bij verkoop van de portefeuille nog betaalt"), ...belasting],
    ...onderdelen("belasting", [[naam("↳ heffingskortingen", "Heffingskortingen verrekend met box 3"), ...bedragen("kortingen")]]),
    [naam("Uitgesteld", "Nog te betalen belasting bij alles verkopen; niet meegeteld in het totaal"), euroRond(u.nieuw.latent), "€ 0", "€ 0", "€ 0"],
    { blok: "Eindvermogen" },
    [naam("Bruto", "Bruto eindvermogen"), ...metHuidig("eind")],
    [naam("Netto", "Netto eindvermogen (na uitgestelde belasting)"), ...metHuidig("netto")],
    ...(metAflossing ? [[naam("Restschuld", "Schuld die aan het einde nog openstaat; niet van het eindvermogen afgetrokken"), ...gelijk(u.restschuld)]] : []),
  ];
}

const tekstKans = aandeel => (aandeel * 100).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + "%";

// Vat de uitkomsten van de eerste aantal simulaties samen (getallen: zie BEWAARD in rekenkernen.js), per stelsel (nieuw, huidig, vab, geen):
// - belasting (betaald), belastingMetUitgesteld, bruto en netto (eindvermogen vóór en na uitgestelde belasting): elk met .mediaan,
//   .waarden = [10e, 50e, 90e, 25e, 75e percentiel] als getallen en .teksten = [laag, mediaan, hoog];
// - mediaanNummer: het nummer van de simulatie met het middelste netto eindvermogen;
// - kansBruto en kansNetto: het aandeel simulaties waarin het vermogen opraakt: aan het einde is er niet meer dan de bodem (zie bodemVan).
// Alleen het 2029-stelsel kent uitgestelde belasting; bij de andere stelsels is bruto gelijk aan netto.
function vatSpreidingSamen(getallen, aantal, bodem = null) {
  const reeks = (stelsel, post) => {
    const plek = BEWAARD.findIndex(([s, q]) => s === stelsel && q === post);
    return Float64Array.from({ length: aantal }, (_, i) => getallen[i * BEWAARD.length + plek]);
  };
  const verdeling = waardenVan => {
    const gesorteerd = waardenVan.slice().sort();
    const op = q => gesorteerd[Math.min(gesorteerd.length - 1, Math.floor(q * (gesorteerd.length - 1) + 0.5))];
    const waarden = [0.1, 0.5, 0.9, 0.25, 0.75].map(op); // de laatste twee (kwartielen) zijn voor de boxplots
    return { waarden, mediaan: waarden[1], teksten: waarden.slice(0, 3).map(euroRond) };
  };
  const kansOpLeeg = (waardenVan, stelsel) => {
    const grens = (bodem ? bodem[stelsel].eind : 0) + 0.5;
    const leeg = waardenVan.filter(w => w <= grens).length;
    return { kans: leeg / aantal, aantal: leeg, van: aantal };
  };
  const zonderUitgesteld = stelsel => {
    const belasting = verdeling(reeks(stelsel, "belasting")), eindReeks = reeks(stelsel, "eind"), eind = verdeling(eindReeks), kans = kansOpLeeg(eindReeks, stelsel);
    return { belasting, belastingMetUitgesteld: belasting, bruto: eind, netto: eind, kansBruto: kans, kansNetto: kans, mediaanNummer: eindReeks.indexOf(eind.mediaan) };
  };
  const betaald = reeks("nieuw", "belasting"), bruto = reeks("nieuw", "eind"), latent = reeks("nieuw", "latent"), netto = bruto.map((w, i) => w - latent[i]);
  return {
    nieuw: {
      belasting: verdeling(betaald), belastingMetUitgesteld: verdeling(betaald.map((w, i) => w + latent[i])),
      bruto: verdeling(bruto), netto: verdeling(netto), kansBruto: kansOpLeeg(bruto, "nieuw"), kansNetto: kansOpLeeg(netto, "nieuw"), mediaanNummer: netto.indexOf(verdeling(netto).mediaan),
    },
    huidig: zonderUitgesteld("huidig"), vab: zonderUitgesteld("vab"), geen: zonderUitgesteld("geen"),
  };
}

// Wat er per stelsel overblijft als de beleggingen op zijn. Het minimale spaargeld blijft altijd staan, met de rente die je er niet van opneemt.
// Daarom rekenen we door met alleen dat spaargeld: zonder beleggingen en zonder inleg. Een simulatie is geslaagd als er meer overblijft.
// Zonder minimaal spaargeld is de bodem € 0 (null).
function bodemVan(p) {
  if (!(p.spaarMin > 0)) return null;
  return simuleer({ ...p, V0: 0, S0: Math.min(p.S0, p.spaarMin), Km: 0, I0: 0, eenmaligeInleg: [] }, Array.from({ length: p.n }, () => 0));
}

// "4.000 simulaties", of zolang er nog wordt gerekend "de eerste 500 van 4.000 simulaties (voorlopig)".
function simulatieTekst(p) {
  const sims = p.sims.toLocaleString("nl-NL"), eerste = spreidingVan(p)?.aantal;
  return eerste ? `de eerste ${eerste.toLocaleString("nl-NL")} van ${sims} simulaties (voorlopig)` : `${sims} simulaties`;
}

// Kop boven de spreiding; in de simpele weergave staat alleen het eindvermogen naast de grafiek.
function zetSpreidingKop() {
  if (typeof invoer === "undefined" || !invoer || !invoer.sims) return;
  const aantal = invoer.sims.toLocaleString("nl-NL");
  element("spreidingkop").textContent = document.body.classList.contains("eenvoudig") ? "Eindvermogen" : `Spreiding over ${simulatieTekst(invoer)}`;
  element("spreidingtoelichting").textContent = element("eindtoelichting").textContent =
    `Spreiding over ${aantal} simulaties: boxplot met de mediaan (het getal boven de boxplot en de streep in het vak), het vak van het 25e tot 75e percentiel en de lijnen van het 10e tot 90e percentiel.`;
}

// Spreiding over alle simulaties in drie tabellen: belasting, eindvermogen en slagingskans, elk per stelsel.
// Zijn de simulaties nog niet doorgerekend, dan staan er puntjes in de tabellen en blijven de vorige boxplots staan (onder het vlak met de voortgang).
function toonSpreiding() {
  const spreiding = spreidingVan(invoer);
  const { nieuw = {}, huidig = {}, vab = {}, geen = {} } = spreiding || {}; // leeg zolang de simulaties nog lopen
  zetSpreidingKop();
  const st = stelselsVan(invoer);
  const vast = heeftVastRendement(invoer); // bij een vast rendement is er geen spreiding: geen boxplots en alleen streepjes in de tabellen
  ["mcgrafieken", "eindgrafiek"].forEach(id => { document.querySelector(`[data-staafgroep="${id}"]`).closest("p").hidden = vast; });
  if (vast) element("mcgrafieken").innerHTML = element("eindgrafiek").innerHTML = '<p class="zacht">Dit scenario rekent met een vast rendement. Dan is er geen spreiding en dus geen boxplot.</p>';
  else if (spreiding) tekenSpreidingTab(spreiding, st);
  const leeg = vast ? "–" : spreiding ? null : "…"; // geen getallen: vast rendement, of nog aan het rekenen
  toonMediaan(spreiding, leeg);
  const opt = (id, regel) => (st.has(id) ? [regel] : []); // rij alleen als het stelsel getoond wordt
  const hBel = st.has("huidig") ? huidig.belasting : null, hEind = st.has("huidig") ? huidig.netto : null; // referentie voor de percentages
  const koppen = ["", "Laag (10%)", "Mediaan", "Hoog (90%)"];
  // Per percentiel: bedrag gevolgd door het procentuele verschil met hetzelfde percentiel van het huidige stelsel.
  const rij = (label, bron, referentie, laagIsGoed = false) => leeg ? [label, leeg, leeg, leeg] :
    [label, ...bron.teksten.map((tekst, i) => (referentie ? `<span class="bedrag">${tekst}</span> <span class="erbij">(${verschilSpan(bron.waarden[i], referentie.waarden[i], laagIsGoed)})</span>` : tekst))];

  // Titels voor de export (Reddit-tabel): in de lege eerste cel van de kopregel, met het aantal simulaties.
  const aantalSims = simulatieTekst(invoer);
  element("mcBelasting").dataset.exporttitel = `Spreiding belasting over de hele periode (met ${aantalSims})`;
  element("mcVermogen").dataset.exporttitel = `Spreiding eindvermogen (met ${aantalSims})`;

  // Korte namen, zodat de tabellen naast de boxplots passen; de volledige omschrijving verschijnt als je de muis erop houdt.
  const naam = (kort, lang) => `<span title="${lang}">${kort}</span>`;

  // Belasting over de hele periode. Bruto = alleen de betaalde belasting; netto = inclusief de uitgestelde belasting op het eind.
  tabelBlokken("mcBelasting", koppen, [
    ...opt("2029", rij(naam("2029 bruto", "2029-stelsel bruto (betaald, zonder uitgestelde belasting)"), nieuw.belasting, hBel, true)),
    ...opt("2029", rij(naam("2029 netto", "2029-stelsel netto (inclusief uitgestelde belasting)"), nieuw.belastingMetUitgesteld, hBel, true)),
    ...opt("huidig", rij(naam("Huidig", "Huidig stelsel"), huidig.belasting)),
    ...opt("vab", rij(naam("VAB", "Vermogensaanwasbelasting"), vab.belasting, hBel, true)),
    ...opt("geen", rij(naam("Geen", "Zonder belasting"), geen.belasting, hBel, true)),
  ]);

  // Eindvermogen: 2029-stelsel bruto = vóór uitgestelde belasting, netto = erna.
  tabelBlokken("mcVermogen", koppen, [
    ...opt("2029", rij(naam("2029 bruto", "2029-stelsel bruto (vóór uitgestelde belasting)"), nieuw.bruto, hEind)),
    ...opt("2029", rij(naam("2029 netto", "2029-stelsel netto (na uitgestelde belasting)"), nieuw.netto, hEind)),
    ...opt("huidig", rij(naam("Huidig", "Huidig stelsel"), huidig.netto)),
    ...opt("vab", rij(naam("VAB", "Vermogensaanwasbelasting"), vab.netto, hEind)),
    ...opt("geen", rij(naam("Geen", "Zonder belasting"), geen.netto, hEind)),
  ]);

  // Slagingskans: aandeel simulaties waarin er aan het eind meer over is dan het minimale spaargeld (zonder minimum: meer dan € 0).
  const metMinimum = invoer.spaarMin > 0;
  element("kansKop").textContent = `Slagingskans (meer dan ${metMinimum ? "je minimale spaargeld" : "€ 0"} over)`;
  element("kansUitleg").hidden = !metMinimum;
  element("kansUitleg").textContent = metMinimum ? `Je minimale spaargeld (${euro(invoer.spaarMin)}) telt niet mee: dat blijft altijd staan. Een simulatie is geslaagd als er aan het eind meer over is dan dat spaargeld en de rente erop. Zijn je beleggingen en je andere spaargeld op, dan is hij niet geslaagd.` : "";
  // Achter de kans staat het verschil met het huidige stelsel in procentpunten.
  const kansVerschil = k => {
    if (k === huidig.kansNetto || !st.has("huidig")) return "";
    const d = huidig.kansNetto.kans - k.kans; // hogere slagingskans is beter
    const nul = Math.abs(d) < 0.00005;
    return ` (<span class="${nul ? "" : d > 0 ? "pos" : "neg"}">${(d > 0.00005 ? "+" : "") + (nul ? 0 : d * 100).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} procentpunt</span>)`;
  };
  const slaging = (label, k) => leeg ? [label, leeg, leeg] : [label, `<b>${tekstKans(1 - k.kans)}</b>${kansVerschil(k)}`,
    `<span class="zacht">${(k.van - k.aantal).toLocaleString("nl-NL")} van ${k.van.toLocaleString("nl-NL")}</span>`];
  tabelBlokken("mcKans", ["", "Slagingskans", "Simulaties"], [
    ...opt("2029", slaging(naam("2029 bruto", "2029-stelsel bruto (vóór uitgestelde belasting)"), nieuw.kansBruto)),
    ...opt("2029", slaging(naam("2029 netto", "2029-stelsel netto (na uitgestelde belasting)"), nieuw.kansNetto)),
    ...opt("huidig", slaging(naam("Huidig", "Huidig stelsel"), huidig.kansNetto)),
    ...opt("vab", slaging(naam("VAB", "Vermogensaanwasbelasting"), vab.kansNetto)),
    ...opt("geen", slaging(naam("Geen", "Zonder belasting"), geen.kansNetto)),
  ]);
}

function bewaarKolommen() {
  try { localStorage.setItem(KOLOMOPSLAG, JSON.stringify([...zichtbareKolommen])); } catch (e) { /* alleen in geheugen */ }
}

function tekenKolomkeuze() {
  element("kolomlijst").innerHTML = JAARKOLOMMEN.map(k =>
    `<label><input type="checkbox" data-kolom="${k.id}" ${zichtbareKolommen.has(k.id) ? "checked" : ""} ${k.vast ? "disabled" : ""}> ${k.kop}</label>`).join("");
}

// De tabel per jaar toont standaard alleen de eerste en laatste jaren; de regel ertussen klapt de rest uit.
const JAREN_ZICHTBAAR = 3;
let jarenOpen = false;

function voegTussenrijToe(kolommen) {
  const tabel = element("jaren"), rijen = [...tabel.tBodies[0].querySelectorAll("tr[data-rij]")];
  const tussen = rijen.slice(JAREN_ZICHTBAAR, -JAREN_ZICHTBAAR);
  const inklapbaar = tussen.length > 1; // voor één jaar is een extra regel zinloos
  tabel.classList.toggle("ingeklapt", inklapbaar && !jarenOpen);
  if (!inklapbaar) return;
  tussen.forEach(tr => tr.classList.add("tussen"));
  const rij = document.createElement("tr"), knop = document.createElement("button");
  rij.className = "tussenrij";
  const cel = rij.insertCell();
  cel.colSpan = kolommen;
  knop.type = "button";
  const zetTekst = () => {
    knop.textContent = `${jarenOpen ? "▾ Verberg" : "▸ Toon"} ${uitkomst.jaren[JAREN_ZICHTBAAR].jaar} t/m ${uitkomst.jaren[rijen.length - JAREN_ZICHTBAAR - 1].jaar} (${tussen.length} jaren)`;
    knop.setAttribute("aria-expanded", jarenOpen);
  };
  zetTekst();
  rij.onclick = () => {
    jarenOpen = !jarenOpen;
    tabel.classList.toggle("ingeklapt", !jarenOpen);
    zetTekst();
  };
  cel.append(knop);
  tussen[0].before(rij);
}

function toonJaren() {
  const st = stelselsVan(invoer);
  // Kolommen van een stelsel dat niet getoond wordt verdwijnen uit de tabel.
  const kolommenVan = {
    "2029": ["pensioenGebruikt", "pctUitgevoerd", "opnieuwBelegd", "extraOnttrokken", "korting", "belasting2029", "spaarEind", "vermogen2029"],
    huidig: ["pensioenHuidig", "belastingHuidig", "vermogenHuidig"],
    vab: ["pensioenVab", "vabToename", "belastingVab", "vermogenVab"],
    geen: ["vermogenGeen"],
  };
  const verborgen = new Set(STELSELS.flatMap(([id]) => (st.has(id) ? [] : kolommenVan[id])));
  const kolommen = JAARKOLOMMEN.filter(k => zichtbareKolommen.has(k.id) && !verborgen.has(k.id));
  element("kolomsamenvatting").textContent = `Kolommen kiezen (${kolommen.length} van ${JAARKOLOMMEN.length} zichtbaar)`;
  tabel("jaren", kolommen.map(k => k.kop), uitkomst.jaren.map(r => kolommen.map(k => k.waarde(r))));
  [...element("jaren").tBodies[0].rows].forEach((tr, i) => {
    tr.dataset.rij = i;
    tr.onclick = () => { gekozenRij = gekozenRij === i ? -1 : i; toonBerekening(); }; // nog een keer klikken sluit de berekening
  });
  voegTussenrijToe(kolommen.length);
  // Beginregel: de beginwaarden. Wat daar geen betekenis heeft, krijgt een streepje.
  const begin = element("jaren").tBodies[0].insertRow(0);
  begin.className = "beginrij";
  kolommen.forEach(k => {
    const cel = begin.insertCell();
    cel.textContent = k.id === "jaar" ? "Begin"
      : ["vermogen2029", "vermogenHuidig", "vermogenVab", "vermogenGeen"].includes(k.id) ? euro(invoer.V0 + invoer.S0)
      : k.id === "spaarEind" ? euro(invoer.S0) : "-";
  });
  // Slotregel: de waarde na het laatste jaar, na betaling van de uitgestelde belasting over de nog niet gerealiseerde winst.
  // Alleen het 2029-stelsel kent die belasting; bij de andere stelsels is het vermogen gelijk.
  const { nieuw, huidig, vab, geen } = uitkomst;
  const kopRij = element("jaren").tBodies[0].insertRow();
  kopRij.className = "slotkop";
  const slotKolommen = new Set(["jaar", "belasting2029", "belastingHuidig", "belastingVab", "vermogen2029", "vermogenHuidig", "vermogenVab", "vermogenGeen"]);
  kolommen.forEach(k => { const th = document.createElement("th"); th.textContent = slotKolommen.has(k.id) ? k.kop.replace(" (incl. spaargeld)", "") : ""; kopRij.appendChild(th); });
  const slot = element("jaren").tBodies[0].insertRow();
  slot.className = "slot";
  // De eerste cel loopt door over de lege kolommen ervoor, zodat de tekst op één regel past.
  const eersteBedrag = kolommen.findIndex(k => k.id !== "jaar" && slotKolommen.has(k.id));
  kolommen.forEach((k, i) => {
    if (eersteBedrag > 0 && i > 0 && i < eersteBedrag) return;
    const cel = slot.insertCell();
    if (eersteBedrag > 0 && i === 0) cel.colSpan = eersteBedrag;
    cel.textContent = k.id === "jaar" ? "Totale belasting en vermogen na uitgestelde belasting"
      : k.id === "belasting2029" ? `${euro(nieuw.belasting + nieuw.latent)} (incl. ${euro(nieuw.latent)} uitgesteld)`
      : k.id === "belastingHuidig" ? euro(huidig.belasting)
      : k.id === "belastingVab" ? euro(vab.belasting)
      : k.id === "vermogen2029" ? euro(nieuw.netto)
      : k.id === "vermogenHuidig" ? euro(huidig.eind)
      : k.id === "vermogenVab" ? euro(vab.eind)
      : k.id === "vermogenGeen" ? euro(geen.eind) : "";
  });
  toonBerekening(); // een geopende berekening blijft staan bij een nieuwe tabel
}

// Uitleg van box 1 en de heffingskorting in de berekening (alleen als er box 1 inkomen is ingevuld).
function kortingRegels(p, k, voor, na) {
  if (!k.actief) return [];
  return [
    `Box 1: inkomen ${euro(k.box1)}, belasting ${euro(k.box1Belasting)}${k.box1 === 0 ? " (geen box 1 inkomen: de hele korting blijft over voor box 3)" : ""}`,
    `Algemene heffingskorting${k.aow ? " (AOW-leeftijd)" : ""}: ${euro((k.aow ? p.ahkamax : p.ahkmax) * k.g)} − ${k.aow ? p.ahkaperc : p.ahkperc}%`
      + ` × max(0, box 1 + box 3 inkomen ${euro(k.verzamelinkomen)} − ${euro(p.ahkpunt * k.g)}) = ${euro(k.ahk)}`,
    ...(k.aow ? [
      `Ouderenkorting: ${euro(p.okmax * k.g)} − ${p.okperc}% × max(0, ${euro(k.verzamelinkomen)} − ${euro(p.okpunt * k.g)}) = ${euro(k.ouderen)}`,
      `Alleenstaandeouderenkorting: ${euro(k.alleenstaand)}${p.partner >= 1 ? " (niet met fiscaal partner)" : ""}`,
    ] : []),
    `  • gebruikt tegen de box 1-belasting: ${euro(k.gebruikt)}; over voor box 3: ${euro(k.rest)}`,
    `Belasting box 3 na heffingskorting: ${euro(voor)} − ${euro(voor - na)} = ${euro(na)}`,
  ];
}

// De berekening van het geselecteerde jaar staat in de tabel "Resultaten per jaar", direct onder de aangeklikte rij (één tegelijk).
function toonBerekening() {
  const tabel = element("jaren");
  [...tabel.tBodies[0].querySelectorAll("tr.berekeningsrij")].forEach(r => r.remove());
  [...tabel.tBodies[0].rows].forEach(tr => tr.classList.remove("sel"));
  if (gekozenRij < 0 || !uitkomst || gekozenRij >= uitkomst.jarenNominaal.length) return;
  const rij = tabel.tBodies[0].querySelector(`tr[data-rij="${gekozenRij}"]`);
  if (!rij) return;
  rij.classList.add("sel");
  const nieuweRij = document.createElement("tr");
  nieuweRij.className = "berekeningsrij";
  if (rij.classList.contains("tussen")) nieuweRij.classList.add("tussen"); // verdwijnt samen met het jaar bij het inklappen
  const cel = nieuweRij.insertCell();
  cel.colSpan = tabel.rows[0].cells.length;
  const pre = document.createElement("pre");
  pre.textContent = berekeningTekst();
  cel.appendChild(pre);
  rij.after(nieuweRij);
}

const alleenAls = (voorwaarde, ...regels) => (voorwaarde ? regels : []);

// Nettopensioen van een stelsel: box 3 inkomen verlaagt de heffingskortingen en daarmee het nettopensioen.
function pensioenRegel(stelsel, geen) {
  const lager = geen.pensioenNetto - stelsel.pensioenNetto;
  return alleenAls(stelsel.pensioenNetto > 0, `Nettopensioen: ${euro(stelsel.pensioenNetto)}`
    + (lager >= 0.5 ? ` (${euro(lager)} lager doordat box 3 inkomen de heffingskortingen verlaagt)` : "")
    + `, gebruikt voor de gewenste onttrekking: ${euro(stelsel.pensioenGebruikt)}`);
}

function berekeningKop(p, rij) {
  const { schuld, aflossing } = rij;
  const afgelost = [["per maand", rij.aflosMaand], ["extra", rij.aflosExtra], ["in één keer", rij.aflosIneens]]
    .filter(([, bedrag]) => bedrag > 0).map(([wat, bedrag]) => `${wat} ${euro(bedrag)}`).join(", ");
  return [
    `Jaar ${rij.jaar}`,
    ...alleenAls(p.reeel >= 1, "Deze berekening staat in nominale bedragen (de tabellen en grafieken tonen reële bedragen)."),
    ...alleenAls(rij.voorRegeling, `Vóór ${REGELINGSJAAR} geldt voor alle stelsels het huidige stelsel: de belasting hieronder is die van het huidige stelsel.`),
    ...alleenAls(schuld > 0, `Schuld: ${euro(schuld)} op 1 januari, rente ${euro(rij.schuldRente)}`
      + (aflossing > 0 ? `, afgelost ${euro(aflossing)}${afgelost ? ` (${afgelost})` : ""}` : "")
      + `, ${euro(rij.schuldEind)} op 31 december`),
  ];
}

function berekening2029(p, rij) {
  const { rendement, eenmalig, inleg, inkomsten, groeiInleg, schuld, schuldRente, aflossing, nieuw: n } = rij;
  const { onttrekking, pensioenGebruikt, begin } = n;
  const pctEind = n.pctGewenst - begin.pctGewenst, pctEindUitgevoerd = n.pctUitgevoerd - begin.pctUitgevoerd; // percentages aan het einde van het jaar
  const personen = aantalPersonen(p), vrij = p.vrij * personen;
  const groei = n.groeiOnttrek + n.groeiAflos - groeiInleg; // rendement over de maandbedragen
  const onttrokken = onttrekking + n.pctUitgevoerd;
  // Hoe de verkoop is opgebouwd: [teken en omschrijving, bedrag].
  const verkoop = [
    ...alleenAls(begin.verkocht > 0, [" − al verkocht op 1 januari ", begin.verkocht]),
    ...alleenAls(n.opnieuwBelegd, [" − direct herbelegd ", n.opnieuwBelegd]),
    [" − inleg ", inleg], [" − inkomsten ", inkomsten],
    ...alleenAls(groei, [`${groei > 0 ? " + " : " − "}rendement over maandbedragen `, Math.abs(groei)]),
    ...alleenAls(p.uit, [" + belasting ", n.belasting]),
    ...alleenAls(schuld > 0, [" + rente schulden ", schuldRente]),
    ...alleenAls(aflossing > 0, [" + aflossing ", aflossing]),
    [" + brokerkosten ", n.kosten], [" − dividend ", n.dividend],
    ...alleenAls(p.S0 > 0, [" − spaargeld ", n.spaarGebruikt]),
  ].map(([wat, bedrag]) => wat + euro(bedrag)).join("");
  const aftrek = p.aftrek >= 1 ? " en afgetrokken van het resultaat" : " (niet aftrekbaar)";
  return [
    "2029-stelsel",
    `Waarde 1 januari: ${euro(n.start)}`,
    ...beginRegel(begin, `. Winst op die verkoop: ${euro(begin.winst)}`),
    ...alleenAls(begin.pctGewenst > 0, `Onttrekking als percentage op 1 januari: vermogen ${euro(n.start + n.spaarStart)} × percentage = ${euro(begin.pctGewenst)} gewenst; uitgevoerd ${euro(begin.pctUitgevoerd)}`),
    `Na koers (totaal ${procent(rendement)} − fondskosten ${p.fonds}% − dividend ${p.dy}% = ${procent(rendement - p.fonds / 100 - p.dy / 100)}): ${euro(n.voorVerkoop)}`,
    `Dividend (zit in het totaalrendement): ${euro(begin.waarde)} × ${p.dy}% = ${euro(n.dividend)}`,
    `  • naar onttrekking en belasting: ${euro(n.dividendVoorUitgaven)}`,
    `  • herbelegd: ${euro(n.dividendHerbelegd)}`,
    "  • extra onttrokken: gewenste onttrekking "
      + (pensioenGebruikt > 0 ? `${euro(onttrokken + pensioenGebruikt)} − nettopensioen ${euro(pensioenGebruikt)} = onttrekking ` : "")
      + `${euro(onttrokken)} − inleg en inkomsten ${euro(inleg + inkomsten)}${schuld > 0 ? ` + rente schulden ${euro(schuldRente)}` : ""}`
      + ` − dividend ${euro(n.dividend)} = ${euro(n.extraOnttrokken)}`,
    `  • totaal verkocht (extra onttrekking${aflossing > 0 ? ", aflossing" : ""}${p.uit ? " en belasting" : ""}): ${euro(begin.verkocht + n.extraVerkoop)}`,
    ...alleenAls(n.uitgekeerd > 0, `Dividend dat niet nodig was en is uitgekeerd (buiten de portefeuille): ${euro(n.uitgekeerd)}`),
    ...alleenAls(pctEind > 0.005, `Onttrekking als percentage: totaal vermogen vóór de onttrekking ${euro(n.vermogenVoor)} × percentage = ${euro(pctEind)} gewenst; `
      + `uitgevoerd ${euro(pctEindUitgevoerd)} (belasting komt daar bovenop${pctEindUitgevoerd < pctEind - 1 ? "; er was niet genoeg, dus minder onttrokken" : ""})`),
    ...alleenAls(n.opnieuwBelegd > 0, `Direct herbelegd: ${euro(n.opnieuwBelegd)} van het onttrokken bedrag wordt verkocht en direct teruggekocht; `
      + `de winst daarover is belast en de aankoopprijs stijgt (nu ${euro(n.aankoopNa)})`),
    ...alleenAls(p.S0 > 0, `Spaargeld: ${euro(begin.spaar)} × ${p.rs}%${n.renteMinder > 0 ? ` − gemiste rente door maandelijks aflossen ${euro(n.renteMinder)}` : ""}`
      + ` = rente ${euro(n.rente)} (belast, zoals dividend). Uit spaargeld gebruikt: ${euro(n.spaarGebruikt)}; spaargeld aan het eind: ${euro(n.spaarEind)}`),
    `Verkoop: onttrekking ${euro(onttrokken)}${eenmalig || n.pctUitgevoerd ? ` (waarvan eenmalig of als percentage ${euro(eenmalig + n.pctUitgevoerd)})` : ""}`
      + `${verkoop} → ${euro(n.verkoop)}${n.verkoop < 0 ? " (negatief = aankoop)" : ""}`,
    `Aankoopprijs vooraf${begin.verkocht > 0 ? " (na de verkoop op 1 januari)" : ""}: ${euro(n.aankoopVooraf)}, daarna: ${euro(n.aankoopNa)}`,
    `Winst: ${n.verkoop > 0 ? `${euro(n.verkoop)} × (1 − ${euro(n.aankoopVooraf)} / ${euro(n.voorVerkoop)}) = ` : ""}${euro(n.winst - begin.winst)}${begin.verkocht > 0 ? `; samen met de winst van 1 januari ${euro(n.winst)}` : ""}`,
    `Brokerkosten: ${euro(n.start)} × ${p.kosten}% = ${euro(n.kosten)}, uit de portefeuille betaald${aftrek}`,
    ...alleenAls(p.tk > 0, `Transactiekosten: ${p.tk}% × (verkocht en gekocht, direct teruggekocht telt dubbel) = ${euro(n.transactie)}, uit de portefeuille betaald${aftrek}`),
    `Resultaat: dividend + rente + winst${schuld > 0 ? " − rente schulden" : ""}${p.aftrek >= 1 ? " − brokerkosten" : ""}${p.aftrek >= 1 && p.tk > 0 ? " − transactiekosten" : ""} = ${euro(n.resultaat)}`,
    ...alleenAls(p.harvest >= 1, `Tax gain harvesting: ruimte tot het vrije resultaat ${euro(vrij)}, geoogst en herbelegd: ${euro(n.geoogst)} (aankoopprijs na oogst ${euro(n.aankoopNa)})`),
    `Verrekenbaar verlies: ${euro(n.verliesVooraf)} vooraf, ${euro(n.verliesNa)} daarna`,
    `Belastbaar: max(0, ${euro(n.resultaat)} − ${euro(n.verliesVooraf)} − ${euro(vrij)}) = ${euro(Math.max(0, n.resultaat - n.verliesVooraf - vrij))}`,
    `Belasting box 3: ${p.t1}% tot ${euro(p.grens * personen)}, daarboven ${p.t2}% = ${euro(n.belastingVoorKorting)}`,
    ...kortingRegels(p, n.korting, n.belastingVoorKorting, n.belasting),
    ...pensioenRegel(n, rij.geen),
    ...alleenAls(n.tekort > 1, `Let op: vermogen is op, tekort ${euro(n.tekort)}`),
  ];
}

// Wat er op 1 januari is onttrokken; in alle stelsels dezelfde regel, met wat er daarna nog belegd is.
const beginRegel = (begin, winst = "") => alleenAls(begin.verkocht + begin.uitSpaar > 0,
  `Op 1 januari onttrokken: ${euro(begin.verkocht)} door verkoop${begin.uitSpaar > 0 ? ` en ${euro(begin.uitSpaar)} uit spaargeld` : ""}; daarna nog belegd ${euro(begin.waarde)}${winst}`);

function berekeningHuidig(p, rij) {
  const { rendement, schuld, huidig: h } = rij;
  const personen = aantalPersonen(p);
  const kosten = `min brokerkosten ${euro(h.kosten)}${p.tk > 0 ? ` en transactiekosten ${euro(h.transactie)}` : ""}`;
  return [
    "Huidig stelsel",
    `Waarde 1 januari: ${euro(h.start)}`,
    ...beginRegel(h.begin, " (voor de belasting telt de waarde vóór de onttrekking)"),
    ...alleenAls(schuld > 0,
      `Schulden: ${euro(schuld)} − drempel ${euro(p.sdr * personen)} = aftrekbaar ${euro(h.schuldBoven)}`,
      `Rendementsgrondslag: bezittingen ${euro(h.totaal)} − aftrekbare schulden ${euro(h.schuldBoven)} = ${euro(h.rendementsgrondslag)}`),
    `Grondslag sparen en beleggen: ${euro(h.rendementsgrondslag)} − heffingsvrij vermogen ${euro(p.hvv * personen)} = ${euro(h.grondslag)}`,
    `Forfaitair rendement: beleggingen ${euro(h.start)} × ${p.f}%${p.S0 > 0 ? ` + spaargeld ${euro(h.spaar)} × ${p.fs}%` : ""}`
      + `${schuld > 0 ? ` − aftrekbare schulden ${euro(h.schuldBoven)} × ${p.fd}%` : ""} = ${euro(h.forfaitRendement)}`,
    `Forfaitair box 3-inkomen: ${euro(Math.max(0, h.forfaitRendement))} × grondslag ${euro(h.grondslag)} / rendementsgrondslag ${euro(h.rendementsgrondslag)} = ${euro(h.forfait)}`,
    `Werkelijk (tegenbewijs): beleggingen ${euro(h.begin.waarde)} × totaalrendement ${procent(rendement)}${p.S0 > 0 ? ` + rente spaargeld ${euro(h.rente)}` : ""}`
      + `${schuld > 0 ? ` − rente schulden ${euro(h.schuldRente)}` : ""} = ${euro(h.werkelijk)}`,
    `Belasting box 3: ${p.th}% × max(0, laagste van beide) = ${euro(h.belastingVoorKorting)}`,
    ...kortingRegels(p, h.korting, h.belastingVoorKorting, h.belasting),
    ...pensioenRegel(h, rij.geen),
    `Eindwaarde: na totaalrendement, min onttrekking, plus inleg en inkomsten${p.uit ? ", min belasting" : ""}, ${kosten} (niet aftrekbaar) = ${euro(h.eind)}`,
  ];
}

function berekeningVab(p, rij) {
  const { rendement, schuld, schuldRente, vab: v } = rij;
  return [
    "VAB (vermogensaanwasbelasting)",
    ...beginRegel(v.begin),
    `Toename vermogen: beleggingen ${euro(v.begin.waarde)} × rendement ${procent(rendement - p.fonds / 100)} + rente ${euro(v.rente)}${schuld > 0 ? ` − rente schulden ${euro(schuldRente)}` : ""}`
      + ` − brokerkosten ${euro(v.kosten)} = ${euro(v.toename)} (exclusief inleg en onttrekkingen)`,
    `Verlies uit eerdere jaren: ${euro(v.verliesVooraf)}; toename na verlies: max(0, ${euro(v.toename)} − ${euro(v.verliesVooraf)}); `
      + `vrijstelling ${euro(v.vrijstelling)}; belastbaar: ${euro(v.belastbaar)}; verlies daarna: ${euro(v.verliesNa)}`,
    `Belasting: ${p.vab}% × ${euro(v.belastbaar)} = ${euro(v.belastingVoorKorting)}`,
    ...kortingRegels(p, v.korting, v.belastingVoorKorting, v.belasting),
    ...pensioenRegel(v, rij.geen),
    `Eindwaarde beleggingen: ${euro(v.eind)}${v.spaarEind > 0 || p.S0 > 0 ? `, spaargeld ${euro(v.spaarEind)}` : ""}`,
  ];
}

function berekeningGeen(p, { geen: g }) {
  const kosten = `min brokerkosten ${euro(g.kosten)}${p.tk > 0 ? ` en transactiekosten ${euro(g.transactie)}` : ""}`;
  return [
    "Zonder belasting",
    `Waarde 1 januari: ${euro(g.start)}`,
    ...beginRegel(g.begin),
    `Geen box 3-belasting. Eindwaarde: na totaalrendement, min onttrekking, plus inleg en inkomsten, ${kosten} = ${euro(g.eind)}`,
  ];
}

// De berekening van het gekozen jaar: een kop en daarna de stelsels die in dit scenario getoond worden. De bedragen blijven nominaal.
function berekeningTekst() {
  const rij = uitkomst.jarenNominaal[gekozenRij], st = stelselsVan(invoer);
  const perStelsel = { "2029": berekening2029, huidig: berekeningHuidig, vab: berekeningVab, geen: berekeningGeen };
  return [berekeningKop, ...STELSELS.filter(([id]) => st.has(id)).map(([id]) => perStelsel[id])]
    .map(blok => blok(invoer, rij).join("\n")).join("\n\n");
}

const maandSig = () => (koersData ? "k" : "") + maanden.length + ":" + maanden.reduce((som, r, i) => som + r * (i + 1), 0).toFixed(9);

function uitCache(sleutel, bereken) {
  if (!rekenCache.has(sleutel)) {
    if (rekenCache.size > 300) rekenCache.clear();
    rekenCache.set(sleutel, bereken());
  }
  return rekenCache.get(sleutel);
}

const uitkomstVan = p => uitCache(`u|${maandSig()}|${zaad}|${JSON.stringify(p)}`, () => simuleer(p, maakRendementen(p, p.reeks)));

const spreidingSleutel = p => {
  const { reeks, bron, vastRend, ...rest } = p; // de gekozen reeks heeft geen invloed op de extra simulaties
  const verdeling = bron === "normaal" || bron === "student";
  rest.simBron = verdeling ? bron : (heeftData() ? "historisch" : "vast:" + vastRend);
  return `s|${maandSig()}|${simulatieZaad}|${JSON.stringify(rest)}`;
};
// De spreiding: uit de cache, anders een voorlopig resultaat (met .aantal), of null als er nog niets is (zie rekenSimulaties).
function spreidingVan(p) {
  const sleutel = spreidingSleutel(p);
  return rekenCache.get(sleutel) || halfKlaar.get(sleutel)?.voorlopig || null;
}
const spreidingOntbreekt = p => !heeftVastRendement(p) && !rekenCache.has(spreidingSleutel(p)); // bij een vast rendement zijn er geen simulaties nodig

// De simulaties worden in stukken doorgerekend, zo mogelijk op meerdere processorkernen (zie rekenkernen.js).
// Elke nieuwe berekening of tabbladwissel verhoogt rekenRonde; een oudere ronde stopt dan vanzelf.
// Wat al is doorgerekend blijft in halfKlaar staan, zodat een volgende ronde daar verdergaat: getallen (zie BEWAARD),
// af (welke simulaties klaar zijn), aantal (hoeveel) en voorlopig (de spreiding over de eerste simulaties).
let rekenRonde = 0;
const halfKlaar = new Map();
const STUKGROOTTE = 50; // simulaties per stuk
const TUSSENSTANDEN = [500, 5000]; // na zoveel simulaties staat er een voorlopig resultaat, als het minstens twee keer zoveel worden

// Vlak over de boxplots met de voortgang; zonder aantal wordt het verborgen. Bij een voorlopig resultaat is het klein, zodat de boxplots te zien zijn.
function toonVoortgang(id, gedaan = null, totaal = 1, voorlopig = false) {
  if (id === "mcbezig") toonVoortgang("eindbezig", gedaan, totaal, voorlopig); // de boxplot naast de grafiek hoort bij dezelfde simulaties
  const vlak = element(id), bezig = gedaan !== null;
  vlak.hidden = !bezig;
  vlak.parentNode.classList.toggle("bezig", bezig);
  const grafieken = vlak.parentNode.querySelector(".grafieken").id;
  document.querySelector(`[data-staafgroep="${grafieken}"]`).disabled = bezig; // geen verouderde boxplots exporteren
  if (!bezig) return;
  vlak.classList.toggle("klein", voorlopig);
  vlak.querySelector("b").textContent = voorlopig ? "Voorlopig" : "Simulaties worden doorgerekend…";
  vlak.querySelector("progress").value = gedaan / totaal;
  const deel = `${Math.floor(gedaan / totaal * 100)}%`;
  vlak.querySelector(".aantal").textContent = voorlopig && id === "eindbezig" ? deel // smal vak: alleen het percentage
    : `${gedaan.toLocaleString("nl-NL")} van ${totaal.toLocaleString("nl-NL")} (${deel})`;
}

function stopSimulaties() {
  rekenRonde++;
  toonVoortgang("mcbezig");
  toonVoortgang("vgbezig");
}

function halfKlaarVoor(sleutel, p) {
  if (!halfKlaar.has(sleutel)) {
    halfKlaar.set(sleutel, { getallen: new Float64Array(p.sims * BEWAARD.length), af: new Uint8Array(p.sims), aantal: 0, voorlopig: null });
  }
  return halfKlaar.get(sleutel);
}

// De stukken van de eerste tot simulaties die nog niet zijn doorgerekend.
function openStukken({ p, half }, tot) {
  const stukken = [];
  const bewaar = (getallen, van) => {
    half.getallen.set(getallen, van * BEWAARD.length);
    for (let i = van; i < van + getallen.length / BEWAARD.length; i++) if (!half.af[i]) { half.af[i] = 1; half.aantal++; }
  };
  for (let van = 0; van < tot; van += STUKGROOTTE) {
    const einde = Math.min(tot, van + STUKGROOTTE), open = half.af.subarray(van, einde).indexOf(0);
    if (open >= 0) stukken.push({ p, van: van + open, tot: einde, bewaar });
  }
  return stukken;
}

// Rekent de ontbrekende spreidingen voor deze invoer door. tussenstand() volgt zodra er voor alle invoer een voorlopig resultaat is, klaar() aan het einde.
async function rekenSimulaties(lijst, vlak, tussenstand, klaar) {
  stopSimulaties();
  const ronde = rekenRonde;
  const taken = new Map(lijst.filter(spreidingOntbreekt).map(p => [spreidingSleutel(p), p])); // gelijke invoer maar één keer
  if (!taken.size) return;
  for (const sleutel of halfKlaar.keys()) if (halfKlaar.size > 6 && !taken.has(sleutel)) halfKlaar.delete(sleutel); // het geheugen niet laten vollopen
  const werk = [...taken].map(([sleutel, p]) => ({ sleutel, p, half: halfKlaarVoor(sleutel, p) }));
  const totaal = telOp(werk, w => w.p.sims);
  const meld = () => { if (ronde === rekenRonde) toonVoortgang(vlak, telOp(werk, w => w.half.aantal), totaal, werk.every(w => w.half.voorlopig)); };
  const verouderd = () => werk.some(w => spreidingSleutel(w.p) !== w.sleutel); // data of zaad is intussen gewijzigd
  meld();
  await new Promise(verder => requestAnimationFrame(() => setTimeout(verder, 0))); // eerst het tabblad en de grafiek op het scherm
  // Eerst alle scenario's tot de eerste tussenstand, dan verder: zo is er snel iets te zien.
  for (const stand of [...TUSSENSTANDEN, Infinity]) {
    const doel = w => (stand * 2 <= w.p.sims ? stand : w.p.sims);
    await verdeelOverKernen(werk.flatMap(w => openStukken(w, doel(w))), () => ronde === rekenRonde && !verouderd(), meld);
    if (ronde !== rekenRonde) return;
    if (verouderd()) return klaar(); // opnieuw beginnen
    werk.forEach(w => {
      if (doel(w) === w.p.sims) uitCache(w.sleutel, () => vatSpreidingSamen(w.half.getallen, w.p.sims, bodemVan(w.p)));
      else if (!(w.half.voorlopig?.aantal >= stand)) w.half.voorlopig = { ...vatSpreidingSamen(w.half.getallen, stand, bodemVan(w.p)), aantal: stand };
    });
    if (werk.every(w => doel(w) === w.p.sims)) break;
    tussenstand();
    meld();
  }
  werk.forEach(w => halfKlaar.delete(w.sleutel));
  stopSimulaties();
  klaar();
}

function toonWaardeontwikkeling() {
  tekenGrafiek([{ index: actief, naam: tabbladen[actief]?.naam || "Scenario", V0: invoer.V0 + invoer.S0, u: uitkomst }],
    { grafiek: "grafiek2", legenda: "legenda2" }, stelselsVan(invoer));
}

// De grafiek en de boxplots opnieuw tekenen op de huidige breedte, zonder opnieuw te rekenen.
function hertekenScenario() {
  if (typeof uitkomst === "undefined" || !uitkomst || !kanRekenen() || !element("sim").offsetParent) return;
  toonSpreiding();
  toonWaardeontwikkeling();
}

function herbereken() {
  invoer = leesInvoer();
  toonVastRendement();
  element("modelmelding").textContent = kanRekenen() ? "" : GEEN_DATA;
  // De uitkomst van de zoekopdracht naar de maximale onttrekking hoort bij de vorige invoer.
  element("mcMax").innerHTML = "";
  element("maxPensioen").hidden = true;
  element("maxStatus").textContent = "";
  if (!kanRekenen()) {
    stopSimulaties();
    ["tot", "mcBelasting", "mcVermogen", "mcKans", "mcTotalen", "jaren", "mcgrafieken", "eindgrafiek", "grafiek2", "legenda2"].forEach(id => (element(id).innerHTML = ""));
    return;
  }
  element("reeelmelding").textContent = invoer.reeel >= 1 ? `Alle bedragen in de tabellen en grafieken zijn reële waarden: gecorrigeerd voor ${invoer.inf}% inflatie per jaar, in prijzen van ${invoer.startjaar}.` : "";
  uitkomst = uitkomstVan(invoer);
  gekozenRij = Math.min(gekozenRij, invoer.n - 1);
  toonTotalen();
  toonSpreiding();
  toonWaardeontwikkeling();
  toonJaren();
  if (!element("sim").hidden) rekenSimulaties([invoer], "mcbezig", toonSpreiding, toonSpreidingOfReken); // op een ander tabblad pas zodra je terugkomt
}

// Na het doorrekenen: de tabellen en boxplots invullen. De rest van het tabblad blijft zoals het is.
function toonSpreidingOfReken() {
  toonSpreiding();
  if (spreidingOntbreekt(invoer)) rekenSimulaties([invoer], "mcbezig", toonSpreiding, toonSpreidingOfReken);
}

// De invoer met één vast bedrag per jaar in plaats van de ingevulde bedragen en percentages; een kolom met 0 (gestopt of een pauze) blijft 0.
const metJaarbedrag = (p, bedrag) => ({ ...p, W0: bedrag, Wp: 0, wjStappen: p.wjStappen.map(s => ({ jaar: s.jaar, bedrag: s.bedrag > 0 || s.pct > 0 ? bedrag : 0, pct: 0 })) });

// Welk deel van een onttrekking per jaar (bedrag) is nettopensioen? Per periode (vóór en vanaf de AOW-leeftijd) het gemiddelde
// per jaar, in prijzen van het startjaar. Het nettopensioen hangt via de heffingskortingen af van het box 3 inkomen en dus van de rendementen;
// daarom het gemiddelde over een aantal simulaties. Geeft [{ van, tot, pensioen }], of een lege lijst als er geen pensioen is.
const PENSIOENSIMULATIES = 100;
function pensioenPerPeriode(p, id, bedrag) {
  if (!(bedrag > 0) || !(p.pensA > 0)) return [];
  const q = metJaarbedrag(p, bedrag), aantal = p.ahkaan >= 1 ? Math.min(PENSIOENSIMULATIES, p.sims) : 1;
  const jaren = Array.from({ length: p.n }, (_, i) => ({ jaar: p.startjaar + i, pensioen: 0 }));
  for (let nummer = 0; nummer < aantal; nummer++) {
    simuleer(q, maakSimulatieRendementen(q, nummer)).jarenNominaal.forEach((rij, i) => {
      const index = (1 + p.inf / 100) ** i, { periodiek } = onttrekkingInJaar(q, rij.jaar, index);
      // Is er ook een onttrekking per maand, dan telt het pensioen naar verhouding voor beide.
      if (periodiek > 0) jaren[i].pensioen += vanStelsel(rij, id).pensioenGebruikt * bedrag / periodiek / aantal;
    });
  }
  const perioden = [];
  jaren.filter(({ jaar }) => kolomInJaar(jaarKolommen(q), jaar).bedrag > 0).forEach(({ jaar, pensioen }) => {
    const met = pensioen >= 0.5, laatste = perioden[perioden.length - 1];
    if (laatste?.met === met && laatste.tot === jaar - 1) { laatste.tot = jaar; laatste.lijst.push(pensioen); }
    else perioden.push({ met, van: jaar, tot: jaar, lijst: [pensioen] });
  });
  if (!perioden.some(({ met }) => met)) return [];
  return perioden.map(({ van, tot, lijst }) => ({ van, tot, pensioen: Math.min(bedrag, Math.round(telOp(lijst, x => x) / lijst.length / 100) * 100) }));
}

// Zoekt per stelsel de hoogste jaarlijkse onttrekking (in stappen van € 100) waarbij het eindvermogen in minstens
// het gekozen aandeel van de simulaties boven € 0 blijft. Elke onttrekking gebruikt dezelfde simulaties (zelfde trekkingen).
// Een simulatie die bij een bedrag op € 0 uitkomt, doet dat ook bij elk hoger bedrag. Per simulatie onthouden we daarom het hoogste bedrag
// dat goed ging en het laagste dat misging, en rekenen we alleen door wat nog niet vaststaat. Eerst schatten met een deel van de simulaties,
// dan met alle simulaties iets boven de schatting beginnen: daaronder staat de uitkomst van de meeste simulaties al vast.
// Geeft per stelsel { bedrag, kans, ofMeer, perioden (zie pensioenPerPeriode) }; bedrag is null als het ook zonder onttrekking niet haalbaar is.
// melding(aantal) toont de voortgang. Geeft null als mag() onderweg false wordt.
const MAXSTAP = 100, MAXPLAFOND = 100000000, SCHATTING = 500;
async function zoekMaxOnttrekking(p, doel, st, mag, melding) {
  const { sims } = p;
  const metingen = STELSELS.filter(([id]) => st.has(id)).map(([id]) => {
    const post = id === "2029" ? "nieuw" : id; // 2029-stelsel: bruto, vóór uitgestelde belasting
    return { id, post, plek: BEWAARD.findIndex(([stelsel, wat]) => stelsel === post && wat === "eind"),
      goed: new Float64Array(sims).fill(-1), mis: new Float64Array(sims).fill(Infinity) };
  });
  let geprobeerd = 0;
  // Is de slagingskans bij onttrekking w hoog genoeg, gemeten over de eerste aantal simulaties?
  const haalbaar = async (meting, w, aantal) => {
    melding(++geprobeerd);
    const open = [];
    for (let i = 0; i < aantal; i++) if (meting.goed[i] < w && meting.mis[i] > w) open.push(i);
    const q = metJaarbedrag(p, w), bodem = bodemVan(q), stukken = []; // dezelfde bodem als bij de slagingskans
    for (let van = 0; van < open.length; van += STUKGROOTTE) {
      const nummers = open.slice(van, van + STUKGROOTTE);
      const bewaar = (getallen, begin) => {
        for (let k = 0; k < getallen.length / BEWAARD.length; k++) {
          const i = nummers[begin + k];
          metingen.forEach(m => { // één simulatie rekent alle stelsels door
            if (getallen[k * BEWAARD.length + m.plek] - (bodem ? bodem[m.post].eind : 0) <= 0.5) m.mis[i] = Math.min(m.mis[i], w);
            else m.goed[i] = Math.max(m.goed[i], w);
          });
        }
      };
      stukken.push({ p: q, van: 0, tot: nummers.length, nummers, bewaar });
    }
    await verdeelOverKernen(stukken, mag, () => {});
    return fouten(meting, w, aantal) <= Math.floor((1 - doel) * aantal + 1e-9);
  };
  const fouten = (meting, w, aantal) => meting.mis.subarray(0, aantal).filter(grens => grens <= w).length;
  // Vanaf begin omhoog tot het misgaat, daarna halveren tot de marge (een deel van het bedrag, minstens één stap). ofMeer: ook het hoogste geprobeerde bedrag gaat goed.
  const zoek = async (meting, aantal, begin, groei, marge = 0) => {
    let laag = 0, hoog = begin;
    while (mag() && await haalbaar(meting, hoog, aantal)) {
      laag = hoog;
      hoog = Math.ceil(hoog * groei / MAXSTAP) * MAXSTAP;
      if (hoog > MAXPLAFOND) return { bedrag: laag, ofMeer: true };
    }
    while (mag() && hoog - laag > Math.max(MAXSTAP, hoog * marge)) {
      const midden = Math.floor((laag + hoog) / 2 / MAXSTAP) * MAXSTAP;
      if (await haalbaar(meting, midden, aantal)) laag = midden; else hoog = midden;
    }
    return { bedrag: laag > 0 || await haalbaar(meting, 0, aantal) ? laag : null, ofMeer: false };
  };
  const deel = Math.min(SCHATTING, sims);
  // Beginnen bij zo'n 5 tot 10% van het vermogen: meestal net te veel, zodat er daarna weinig simulaties overblijven.
  const start = MAXSTAP * 2 ** Math.max(0, Math.ceil(Math.log2(Math.max(1, (p.V0 + p.S0) * 0.05) / MAXSTAP)));
  for (const meting of metingen) meting.schatting = await zoek(meting, deel, start, 2, deel < sims ? 0.01 : 0);
  // Het hoogste bedrag eerst: wat daar goed gaat, staat voor de andere stelsels ook vast als hun eigen bedrag lager is.
  const uit = {};
  for (const meting of [...metingen].sort((a, b) => b.schatting.bedrag - a.schatting.bedrag)) {
    const { bedrag, ofMeer } = meting.schatting;
    const begin = ofMeer ? bedrag : Math.ceil((bedrag || 0) * 1.05 / MAXSTAP + 1) * MAXSTAP;
    const gevonden = deel === sims ? meting.schatting : await zoek(meting, sims, begin, ofMeer ? 2 : 1.1);
    uit[meting.id] = { ...gevonden, kans: 1 - fouten(meting, gevonden.bedrag, sims) / sims };
    if (mag()) uit[meting.id].perioden = pensioenPerPeriode(p, meting.id, gevonden.bedrag);
    await adempauze();
  }
  return mag() ? uit : null;
}

async function berekenMaxOnttrekking() {
  const p = invoer;
  const knop = element("maxBereken");
  const status = element("maxStatus");
  const doel = Math.min(100, Math.max(1, +element("maxKans").value || 95)) / 100;
  knop.disabled = true;
  try {
    const st = stelselsVan(p), sleutel = spreidingSleutel(p);
    const uitkomsten = await zoekMaxOnttrekking(p, doel, st, () => spreidingSleutel(invoer) === sleutel, n => { status.textContent = `Bezig… (${n} bedragen geprobeerd)`; });
    if (!uitkomsten) { status.textContent = "Gestopt: de invoer is gewijzigd."; return; }
    // Met pensioen staan onder elk stelsel de perioden, met het deel uit pensioen en het deel uit de portefeuille.
    const metPensioen = Object.values(uitkomsten).some(({ perioden }) => perioden.length);
    const kolommen = ([naam, bedrag, kans], pensioen = "", portefeuille = "") => (metPensioen ? [naam, bedrag, pensioen, portefeuille, kans] : [naam, bedrag, kans]);
    element("maxPensioen").hidden = !metPensioen;
    tabelBlokken("mcMax", kolommen(["", "Maximale netto onttrekking", "Slagingskans daarbij"], "Waarvan nettopensioen", "Waarvan uit portefeuille"), STELSELS.filter(([id]) => st.has(id)).flatMap(([id, naam]) => {
      const { bedrag, ofMeer, kans, perioden } = uitkomsten[id];
      if (bedrag === null) return [kolommen([naam, "Niet haalbaar", `Ook zonder onttrekking is de slagingskans lager dan ${tekstKans(doel)}`])];
      return [kolommen([naam, `<b>${euro(bedrag)}</b>${ofMeer ? " of meer" : ""} per jaar (netto)`, tekstKans(kans)]),
        ...perioden.map(({ van, tot, pensioen }) => kolommen([`↳ ${van === tot ? van : `${van} t/m ${tot}`}`, "", ""], euro(pensioen), euro(bedrag - pensioen)))];
    }));
    status.textContent = `Klaar: ${p.sims.toLocaleString("nl-NL")} simulaties, gewenste slagingskans ${tekstKans(doel)}.`;
  } finally {
    knop.disabled = false;
  }
}

// Vergelijken: dezelfde berekening voor alle tabbladen die meedoen, met de stelsels die hier zijn gekozen.
async function berekenMaxOnttrekkingVergelijking() {
  const knop = element("vMaxBereken");
  const status = element("vMaxStatus");
  const doel = Math.min(100, Math.max(1, +element("vMaxKans").value || 95)) / 100;
  const zichtbaar = tabbladen.filter(tab => tab.inVergelijking !== false);
  if (!zichtbaar.length) { status.textContent = "Vink minstens één scenario aan om te vergelijken."; return; }
  knop.disabled = true;
  try {
    const rijen = [], begin = vergelijkSleutel();
    for (let k = 0; k < zichtbaar.length; k++) {
      vulVelden(zichtbaar[k]);
      const p = leesInvoer();
      const sleutel = spreidingSleutel(p); // verandert ook bij andere data of nieuwe simulaties
      const perStelsel = await zoekMaxOnttrekking(p, doel, gekozenStelsels, () => vergelijkSleutel() === begin && spreidingSleutel(p) === sleutel,
        n => { status.textContent = `Bezig met scenario ${k + 1} van ${zichtbaar.length}… (${n} bedragen geprobeerd)`; });
      if (!perStelsel) { status.textContent = "Gestopt: de invoer is gewijzigd."; return; }
      rijen.push({ naam: zichtbaar[k].naam, perStelsel });
    }
    vergelijkMaxDoel = doel;
    toonMaxVergelijking(rijen);
    status.textContent = `Klaar: ${zichtbaar.length} scenario's, gewenste slagingskans ${tekstKans(doel)}.`;
    vergelijkMaxSleutel = vergelijkSleutel();
  } finally {
    knop.disabled = false;
  }
}
// Dezelfde opbouw als de resultatentabel: per tabblad één kolom per stelsel, de slagingskans tussen haakjes.
// De rijen komen onder de rijen van de resultatentabel (#vt) te staan zodra de maximale onttrekking is berekend.
let vergelijkMaxData = null;
function toonMaxVergelijking(tabs) {
  vergelijkMaxData = tabs;
  voegMaxRijenToe();
  lijnTabellenUit();
}
function voegMaxRijenToe() {
  const tabel = element("vt");
  tabel.querySelectorAll("tr.maxuitkomst").forEach(tr => tr.remove());
  const tbody = tabel.querySelector("tbody");
  if (!vergelijkMaxData || !tbody) return;
  const tabs = vergelijkMaxData;
  const systemen = STELSELS.filter(([id]) => gekozenStelsels.has(id));
  if (!tabs.every(x => systemen.every(([id]) => x.perStelsel[id]))) return;
  const kopStelsels = tabs.map(() => systemen.map(([, naam], k) => `<th${k === 0 ? ' class="scheid"' : ""}>${naam}</th>`).join("")).join("");
  const tekst = ({ bedrag, ofMeer, kans }) => (bedrag === null ? "Niet haalbaar" : `${euro(bedrag)}${ofMeer ? " of meer" : ""} <span class="erbij">(${tekstKans(kans)})</span>`);
  // Het pensioen verschilt per periode; hier staat de laatste periode (bij Scenario's staan ze allemaal).
  const deel = kies => ({ bedrag, perioden = [] }) => {
    if (bedrag === null) return "–";
    const laatste = perioden[perioden.length - 1];
    return laatste ? `${euro(kies(bedrag, laatste.pensioen))} <span class="erbij">(vanaf ${laatste.van})</span>` : euro(kies(bedrag, 0));
  };
  const metPensioen = tabs.some(x => systemen.some(([id]) => x.perStelsel[id].perioden?.length));
  const rij = (label, tekst) => `<tr class="maxuitkomst"><td>${label}</td>${tabs.map(x => systemen.map(([id], k) => `<td${k === 0 ? ' class="scheid"' : ""}>${tekst(x.perStelsel[id])}</td>`).join("")).join("")}</tr>`;
  tbody.insertAdjacentHTML("beforeend",
    `<tr class="blok maxuitkomst"><th>Maximale netto onttrekking per jaar (slagingskans ${tekstKans(vergelijkMaxDoel)})</th>${kopStelsels}</tr>` +
    rij("Per jaar, netto", tekst)
    + (metPensioen ? rij("↳ waarvan nettopensioen", deel((bedrag, pensioen) => pensioen)) + rij("↳ waarvan uit portefeuille", deel((bedrag, pensioen) => bedrag - pensioen)) : ""));
}
// De uitkomst hoort bij de invoer van de tabbladen, de gekozen stelsels en de set simulaties; bij een wijziging verdwijnt hij.
let vergelijkMaxSleutel = null, vergelijkMaxDoel = 0.95;
const vergelijkSleutel = () => JSON.stringify([tabbladen, [...gekozenStelsels], simulatieZaad]);
function wisVergelijkMax() {
  if (vergelijkMaxSleutel === vergelijkSleutel()) return;
  vergelijkMaxSleutel = null;
  vergelijkMaxData = null;
  element("vMaxStatus").textContent = "";
}
