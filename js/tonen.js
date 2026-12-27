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
const metVerschil = (bedrag, nieuw, huidig, laagIsGoed = false) => `${bedrag} (${verschilSpan(nieuw, huidig, laagIsGoed)})`;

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

// Totalen van de getoonde reeks, geordend van inkomsten via uitgaven en belasting naar eindvermogen.
function tekenTotalen() {
  const u = uitkomst;
  const geen = "–";
  const st = stelselsVan(invoer), metH = st.has("huidig");
  // Het verschil met het huidige stelsel staat achter het bedrag, of eronder bij vier stelsels op een smaller scherm (zie css/stijl.css).
  const mv = (bedrag, nieuw, huidig, laagIsGoed) => (metH ? `${bedrag} <span class="erbij">(${verschilSpan(nieuw, huidig, laagIsGoed)})</span>` : bedrag);
  element("tot").classList.toggle("vierstelsels", st.size > 3);
  // De tabel staat tussen de grafiek en de boxplot: korte namen, met de volledige omschrijving als je de muis erop houdt.
  const naam = (kort, lang) => `<span title="${lang}">${kort}</span>`;
  const kies = rij => (rij.blok ? rij : [rij[0], ...[1, 2, 3, 4].filter(i => st.has(["2029", "huidig", "vab", "geen"][i - 1])).map(i => rij[i])]);
  // Een regel met onderdelen heeft een knop als naam; de onderdelen staan er alleen onder als de regel openstaat.
  const uitklap = (sleutel, kort, lang) => !totalenInklapbaar ? naam(kort, lang) : `<button type="button" class="uitklapknop" data-uitklap="${sleutel}" aria-expanded="${totalenOpen.has(sleutel)}" title="${lang}">${kort}</button>`;
  const onderdelen = (sleutel, rijen) => (!totalenInklapbaar || totalenOpen.has(sleutel) ? rijen : []);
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
  const koppen = ["", naam("2029", "2029-stelsel"), naam("Huidig", "Huidig stelsel"), naam("VAB", "Vermogensaanwasbelasting"), naam("Geen", "Zonder belasting")];
  tabelBlokken("tot", kies(koppen), [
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
    ...(u.aflossing > 0 ? [[naam("Aflossing", "Aflossing van de schuld (uit de portefeuille of spaargeld)"), ...gelijk(u.aflossing)]] : []),
    { blok: "Belasting" },
    [uitklap("belasting", "Totaal", "Totaal belasting (na heffingskorting)"), ...belasting],
    ...onderdelen("belasting", [[naam("↳ heffingskortingen", "Heffingskortingen verrekend met box 3"), ...bedragen("kortingen")]]),
    { blok: "Eindvermogen" },
    [naam("Bruto", "Bruto eindvermogen"), ...metHuidig("eind")],
    [naam("Uitgesteld", "Nog te betalen belasting bij alles verkopen"), euroRond(u.nieuw.latent), "€ 0", "€ 0", "€ 0"],
    [naam("Netto", "Netto eindvermogen (na uitgestelde belasting)"), ...metHuidig("netto")],
    ...(u.aflossing > 0 ? [[naam("Restschuld", "Schuld die aan het einde nog openstaat; niet van het eindvermogen afgetrokken"), ...gelijk(u.restschuld)]] : []),
  ].map(kies));
  element("tot").querySelectorAll(".uitklapknop").forEach(knop => {
    knop.onclick = () => {
      const sleutel = knop.dataset.uitklap;
      if (!totalenOpen.delete(sleutel)) totalenOpen.add(sleutel);
      tekenTotalen();
      element("tot").querySelector(`[data-uitklap="${sleutel}"]`).focus({ preventScroll: true });
    };
  });
}

const tekstKans = aandeel => (aandeel * 100).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + "%";

// Eén simulatie met een willekeurige trekking uit de hele dataset. Alleen de eindgetallen worden bewaard, niet alle jaren.
function simulatieUitkomst(p, nummer) {
  const { nieuw, huidig, vab, geen } = simuleer(p, maakSimulatieRendementen(p, nummer));
  const kort = ({ belasting, eind, netto }) => ({ belasting, eind, netto });
  return { nieuw: { ...kort(nieuw), latent: nieuw.latent }, huidig: kort(huidig), vab: kort(vab), geen: kort(geen) };
}

// Vat de uitkomsten van alle simulaties samen, per stelsel (nieuw, huidig, vab, geen):
// - belasting (betaald), belastingMetUitgesteld, bruto en netto (eindvermogen vóór en na uitgestelde belasting): elk met .mediaan,
//   .waarden = [10e, 50e, 90e, 25e, 75e percentiel] als getallen en .teksten = [laag, mediaan, hoog];
// - kansBruto en kansNetto: het aandeel simulaties waarin het eindvermogen (inclusief spaargeld) op € 0 of minder uitkomt.
// Alleen het 2029-stelsel kent uitgestelde belasting; bij de andere stelsels is bruto gelijk aan netto.
function vatSpreidingSamen(uitkomsten) {
  const verdeling = kies => {
    const gesorteerd = uitkomsten.map(kies).sort((a, b) => a - b);
    const op = q => gesorteerd[Math.min(gesorteerd.length - 1, Math.floor(q * (gesorteerd.length - 1) + 0.5))];
    const waarden = [0.1, 0.5, 0.9, 0.25, 0.75].map(op); // de laatste twee (kwartielen) zijn voor de boxplots
    return { waarden, mediaan: waarden[1], teksten: waarden.slice(0, 3).map(euroRond) };
  };
  const kansOpNul = kies => {
    const aantal = uitkomsten.filter(u => kies(u) <= 0.5).length;
    return { kans: aantal / uitkomsten.length, aantal, van: uitkomsten.length };
  };
  const zonderUitgesteld = stelsel => {
    const belasting = verdeling(u => u[stelsel].belasting), eind = verdeling(u => u[stelsel].eind), kans = kansOpNul(u => u[stelsel].eind);
    return { belasting, belastingMetUitgesteld: belasting, bruto: eind, netto: eind, kansBruto: kans, kansNetto: kans };
  };
  return {
    nieuw: {
      belasting: verdeling(u => u.nieuw.belasting), belastingMetUitgesteld: verdeling(u => u.nieuw.belasting + u.nieuw.latent),
      bruto: verdeling(u => u.nieuw.eind), netto: verdeling(u => u.nieuw.netto),
      kansBruto: kansOpNul(u => u.nieuw.eind), kansNetto: kansOpNul(u => u.nieuw.netto),
    },
    huidig: zonderUitgesteld("huidig"), vab: zonderUitgesteld("vab"), geen: zonderUitgesteld("geen"),
  };
}

// Kop boven de spreiding; in de simpele weergave staat alleen het eindvermogen naast de grafiek.
function zetSpreidingKop() {
  if (typeof invoer === "undefined" || !invoer || !invoer.sims) return;
  const aantal = invoer.sims.toLocaleString("nl-NL");
  element("spreidingkop").textContent = document.body.classList.contains("eenvoudig") ? "Eindvermogen" : `Spreiding over ${aantal} simulaties`;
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
  const opt = (id, regel) => (st.has(id) ? [regel] : []); // rij alleen als het stelsel getoond wordt
  const hBel = st.has("huidig") ? huidig.belasting : null, hEind = st.has("huidig") ? huidig.netto : null; // referentie voor de percentages
  const koppen = ["", "Laag (10%)", "Mediaan", "Hoog (90%)"];
  // Per percentiel: bedrag gevolgd door het procentuele verschil met hetzelfde percentiel van het huidige stelsel.
  const rij = (label, bron, referentie, laagIsGoed = false) => leeg ? [label, leeg, leeg, leeg] :
    [label, ...bron.teksten.map((tekst, i) => (referentie ? metVerschil(tekst, bron.waarden[i], referentie.waarden[i], laagIsGoed) : tekst))];

  // Titels voor de export (Reddit-tabel): in de lege eerste cel van de kopregel, met het aantal simulaties.
  const aantalSims = invoer.sims.toLocaleString("nl-NL");
  element("mcBelasting").dataset.exporttitel = `Spreiding belasting over de hele periode (met ${aantalSims} simulaties)`;
  element("mcVermogen").dataset.exporttitel = `Spreiding eindvermogen (met ${aantalSims} simulaties)`;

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

  // Slagingskans: aandeel simulaties met meer dan € 0 over aan het eind.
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
  const { onttrekking, pensioenGebruikt } = n;
  const personen = aantalPersonen(p), vrij = p.vrij * personen;
  const groei = n.groeiOnttrek + n.groeiAflos - groeiInleg; // rendement over de maandbedragen
  const onttrokken = onttrekking + n.pctUitgevoerd;
  // Hoe de verkoop is opgebouwd: [teken en omschrijving, bedrag].
  const verkoop = [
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
    `Na koers (totaal ${procent(rendement)} − fondskosten ${p.fonds}% − dividend ${p.dy}% = ${procent(rendement - p.fonds / 100 - p.dy / 100)}): ${euro(n.voorVerkoop)}`,
    `Dividend (zit in het totaalrendement): ${euro(n.start)} × ${p.dy}% = ${euro(n.dividend)}`,
    `  • naar onttrekking en belasting: ${euro(n.dividendVoorUitgaven)}`,
    `  • herbelegd: ${euro(n.dividendHerbelegd)}`,
    "  • extra onttrokken: gewenste onttrekking "
      + (pensioenGebruikt > 0 ? `${euro(onttrokken + pensioenGebruikt)} − nettopensioen ${euro(pensioenGebruikt)} = onttrekking ` : "")
      + `${euro(onttrokken)} − inleg en inkomsten ${euro(inleg + inkomsten)}${schuld > 0 ? ` + rente schulden ${euro(schuldRente)}` : ""}`
      + ` − dividend ${euro(n.dividend)} = ${euro(n.extraOnttrokken)}`,
    `  • totaal verkocht (extra onttrekking${aflossing > 0 ? ", aflossing" : ""}${p.uit ? " en belasting" : ""}): ${euro(n.extraVerkoop)}`,
    ...alleenAls(n.uitgekeerd > 0, `Dividend dat niet nodig was en is uitgekeerd (buiten de portefeuille): ${euro(n.uitgekeerd)}`),
    ...alleenAls(n.pctGewenst > 0, `Onttrekking als percentage: totaal vermogen vóór de onttrekking ${euro(n.vermogenVoor)} × percentage = ${euro(n.pctGewenst)} gewenst; `
      + `uitgevoerd ${euro(n.pctUitgevoerd)} (belasting komt daar bovenop${n.pctUitgevoerd < n.pctGewenst - 1 ? "; er was niet genoeg, dus minder onttrokken" : ""})`),
    ...alleenAls(n.opnieuwBelegd > 0, `Direct herbelegd: ${euro(n.opnieuwBelegd)} van het onttrokken bedrag wordt verkocht en direct teruggekocht; `
      + `de winst daarover is belast en de aankoopprijs stijgt (nu ${euro(n.aankoopNa)})`),
    ...alleenAls(p.S0 > 0, `Spaargeld: ${euro(n.spaarStart)} × ${p.rs}%${n.renteMinder > 0 ? ` − gemiste rente door maandelijks aflossen ${euro(n.renteMinder)}` : ""}`
      + ` = rente ${euro(n.rente)} (belast, zoals dividend). Uit spaargeld gebruikt: ${euro(n.spaarGebruikt)}; spaargeld aan het eind: ${euro(n.spaarEind)}`),
    `Verkoop: onttrekking ${euro(onttrokken)}${eenmalig || n.pctUitgevoerd ? ` (waarvan eenmalig of als percentage ${euro(eenmalig + n.pctUitgevoerd)})` : ""}`
      + `${verkoop} → ${euro(n.verkoop)}${n.verkoop < 0 ? " (negatief = aankoop)" : ""}`,
    `Aankoopprijs vooraf: ${euro(n.aankoopVooraf)}, daarna: ${euro(n.aankoopNa)}`,
    `Winst: ${n.verkoop > 0 ? `${euro(n.verkoop)} × (1 − ${euro(n.aankoopVooraf)} / ${euro(n.voorVerkoop)}) = ` : ""}${euro(n.winst)}`,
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

function berekeningHuidig(p, rij) {
  const { rendement, schuld, huidig: h } = rij;
  const personen = aantalPersonen(p);
  const kosten = `min brokerkosten ${euro(h.kosten)}${p.tk > 0 ? ` en transactiekosten ${euro(h.transactie)}` : ""}`;
  return [
    "Huidig stelsel",
    `Waarde 1 januari: ${euro(h.start)}`,
    ...alleenAls(schuld > 0,
      `Schulden: ${euro(schuld)} − drempel ${euro(p.sdr * personen)} = aftrekbaar ${euro(h.schuldBoven)}`,
      `Rendementsgrondslag: bezittingen ${euro(h.totaal)} − aftrekbare schulden ${euro(h.schuldBoven)} = ${euro(h.rendementsgrondslag)}`),
    `Grondslag sparen en beleggen: ${euro(h.rendementsgrondslag)} − heffingsvrij vermogen ${euro(p.hvv * personen)} = ${euro(h.grondslag)}`,
    `Forfaitair rendement: beleggingen ${euro(h.start)} × ${p.f}%${p.S0 > 0 ? ` + spaargeld ${euro(h.spaar)} × ${p.fs}%` : ""}`
      + `${schuld > 0 ? ` − aftrekbare schulden ${euro(h.schuldBoven)} × ${p.fd}%` : ""} = ${euro(h.forfaitRendement)}`,
    `Forfaitair box 3-inkomen: ${euro(Math.max(0, h.forfaitRendement))} × grondslag ${euro(h.grondslag)} / rendementsgrondslag ${euro(h.rendementsgrondslag)} = ${euro(h.forfait)}`,
    `Werkelijk (tegenbewijs): beleggingen ${euro(h.start)} × totaalrendement ${procent(rendement)}${p.S0 > 0 ? ` + rente spaargeld ${euro(h.rente)}` : ""}`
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
    `Toename vermogen: beleggingen ${euro(v.start)} × rendement ${procent(rendement - p.fonds / 100)} + rente ${euro(v.rente)}${schuld > 0 ? ` − rente schulden ${euro(schuldRente)}` : ""}`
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
// De spreiding uit de cache, of null als de simulaties nog niet zijn doorgerekend (zie rekenSimulaties).
const spreidingVan = p => rekenCache.get(spreidingSleutel(p)) || null;
const spreidingOntbreekt = p => !heeftVastRendement(p) && !spreidingVan(p); // bij een vast rendement zijn er geen simulaties nodig

// De simulaties worden in korte stukjes doorgerekend, zodat de pagina intussen reageert en de voortgang toont.
// Elke nieuwe berekening of tabbladwissel verhoogt rekenRonde; een oudere ronde stopt dan vanzelf.
// Wat al is doorgerekend blijft in halfKlaar staan, zodat een volgende ronde daar verdergaat.
let rekenRonde = 0;
const halfKlaar = new Map();
const REKENSTUK = 40; // milliseconden rekenen per stukje

// Vlak over de boxplots met de voortgang; zonder aantal wordt het verborgen.
function toonVoortgang(id, gedaan = null, totaal = 1) {
  if (id === "mcbezig") toonVoortgang("eindbezig", gedaan, totaal); // de boxplot naast de grafiek hoort bij dezelfde simulaties
  const vlak = element(id), bezig = gedaan !== null;
  vlak.hidden = !bezig;
  vlak.parentNode.classList.toggle("bezig", bezig);
  const grafieken = vlak.parentNode.querySelector(".grafieken").id;
  document.querySelector(`[data-staafgroep="${grafieken}"]`).disabled = bezig; // geen verouderde boxplots exporteren
  if (!bezig) return;
  vlak.querySelector("progress").value = gedaan / totaal;
  vlak.querySelector(".aantal").textContent = `${gedaan.toLocaleString("nl-NL")} van ${totaal.toLocaleString("nl-NL")} (${Math.floor(gedaan / totaal * 100)}%)`;
}

function stopSimulaties() {
  rekenRonde++;
  toonVoortgang("mcbezig");
  toonVoortgang("vgbezig");
}

// Rekent de ontbrekende spreidingen voor deze invoer door en roept daarna klaar() aan.
async function rekenSimulaties(lijst, vlak, klaar) {
  stopSimulaties();
  const ronde = rekenRonde;
  const taken = new Map(lijst.filter(spreidingOntbreekt).map(p => [spreidingSleutel(p), p])); // gelijke invoer maar één keer
  if (!taken.size) return;
  if (halfKlaar.size > 20) halfKlaar.clear();
  taken.forEach((p, sleutel) => { if (!halfKlaar.has(sleutel)) halfKlaar.set(sleutel, []); });
  const werk = [...taken].map(([sleutel, p]) => ({ sleutel, p, uitkomsten: halfKlaar.get(sleutel) }));
  const totaal = werk.reduce((som, w) => som + w.p.sims, 0);
  const meld = () => toonVoortgang(vlak, werk.reduce((som, w) => som + w.uitkomsten.length, 0), totaal);
  meld();
  await new Promise(verder => requestAnimationFrame(() => setTimeout(verder, 0))); // eerst het tabblad en de grafiek op het scherm
  for (const { sleutel, p, uitkomsten } of werk) {
    while (uitkomsten.length < p.sims) {
      if (ronde !== rekenRonde) return;
      if (spreidingSleutel(p) !== sleutel) return klaar(); // data of zaad is intussen gewijzigd: opnieuw beginnen
      const tot = performance.now() + REKENSTUK;
      do uitkomsten.push(simulatieUitkomst(p, uitkomsten.length)); while (uitkomsten.length < p.sims && performance.now() < tot);
      meld();
      await new Promise(verder => setTimeout(verder, 0));
    }
    if (ronde !== rekenRonde) return;
    uitCache(sleutel, () => vatSpreidingSamen(uitkomsten));
    halfKlaar.delete(sleutel);
  }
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
  element("maxStatus").textContent = "";
  if (!kanRekenen()) {
    stopSimulaties();
    ["tot", "mcBelasting", "mcVermogen", "mcKans", "jaren", "mcgrafieken", "eindgrafiek", "grafiek2", "legenda2"].forEach(id => (element(id).innerHTML = ""));
    return;
  }
  element("reeelmelding").textContent = invoer.reeel >= 1 ? `Alle bedragen in de tabellen en grafieken zijn reële waarden: gecorrigeerd voor ${invoer.inf}% inflatie per jaar, in prijzen van ${invoer.startjaar}.` : "";
  uitkomst = uitkomstVan(invoer);
  gekozenRij = Math.min(gekozenRij, invoer.n - 1);
  toonTotalen();
  toonSpreiding();
  toonWaardeontwikkeling();
  toonJaren();
  if (!element("sim").hidden) rekenSimulaties([invoer], "mcbezig", toonSpreidingOfReken); // op een ander tabblad pas zodra je terugkomt
}

// Na het doorrekenen: de tabellen en boxplots invullen. De rest van het tabblad blijft zoals het is.
function toonSpreidingOfReken() {
  toonSpreiding();
  if (spreidingOntbreekt(invoer)) rekenSimulaties([invoer], "mcbezig", toonSpreidingOfReken);
}

// Zoekt per stelsel de hoogste jaarlijkse onttrekking (in stappen van € 100) waarbij het eindvermogen in minstens
// het gekozen aandeel van de simulaties boven € 0 blijft. Dezelfde simulaties (zelfde trekkingen) voor elke onttrekking,
// zodat de slagingskans met de onttrekking daalt. Eerst verdubbelen tot elk stelsel faalt, daarna per stelsel halveren.
// Geeft de tabelrijen [stelsel, maximale onttrekking, slagingskans] terug. melding(aantal) toont de voortgang.
async function zoekMaxOnttrekking(p, doel, st, melding) {
  const aantal = p.sims;
  const toegestaneFouten = Math.floor((1 - doel) * aantal + 1e-9);
  const stap = 100, plafond = 100000000;
  // Wat we per stelsel meten: het eindvermogen, bij het 2029-stelsel bruto en netto (na uitgestelde belasting).
  const metingen = [
    { stelsel: "2029", soort: "bruto", naam: "2029-stelsel", eind: u => u.nieuw.eind },
    { stelsel: "2029", soort: "netto", naam: "2029-stelsel netto", eind: u => u.nieuw.netto },
    { stelsel: "huidig", naam: "Huidig stelsel", eind: u => u.huidig.eind },
    { stelsel: "vab", naam: "VAB", eind: u => u.vab.eind },
    { stelsel: "geen", naam: "Zonder belasting", eind: u => u.geen.eind },
  ];
  const reeksen = Array.from({ length: aantal }, (_, i) => maakSimulatieRendementen(p, i));
  const cache = new Map();
  let berekeningen = 0;
  // Het minimale spaargeld blijft altijd staan. "Leeg" betekent dus: het eindvermogen is niet meer dan wat bij een
  // onbetaalbaar hoge onttrekking overblijft (zonder minimaal spaargeld is dat 0).
  const leeg = p.spaarMin > 0 ? simuleer({ ...p, W0: 1e15, Wp: 0 }, reeksen[0]) : null;
  const bodem = metingen.map(m => (leeg ? m.eind(leeg) : 0));
  // Aantal simulaties waarin het eindvermogen €0 of minder is, per stelsel.
  const meet = async w => {
    if (cache.has(w)) return cache.get(w);
    berekeningen++;
    melding(berekeningen);
    await new Promise(klaar => setTimeout(klaar, 0)); // de pagina mag de status tonen
    const q = { ...p, W0: w, Wp: 0 };
    const fouten = metingen.map(() => 0);
    for (const r of reeksen) {
      const u = simuleer(q, r);
      metingen.forEach((m, i) => { if (m.eind(u) - bodem[i] <= 0.5) fouten[i]++; });
    }
    cache.set(w, fouten);
    return fouten;
  };
  const nul = await meet(0);
  const lo = nul.map((f, i) => (st.has(metingen[i].stelsel) && f <= toegestaneFouten ? 0 : null)); // hoogste bekende goede onttrekking
  const hi = metingen.map(() => Infinity); // laagste bekende onttrekking die faalt
  for (let w = stap; w <= plafond && hi.some((x, i) => lo[i] !== null && x === Infinity); w *= 2) {
    const f = await meet(w);
    metingen.forEach((_, i) => {
      if (lo[i] === null || hi[i] !== Infinity) return;
      if (f[i] <= toegestaneFouten) lo[i] = w; else hi[i] = w;
    });
  }
  for (let i = 0; i < metingen.length; i++) {
    if (lo[i] === null) continue;
    while (hi[i] - lo[i] > stap && hi[i] !== Infinity) {
      const midden = Math.floor((lo[i] + hi[i]) / 2 / stap) * stap;
      const f = await meet(midden);
      if (f[i] <= toegestaneFouten) lo[i] = midden; else hi[i] = midden;
    }
  }
  const rijen = metingen.map(({ stelsel, soort, naam }, i) => {
    if (!st.has(stelsel) || soort === "netto") return null; // 2029-stelsel netto laten we weg: alleen bruto
    if (lo[i] === null) return [naam, "Niet haalbaar", `Ook zonder onttrekking is de slagingskans lager dan ${tekstKans(doel)}`];
    const kans = 1 - (cache.get(lo[i])[i]) / aantal;
    const boven = hi[i] === Infinity ? " of meer" : "";
    return [naam, `<b>${euro(lo[i])}</b>${boven} per jaar (netto)`, tekstKans(kans)];
  }).filter(Boolean);
  // Per stelsel dezelfde uitkomst als platte tekst, met de slagingskans tussen haakjes (voor de tabel op Vergelijken).
  const tekstVan = i => lo[i] === null ? "Niet haalbaar"
    : `${euro(lo[i])}${hi[i] === Infinity ? " of meer" : ""} (${tekstKans(1 - cache.get(lo[i])[i] / aantal)})`;
  const perStelsel = {};
  metingen.forEach(({ stelsel, soort }, i) => {
    if (!st.has(stelsel)) return;
    const uit = perStelsel[stelsel] ||= {};
    if (soort !== "netto") uit.bruto = tekstVan(i);
    if (soort !== "bruto") uit.netto = tekstVan(i);
  });
  return { rijen, berekeningen, perStelsel };
}

async function berekenMaxOnttrekking() {
  const p = invoer;
  const knop = element("maxBereken");
  const status = element("maxStatus");
  const doel = Math.min(100, Math.max(1, +element("maxKans").value || 95)) / 100;
  knop.disabled = true;
  try {
    const { rijen, berekeningen } = await zoekMaxOnttrekking(p, doel, stelselsVan(p), n => { status.textContent = `Bezig… (${n} onttrekkingsniveaus doorgerekend)`; });
    tabelBlokken("mcMax", ["", "Maximale netto onttrekking", "Slagingskans daarbij"], rijen);
    status.textContent = `Klaar: ${berekeningen} onttrekkingsniveaus × ${p.sims.toLocaleString("nl-NL")} simulaties, gewenste slagingskans ${tekstKans(doel)}.`;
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
    const rijen = [];
    let totaal = 0;
    for (let k = 0; k < zichtbaar.length; k++) {
      vulVelden(zichtbaar[k]);
      const p = leesInvoer();
      const { perStelsel, berekeningen } = await zoekMaxOnttrekking(p, doel, gekozenStelsels,
        n => { status.textContent = `Bezig met scenario ${k + 1} van ${zichtbaar.length}… (${n} onttrekkingsniveaus doorgerekend)`; });
      totaal += berekeningen;
      rijen.push({ naam: zichtbaar[k].naam, perStelsel });
    }
    vergelijkMaxDoel = doel;
    toonMaxVergelijking(rijen);
    status.textContent = `Klaar: ${zichtbaar.length} scenario's, ${totaal} onttrekkingsniveaus, gewenste slagingskans ${tekstKans(doel)}.`;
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
  const rij = (label, soort) => `<tr class="maxuitkomst"><td>${label}</td>${tabs.map(x => systemen.map(([id], k) => `<td${k === 0 ? ' class="scheid"' : ""}>${x.perStelsel[id][soort]}</td>`).join("")).join("")}</tr>`;
  const metNetto = gekozenStelsels.has("2029");
  tbody.insertAdjacentHTML("beforeend",
    `<tr class="blok maxuitkomst"><th>Maximale netto onttrekking per jaar (slagingskans ${tekstKans(vergelijkMaxDoel)})</th>${kopStelsels}</tr>` +
    rij("Per jaar, netto", "bruto"));
}
// De uitkomst hoort bij de invoer van de tabbladen en de gekozen stelsels; bij een wijziging verdwijnt hij.
let vergelijkMaxSleutel = null, vergelijkMaxDoel = 0.95;
const vergelijkSleutel = () => JSON.stringify([tabbladen, [...gekozenStelsels]]);
function wisVergelijkMax() {
  if (vergelijkMaxSleutel === vergelijkSleutel()) return;
  vergelijkMaxSleutel = null;
  vergelijkMaxData = null;
  element("vMaxStatus").textContent = "";
}
