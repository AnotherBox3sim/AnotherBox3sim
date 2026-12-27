// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Scenario-tabbladen: opslaan, kiezen, hernoemen, verplaatsen en de hoofdtabs.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const leesVelden = () => ({ ...Object.fromEntries(SIMVELDEN.map(([id]) => [id, leesVeld(id)])), eenmalige: kopie(eenmaligen), inleggen: kopie(inleggen), aflossingen: kopie(aflossingen) });

const kopie = x => JSON.parse(JSON.stringify(x));

const veilig = tekst => String(tekst).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

function bewaar() {
  try { localStorage.setItem(OPSLAG, JSON.stringify(tabbladen)); } catch (e) { /* alleen in geheugen */ }
}

function tekenInleggen() {
  element("inleggen").innerHTML = inleggen.map((e, i) => `<div class="eenrij">
    <label>Jaar<input type="number" step="1" data-i="${i}" data-k="jaar" value="${veilig(e.jaar)}"></label>
    <label><span class="lt">Bedrag (€)<button type="button" class="vraag" data-tip="${EENMALIG_TIPS.inleg}" aria-label="Uitleg bij bedrag">?</button></span><input type="text" data-i="${i}" data-k="bedrag" value="${veilig(e.bedrag)}" placeholder="50000"></label>
    <button type="button" class="wegkruis" data-weg="${i}" title="Verwijderen" aria-label="Verwijderen">×</button></div>`).join("");
}

function tekenAflossingen() {
  element("aflossingen").innerHTML = aflossingen.map((e, i) => `<div class="eenrij">
    <label>Jaar<input type="number" step="1" data-i="${i}" data-k="jaar" value="${veilig(e.jaar)}"></label>
    <label><span class="lt">Bedrag (€)<button type="button" class="vraag" data-tip="${EENMALIG_TIPS.aflossing}" aria-label="Uitleg bij bedrag">?</button></span><input type="text" data-i="${i}" data-k="bedrag" value="${veilig(e.bedrag)}" placeholder="10000"></label>
    <label><span class="lt">Uit spaargeld (€ of %)<button type="button" class="vraag" data-tip="${EENMALIG_TIPS.aflosSpaar}" aria-label="Uitleg bij uit spaargeld">?</button></span><input type="text" data-i="${i}" data-k="uit" value="${veilig(e.uit ?? "")}" placeholder="100%"></label>
    <button type="button" class="wegkruis" data-weg="${i}" title="Verwijderen" aria-label="Verwijderen">×</button></div>`).join("");
}

function tekenEenmalige() {
  const kaartje = (e, i) => `<div class="eenrij">
    <label>Jaar<input type="number" step="1" data-i="${i}" data-k="jaar" value="${veilig(e.jaar)}"></label>
    <label><span class="lt">Bedrag (€ of %)<button type="button" class="vraag" data-tip="${EENMALIG_TIPS.bedrag}" aria-label="Uitleg bij bedrag of percentage">?</button></span><input type="text" data-i="${i}" data-k="bedrag" value="${veilig(e.bedrag)}" placeholder="50000"></label>
    <label><span class="lt">Herbeleggen (%)<button type="button" class="vraag" data-tip="${EENMALIG_TIPS.herbeleg}" aria-label="Uitleg bij herbeleggen">?</button></span><input type="number" min="0" max="100" step="any" data-i="${i}" data-k="herbeleg" value="${veilig(e.herbeleg ?? 0)}"></label>
    <button type="button" class="wegkruis" data-weg="${i}" title="Verwijderen" aria-label="Verwijderen">×</button></div>`;
  element("eenmalige").innerHTML = eenmaligen.map(kaartje).join("");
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

function vulVelden(tab) {
  zetAflossenOm(tab.waarden);
  eenmaligen = kopie(eenmaligenVanTab(tab));
  inleggen = kopie(inleggenVanTab(tab));
  aflossingen = kopie(aflossingenVanTab(tab));
  tekenEenmalige();
  tekenInleggen();
  tekenAflossingen();
  // Oudere tabbladen hadden "Inkomsten per jaar" (K0); dat wordt omgerekend naar een maandbedrag.
  if (tab.waarden.Km === undefined && tab.waarden.K0 !== undefined) tab.waarden.Km = Math.round((+tab.waarden.K0 || 0) / 12);
  SIMVELDEN.forEach(([id, , standaard]) => zetVeld(id, tab.waarden[id] ?? standaard));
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
  element("tabs").innerHTML = namen
    .map((naam, i) => `<button class="${i === actief ? "aan" : ""}"${i < tabbladen.length ? ' draggable="true" title="Dubbelklik om de naam te wijzigen, sleep om de volgorde te wijzigen"' : ""}>${i === actief && i < tabbladen.length && tabbladen.length > 1
      ? `${i > 0 ? '<span class="pijl" data-r="-1" title="Naar links verplaatsen">◀</span>' : ""}${veilig(naam)}${i < tabbladen.length - 1 ? '<span class="pijl" data-r="1" title="Naar rechts verplaatsen">▶</span>' : ""}${tabbladen.length > 1 ? (wisBevestigen ? '<span class="kruis bevestig" title="Nogmaals klikken om te verwijderen">Verwijderen?</span>' : '<span class="kruis" title="Scenario verwijderen">×</span>') : ""}`
      : veilig(naam)}</button>`).join("");
  [...element("tabs").children].forEach((knop, i) => {
    if (i >= tabbladen.length) return; // alleen simulatietabbladen zijn verplaatsbaar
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
  element("rendementen").hidden = i !== tabbladen.length + 3;
  element("tarief").hidden = i !== tabbladen.length + 1;
  element("data").hidden = i !== tabbladen.length + 2;
  element("aannames").hidden = i !== tabbladen.length + 4;
  element("staatTab").hidden = i !== tabbladen.length + 5;
  element("verg").hidden = !vergelijken;
  if (i < tabbladen.length) laatsteTabblad = i;
  toonTabs();
  if (vergelijken) return toonVergelijking();
  if (i > tabbladen.length) return stopSimulaties(); // hier is niets van de simulaties te zien
  vulVelden(tabbladen[i]);
  herbereken();
}

function wijzig() {
  Object.assign(tabbladen[actief], { waarden: leesVelden() });
  bewaar();
  herbereken(); // de tabbladen worden hier niet opnieuw opgebouwd: een klik op een tabblad direct na het typen zou anders verloren gaan
}
