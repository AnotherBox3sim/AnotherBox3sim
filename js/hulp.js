// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Hulpfuncties: DOM, opmaak, invoervelden lezen en schrijven, eenmalige bedragen.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const element = id => document.getElementById(id);

const euro = bedrag => "€ " + Math.round(bedrag).toLocaleString("nl-NL");

// Totalen en eindbedragen: afgerond op honderden euro's, want de uitkomst van een simulatie is niet op de euro nauwkeurig.
// Onder de € 100 blijft het bedrag exact, zodat kleine kosten niet als € 0 verschijnen. De tabel per jaar gebruikt euro().
const euroRond = bedrag => euro(Math.abs(bedrag) < 100 ? bedrag : Math.round(bedrag / 100) * 100);

const procent = deel => (deel * 100).toLocaleString("nl-NL", { maximumFractionDigits: 2 }) + "%";

const aantalPersonen = p => (p.partner ? 2 : 1);

// Invoervelden zijn getallen of vinkjes (die tellen als 1 of 0).
const leesVeld = id => (element(id).type === "checkbox" ? (element(id).checked ? 1 : 0) : element(id).value);

function zetVeld(id, waarde) {
  const veld = element(id);
  if (veld.type === "checkbox") veld.checked = +waarde >= 1;
  else veld.value = (veld.type === "text" || "leegbij0" in veld.dataset) && +waarde === 0 ? "" : waarde; // een 0 uit een oude versie wordt weer een leeg vakje met voorbeeld
}

// Leest "50000", "50.000" of "€ 50.000,50" als bedrag, of "25%" als percentage van het totale vermogen.
function leesEenmalig(tekst) {
  let s = String(tekst ?? "").replace(/[€\s]/g, "");
  const percentage = s.includes("%");
  s = s.replace("%", "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, ""); // punten als duizendtallen
  const getal = parseFloat(s.replace(",", "."));
  if (!(getal > 0)) return {};
  return percentage ? { pct: getal / 100 } : { bedrag: getal };
}

const inleggenVanTab = tab => (Array.isArray(tab.waarden.inleggen) ? tab.waarden.inleggen : []);

// Deel van een aflossing dat uit spaargeld komt: een bedrag of een percentage (hoogstens 100%).
const leesUitSpaar = tekst => { const x = leesEenmalig(tekst); return x.pct ? { pct: Math.min(1, x.pct) } : x; };

const aflossingenVanTab = tab => (Array.isArray(tab.waarden.aflossingen) ? tab.waarden.aflossingen : []);

const stappenVanTab = (tab, naam) => (Array.isArray(tab.waarden[naam]) ? tab.waarden[naam] : []);
const heeftBedrag = tekst => { const { bedrag, pct } = leesEenmalig(tekst); return bedrag > 0 || pct > 0; };
// Voor de berekening: { jaar, bedrag, pct (in procenten) }. Een kolom zonder jaar doet niet mee.
const rekenStappen = lijst => lijst.map(s => ({ jaar: Math.round(+s.jaar) || 0, ...leesEenmalig(s.bedrag) })).filter(s => s.jaar > 0)
  .map(({ jaar, bedrag = 0, pct = 0 }) => ({ jaar, bedrag, pct: pct * 100 }));
// Achteraan staat altijd precies één kolom zonder bedrag (het eindjaar), tenzij alle kolommen in gebruik zijn.
function vulStappenAan(lijst) {
  while (lijst.length > 1 && !heeftBedrag(lijst.at(-1).bedrag) && !heeftBedrag(lijst.at(-2).bedrag)) lijst.pop();
  if ((!lijst.length || heeftBedrag(lijst.at(-1).bedrag)) && lijst.length < MAX_STAPKOLOMMEN - 1) lijst.push({ jaar: "", bedrag: "" });
  return lijst;
}
// Bij Vergelijken staan de kolommen als tekst in één cel: "2040: 2000; 2050: 0".
const stappenAlsTekst = lijst => lijst.filter(s => +s.jaar > 0).map(s => `${s.jaar}: ${heeftBedrag(s.bedrag) ? s.bedrag : 0}`).join("; ");
const leesStappenTekst = tekst => tekst.split(";").map(deel => deel.match(/^\s*(\d{4})\s*(?::\s*(.*?))?\s*$/)).filter(Boolean)
  .map(([, jaar, bedrag = ""]) => ({ jaar: +jaar, bedrag: heeftBedrag(bedrag) ? bedrag : "" })).slice(0, MAX_STAPKOLOMMEN - 1);

// Tabbladen uit een oudere versie hadden één eenmalige onttrekking in twee losse velden.
function eenmaligenVanTab(tab) {
  if (Array.isArray(tab.waarden.eenmalige)) return tab.waarden.eenmalige;
  const oud = +tab.waarden.eenmalig;
  return oud > 0 ? [{ jaar: +tab.waarden.ejaar || STARTJAAR, bedrag: String(oud) }] : [];
}

function leesInvoer() {
  const p = {};
  VELDEN.forEach(([id]) => (p[id] = Math.max(0, +leesVeld(id) || 0)));
  if (p.eigen2029 >= 1) { p.t1 = p.e1; p.t2 = p.e2; p.vrij = p.evrij; } // eigen tarief en vrijstelling voor het 2029-stelsel, alleen in dit tabblad
  const w = leesEenmalig(leesVeld("W0")); // één veld: een bedrag of een percentage van het vermogen
  p.W0 = w.bedrag || 0;
  p.Wp = (w.pct || 0) * 100;
  p.wmStappen = rekenStappen(onttrekStappen.wmStappen).map(s => ({ ...s, pct: 0 })); // per maand alleen bedragen
  p.wjStappen = rekenStappen(onttrekStappen.wjStappen);
  p.n = Math.min(60, Math.max(1, Math.round(p.n)));
  p.startjaar = Math.max(2027, Math.round(p.startjaar) || STARTJAAR); // eerder dan 2027 kan niet
  p.sims = Math.min(100000, Math.max(10, Math.round(+element("sims").value || 4000))); // geldt voor alle tabbladen
  if (+element("sims").value !== p.sims) element("sims").value = p.sims; // toon wat er echt gebruikt wordt
  p.blok = Math.max(1, Math.round(+element("blok").value || 12));
  p.eenmalige = eenmaligen
    .map(e => ({ jaar: Math.round(+e.jaar) || 0, herbeleg: Math.min(100, Math.max(0, +e.herbeleg || 0)) / 100, ...leesEenmalig(e.bedrag) }))
    .filter(e => e.jaar && (e.bedrag > 0 || e.pct > 0));
  p.eenmaligeInleg = inleggen.map(e => ({ jaar: Math.round(+e.jaar) || 0, bedrag: leesEenmalig(e.bedrag).bedrag || 0 })).filter(e => e.jaar && e.bedrag > 0);
  p.afMaandUit = leesUitSpaar(p.afMaandSpaar = leesVeld("afMaandSpaar"));
  p.afKlaarUit = leesUitSpaar(p.afKlaarSpaar = leesVeld("afKlaarSpaar"));
  p.afIneensUit = leesUitSpaar(p.afIneensSpaar = leesVeld("afIneensSpaar"));
  p.aflossingen = aflossingen
    .map(e => ({ jaar: Math.round(+e.jaar) || 0, bedrag: leesEenmalig(e.bedrag).bedrag || 0, uit: leesUitSpaar(e.uit) }))
    .filter(e => e.jaar && e.bedrag > 0);
  p.bron = element("bron").value; // historisch | data-gemiddeld | vast | normaal | student; geldt voor alle tabbladen
  p.reeks = p.bron === "data-gemiddeld" ? 0 : 1; // 0 = vast gemiddelde uit de data, 1 = een getrokken reeks
  p.vastRend = p.bron === "vast" ? +element("vastRend").value || 0 : 0;
  if (p.bron === "normaal" || p.bron === "student") {
    p.mu = +element("mu").value || 0;
    p.sigma = Math.max(0, +element("sigma").value || 0);
    p.nu = p.bron === "student" ? Math.min(100, Math.max(2.5, +element("nu").value || 5)) : 0;
  }
  // Per tabblad: rekenen met het vaste gemiddelde, van de dataset (als er data is geladen) of van de verdeling.
  const verdeling = p.bron === "normaal" || p.bron === "student";
  if (p.gemmu >= 1 && heeftData() && p.bron === "historisch") { p.bron = "data-gemiddeld"; p.reeks = 0; p.vastRend = 0; }
  if (!verdeling) p.gemmu = 0; // alleen bij een normale of Student-t-verdeling: elk jaar het gemiddelde (mu) van de verdeling
  return p;
}

// Rekent een tabblad met een vast rendement (vaste bron, gemiddelde van de dataset of van de verdeling)? Dan is er geen spreiding om te tonen.
const heeftVastRendement = p => p.bron === "vast" || p.bron === "data-gemiddeld" || p.gemmu >= 1;

const maakVelden = velden => velden
  .map(([id, label, waarde, soort, voorbeeld]) => {
    const uitleg = VELDUITLEG[id];
    const knop = uitleg?.tip
      ? `<button type="button" class="vraag" data-tip="${uitleg.tip}" aria-label="Uitleg bij ${uitleg.label}">?</button>`
      : "";
    const tekst = uitleg ? `<span class="lt">${uitleg.label}${knop}</span>` : label;
    if (soort === "jaar") return `<label>${tekst}<input id="${id}" type="number" step="1" value="" placeholder="geen" data-leegbij0></label>`;
    if (soort === "tekst") return `<label>${tekst}<input id="${id}" type="text" inputmode="decimal" value="${waarde}" placeholder="${voorbeeld || "10000 of 4%"}"></label>`;
    return soort === "checkbox"
      ? `<label style="flex-direction:row;align-items:center;gap:8px"><input id="${id}" type="checkbox" ${waarde ? "checked" : ""}> ${tekst}</label>`
      : `<label>${tekst}<input id="${id}" type="number" step="any" value="${waarde}"></label>`;
  })
  .join("");

// Welke stelsels een tabblad toont (instelling in "Kosten en belasting"); minimaal één. Standaard 2029 en huidig.
function stelselsVan(p) {
  const aan = (waarde, standaard) => (waarde === undefined ? standaard : waarde >= 1);
  const set = new Set([["2029", aan(p.st2029, true)], ["huidig", aan(p.sthuidig, true)], ["vab", aan(p.stvab, false)], ["geen", aan(p.stgeen, false)]].filter(([, ja]) => ja).map(([id]) => id));
  return set.size ? set : new Set(["2029", "huidig"]);
}

// De velden voor het eigen tarief en de vrijstelling zijn alleen zichtbaar als "Eigen tarief en vrijstelling" aan staat.
function toonEigenTarief() {
  const aan = element("eigen2029").checked;
  ["e1", "e2", "evrij"].forEach(id => { element(id).closest("label").hidden = !aan; });
}

// Het blok "Rekenen met vast rendement": welke keuze er zichtbaar is hangt af van de bron van de rendementen.
// Rekent het tabblad al met een vast rendement, dan staat er in plaats van de vinkjes een zin met dat rendement.
// Het vinkje hoort bij historische data (als die geladen is) en bij een verdeling; bij de andere bronnen is het rendement al vast.
function vastRendementRelevant() {
  const bron = element("bron").value;
  return bron === "historisch" ? heeftData() : bron === "normaal" || bron === "student";
}
function toonVastRendement() {
  const bron = element("bron").value;
  const sub = document.querySelector('.sub[data-sub="Rekenen met vast rendement"]');
  if (!sub) return;
  const label = element("gemmu").closest("label");
  let tekst = element("vastrendtekst");
  if (!tekst) {
    tekst = document.createElement("p");
    tekst.id = "vastrendtekst";
    tekst.className = "zacht";
    label.parentNode.before(tekst);
  }
  let zin = "";
  if (bron === "vast") zin = `${(+element("vastRend").value || 0).toLocaleString("nl-NL", { maximumFractionDigits: 2 })}% per jaar`;
  else if (bron === "data-gemiddeld" && heeftData()) zin = procent(schatVerdeling().mu / 100) + " per jaar";
  tekst.textContent = zin ? `We rekenen met het volgende vaste rendement: ${zin}.` : "";
  tekst.hidden = !zin;
  label.hidden = !vastRendementRelevant();
  if (!document.body.classList.contains("eenvoudig")) sub.hidden = !zin && label.hidden;
}

// Blok met tabbladen: de titels zijn knoppen, de gekozen titel is gekleurd. Met de pijltjestoetsen ga je naar de titel ernaast.
function tekenBlokTabs(houder, namen, open, kies) {
  const metFocus = houder.contains(document.activeElement);
  houder.innerHTML = namen.map(naam => `<button type="button" role="tab" aria-selected="${naam === open}" tabindex="${naam === open ? 0 : -1}">${veilig(naam)}</button>`).join("");
  [...houder.children].forEach((knop, i) => {
    knop.onclick = () => { knop.focus(); kies(namen[i]); };
    knop.onkeydown = e => {
      const stap = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (stap) { e.preventDefault(); kies(namen[(i + stap + namen.length) % namen.length]); }
    };
  });
  if (metFocus) houder.querySelector('[aria-selected="true"]')?.focus();
}
// Zet panelen als tabbladen in één blok: de titels in de rand zijn de knoppen; het gekozen paneel wordt bewaard onder sleutel.
function maakTabblok(id, omschrijving, panelen, namen, sleutel) {
  const blok = document.createElement("fieldset");
  blok.className = "groep";
  blok.id = id;
  blok.innerHTML = `<legend class="bloktabs" role="tablist" aria-label="${omschrijving}"></legend>`;
  const houder = document.createElement("div");
  houder.className = "blokpanelen";
  houder.append(...panelen);
  blok.append(houder);
  const kiesPaneel = naam => {
    const open = namen.includes(naam) ? naam : namen[0];
    panelen.forEach((paneel, i) => { paneel.hidden = namen[i] !== open; });
    tekenBlokTabs(blok.querySelector(".bloktabs"), namen, open, gekozen => { bewaarBlokTab(sleutel, gekozen); kiesPaneel(gekozen); });
  };
  kiesPaneel(leesBlokTab(sleutel));
  return blok;
}
function leesBlokTab(sleutel) {
  try { return localStorage.getItem(sleutel); } catch (e) { return null; }
}
function bewaarBlokTab(sleutel, naam) {
  try { localStorage.setItem(sleutel, naam); } catch (e) { /* alleen in geheugen */ }
}
