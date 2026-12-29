// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Scenario-tabbladen: opslaan, kiezen, hernoemen, verplaatsen en de hoofdtabs.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const leesVelden = () => ({ ...Object.fromEntries(SIMVELDEN.map(([id]) => [id, leesVeld(id)])), eenmalige: kopie(eenmaligen), inleggen: kopie(inleggen), aflossingen: kopie(aflossingen), ...kopie(onttrekStappen) });

const kopie = x => JSON.parse(JSON.stringify(x));

const veilig = tekst => String(tekst).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function bewaar() {
  try { localStorage.setItem(OPSLAG, JSON.stringify(tabbladen)); } catch (e) { /* alleen in geheugen */ }
}

// De lijsten met eenmalige bedragen. Een veld van een regel: het label (met uitleg achter het vraagteken) en het invoervakje.
// data-i en data-k zeggen bij welke regel en welk gegeven het hoort (zie start.js).
const lijstVeld = (naam, tip, hoortBij, i, k, waarde, rest) => `
    <label><span class="lt">${naam}<button type="button" class="vraag" data-tip="${tip}" aria-label="Uitleg bij ${hoortBij}">?</button></span>`
  + `<input data-i="${i}" data-k="${k}" value="${veilig(waarde)}" ${rest}></label>`;
const lijstRegel = (e, i, velden) => `<div class="eenrij">
    <label>Jaar<input type="number" step="1" data-i="${i}" data-k="jaar" value="${veilig(e.jaar)}"></label>${velden}
    <button type="button" class="wegkruis" data-weg="${i}" title="Verwijderen" aria-label="Verwijderen">×</button></div>`;

function tekenInleggen() {
  element("inleggen").innerHTML = inleggen.map((e, i) => lijstRegel(e, i,
    lijstVeld("Bedrag (€)", EENMALIG_TIPS.inleg, "bedrag", i, "bedrag", e.bedrag, 'type="text" placeholder="50000"'))).join("");
}

function tekenAflossingen() {
  element("aflossingen").innerHTML = aflossingen.map((e, i) => lijstRegel(e, i,
    lijstVeld("Bedrag (€)", EENMALIG_TIPS.aflossing, "bedrag", i, "bedrag", e.bedrag, 'type="text" placeholder="10000"') +
    lijstVeld("Uit spaargeld (€ of %)", EENMALIG_TIPS.aflosSpaar, "uit spaargeld", i, "uit", e.uit ?? "", 'type="text" placeholder="100%"'))).join("");
}

function tekenEenmalige() {
  element("eenmalige").innerHTML = eenmaligen.map((e, i) => lijstRegel(e, i,
    lijstVeld("Bedrag (€ of %)", EENMALIG_TIPS.bedrag, "bedrag of percentage", i, "bedrag", e.bedrag, 'type="text" placeholder="50000"') +
    lijstVeld("Herbeleggen (%)", EENMALIG_TIPS.herbeleg, "herbeleggen", i, "herbeleg", e.herbeleg ?? 0, 'type="number" min="0" max="100" step="any"'))).join("");
}

// Een eerdere versie had een percentage en een vinkje voor aflossen uit spaargeld.
function zetAflossenOm(w) {
  const oud = x => (w.afSpaarEerst >= 1 ? "100%" : +x > 0 ? `${x}%` : "");
  if (w.afSpaarEerst === undefined && w.afSpaar === undefined) return;
  Object.assign(w, { afMaandSpaar: oud(0), afKlaarSpaar: oud(0), afIneensSpaar: oud(w.afSpaar) });
  (w.aflossingen || []).forEach(e => { e.uit = oud(e.spaar); delete e.spaar; });
  delete w.afSpaarEerst;
  delete w.afSpaar;
}

// Een eerdere versie had een eindjaar (tot en met); nu is dat een kolom die een jaar later begint, zonder bedrag.
function zetEindjarenOm(w) {
  [["wme", "wmStappen"], ["we", "wjStappen"]].forEach(([oud, naam]) => {
    if (w[naam] === undefined && +w[oud] > 0) w[naam] = [{ jaar: +w[oud] + 1, bedrag: "" }];
    delete w[oud];
  });
}

// De tabellen met de onttrekking per maand en per jaar. Tijdens het typen verandert alleen het aantal kolommen, zodat je in het veld blijft.
const stapCel = (naam, i, k, waarde) => `<td data-stap><input data-stappen="${naam}" data-i="${i}" data-k="${k}" type="${naam === "wmStappen" || k === "jaar" ? "number" : "text"}"`
  + ` step="any" inputmode="decimal" value="${veilig(waarde)}" aria-label="${k === "jaar" ? "Startjaar" : "Bedrag"} in kolom ${i + 2}"></td>`;
function tekenStappen() {
  Object.keys(STAPTABELLEN).forEach(naam => {
    element(naam).querySelectorAll("td[data-stap]").forEach(cel => cel.remove());
    vulStappenAan(onttrekStappen[naam]);
    werkStappenBij(naam);
  });
}
function werkStappenBij(naam) {
  const lijst = onttrekStappen[naam], rijen = [...element(naam).tBodies[0].rows], { jaar, bedrag } = STAPTABELLEN[naam];
  rijen.forEach((rij, r) => {
    const k = r ? "bedrag" : "jaar", cellen = rij.querySelectorAll("td[data-stap]");
    [...cellen].slice(lijst.length).forEach(cel => cel.remove());
    for (let i = cellen.length; i < lijst.length; i++) rij.insertAdjacentHTML("beforeend", stapCel(naam, i, k, lijst[i][k]));
  });
  element(naam).style.setProperty("--kolommen", lijst.length + 1);
  const eindjaar = (Math.round(+element("startjaar").value) || STARTJAAR) + (Math.round(+element("n").value) || 0); // het eerste jaar na de simulatie
  let vorige = +element(jaar).value;
  const [jaren, bedragen] = rijen.map(rij => [...rij.querySelectorAll("td[data-stap] input")]);
  lijst.forEach((stap, i) => {
    const metBedrag = heeftBedrag(stap.bedrag), fout = metBedrag && !(+stap.jaar > 0) ? "Vul een jaar in; zonder jaar telt dit bedrag niet mee"
      : +stap.jaar > 0 && +stap.jaar <= vorige ? "Dit jaar moet later zijn dan het jaar in de vorige kolom" : "";
    jaren[i].placeholder = metBedrag ? "jaar" : eindjaar;
    bedragen[i].placeholder = "0";
    jaren[i].classList.toggle("fout", !!fout);
    jaren[i].title = fout;
    if (+stap.jaar > 0) vorige = +stap.jaar;
  });
}

// Een eerdere versie had een apart vinkje voor het gemiddelde van de dataset.
function zetVastRendementOm(w) {
  if (+w.gemrend >= 1) w.gemmu = 1;
  delete w.gemrend;
}

function vulVelden(tab) {
  zetVastRendementOm(tab.waarden);
  zetAflossenOm(tab.waarden);
  zetEindjarenOm(tab.waarden);
  onttrekStappen = Object.fromEntries(Object.keys(STAPTABELLEN).map(naam => [naam, kopie(stappenVanTab(tab, naam))]));
  eenmaligen = kopie(eenmaligenVanTab(tab));
  inleggen = kopie(inleggenVanTab(tab));
  aflossingen = kopie(aflossingenVanTab(tab));
  tekenEenmalige();
  tekenInleggen();
  tekenAflossingen();
  // Oudere tabbladen hadden "Inkomsten per jaar" (K0); dat wordt omgerekend naar een maandbedrag.
  if (tab.waarden.Km === undefined && tab.waarden.K0 !== undefined) tab.waarden.Km = Math.round((+tab.waarden.K0 || 0) / 12);
  SIMVELDEN.forEach(([id, , standaard]) => zetVeld(id, tab.waarden[id] ?? standaard));
  tekenStappen(); // na de velden: de jaren hangen af van het startjaar en het aantal jaren
  toonEigenTarief();
}

function toonTabs() {
  const hoofdActief = actief < tabbladen.length ? 0 : actief - tabbladen.length + 1;
  element("hoofdtabs").innerHTML = HOOFDTABS.map((naam, k) => `<button class="${k === hoofdActief ? "aan" : ""}">${naam}</button>`).join("");
  [...element("hoofdtabs").children].forEach((knop, k) => {
    knop.onclick = () => kies(k === 0 ? Math.min(laatsteTabblad, tabbladen.length - 1) : tabbladen.length + k - 1);
  });
  // Tweede rij: de scenario's, alleen zichtbaar bij Scenario's.
  // Bij Vergelijken staat hier de keuze van stelsels en tabbladen. De weergaveknoppen (simpel/uitgebreid) staan naast het hoofdmenu en gelden voor beide.
  element("scenariorij").hidden = actief > tabbladen.length;
  element("scenariorij").classList.toggle("alleenweergave", actief === tabbladen.length);
  element("weergaverij").hidden = actief > tabbladen.length;
  const namen = tabbladen.map(t => t.naam);
  const meer = tabbladen.length > 1;
  const pijl = (richting, titel, teken) => `<span class="pijl" data-r="${richting}" title="${titel}">${teken}</span>`;
  const kruis = wisBevestigen ? '<span class="kruis bevestig" title="Nogmaals klikken om te verwijderen">Verwijderen?</span>'
    : '<span class="kruis" title="Scenario verwijderen">×</span>';
  // Alleen het gekozen scenario heeft pijltjes en een kruis, en alleen als er meer dan één is.
  element("tabs").innerHTML = namen.map((naam, i) => {
    const inhoud = i === actief && meer
      ? (i > 0 ? pijl(-1, "Naar links verplaatsen", "◀") : "") + veilig(naam) + (i < tabbladen.length - 1 ? pijl(1, "Naar rechts verplaatsen", "▶") : "") + kruis
      : veilig(naam);
    return `<button class="${i === actief ? "aan" : ""}" draggable="true" title="Dubbelklik om de naam te wijzigen, sleep om de volgorde te wijzigen">${inhoud}</button>`;
  }).join("");
  [...element("tabs").children].forEach((knop, i) => {
    knop.ondragstart = gebeurtenis => gebeurtenis.dataTransfer.setData("text/plain", String(i));
    knop.ondragover = gebeurtenis => gebeurtenis.preventDefault();
    knop.ondrop = gebeurtenis => {
      gebeurtenis.preventDefault();
      verplaats(+gebeurtenis.dataTransfer.getData("text/plain"), i);
    };
  });
}

function hernoem(i) {
  const knop = element("tabs").children[i];
  const veld = document.createElement("input"); // naast de knop, niet erin: spatie in een knop zou die activeren
  veld.type = "text";
  veld.maxLength = 40;
  veld.setAttribute("aria-label", "Naam van het scenario");
  knop.replaceWith(veld);
  veld.value = tabbladen[i].naam;
  let klaar = false;
  const stop = opslaan => {
    if (klaar) return;
    klaar = true;
    if (opslaan) { tabbladen[i].naam = veld.value.trim() || "Naamloos"; bewaar(); }
    toonTabs();
    if (actief === tabbladen.length) toonVergelijking(); // namen staan ook in tabel en grafiek
  };
  veld.onkeydown = gebeurtenis => {
    if (gebeurtenis.key === "Enter") stop(true);
    if (gebeurtenis.key === "Escape") stop(false);
  };
  veld.onblur = () => stop(true);
  veld.focus();
  veld.select();
}

// Verplaatst een tabblad. Tabel en grafiek in Vergelijken volgen deze volgorde.
function verplaats(van, naar) {
  if (!(van >= 0 && van < tabbladen.length && naar >= 0 && naar < tabbladen.length) || van === naar) return;
  const openTabblad = tabbladen[actief]; // het getoonde tabblad blijft in beeld
  const [tab] = tabbladen.splice(van, 1);
  tabbladen.splice(naar, 0, tab);
  bewaar();
  kies(openTabblad ? tabbladen.indexOf(openTabblad) : actief);
}

function kies(i) {
  actief = i;
  wisBevestigen = false;
  const vergelijken = i === tabbladen.length;
  element("sim").hidden = i >= tabbladen.length;
  element("doelTab").hidden = i !== tabbladen.length + 1;
  element("rendementen").hidden = i !== tabbladen.length + 4;
  element("tarief").hidden = i !== tabbladen.length + 2;
  element("data").hidden = i !== tabbladen.length + 3;
  element("aannames").hidden = i !== tabbladen.length + 5;
  element("staatTab").hidden = i !== tabbladen.length + 6;
  element("verg").hidden = !vergelijken;
  if (i < tabbladen.length) laatsteTabblad = i;
  toonTabs();
  if (vergelijken) return toonVergelijking();
  if (i > tabbladen.length) stopSimulaties(); // hier is niets van de simulaties te zien
  if (i === tabbladen.length + 1) return toonDoel();
  if (i > tabbladen.length) return;
  vulVelden(tabbladen[i]);
  herbereken();
}

function wijzig() {
  Object.keys(STAPTABELLEN).forEach(naam => { vulStappenAan(onttrekStappen[naam]); werkStappenBij(naam); });
  Object.assign(tabbladen[actief], { waarden: leesVelden() });
  bewaar();
  herbereken(); // de tabbladen worden hier niet opnieuw opgebouwd: een klik op een tabblad direct na het typen zou anders verloren gaan
}
