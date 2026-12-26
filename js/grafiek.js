// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Grafieken (SVG, geen externe bibliotheken): waardeontwikkeling en staafdiagrammen.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

function kortBedrag(waarde) {
  if (waarde >= 1e6) return "€ " + (waarde / 1e6).toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " mln";
  return "€ " + Math.round(waarde / 1000) + "k";
}

// Mooie assen: afgeronde stap en bovengrens.
function mooieSchaal(onder, boven, aantal = 5) {
  const spanne = boven - onder || Math.abs(boven) || 1;
  const ruw = spanne / aantal, grootte = 10 ** Math.floor(Math.log10(ruw)), norm = ruw / grootte;
  const stap = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * grootte;
  const min = Math.floor(onder / stap) * stap, max = Math.ceil(boven / stap) * stap;
  const ticks = [];
  for (let w = min; w <= max + stap / 2; w += stap) ticks.push(w);
  return { min, max, ticks };
}

// Verandering van het vermogen in procenten, met kleur: groen bij een stijging, rood bij een daling.
// Dit is de verandering van het vermogen zelf, dus inclusief inleg, onttrekkingen en belasting.
function verandering(nu, eerder) {
  if (!(eerder > 0)) return "–";
  const procentueel = (nu / eerder - 1) * 100;
  const tekst = procentueel.toLocaleString("nl-NL", { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: "always" }) + "%";
  return `<b class="${procentueel >= 0 ? "pos" : "neg"}">${tekst}</b>`;
}

// Breedte van een tekst in de tekening, en een tekst inkorten met "…" tot een maximale breedte.
const meetDoek = document.createElement("canvas").getContext("2d");
function tekstBreedte(tekst, px) {
  meetDoek.font = `600 ${px}px ${getComputedStyle(document.body).fontFamily}`;
  return meetDoek.measureText(tekst).width;
}
function kortAf(tekst, px, maximum) {
  if (tekstBreedte(tekst, px) <= maximum) return tekst;
  const tekens = [...tekst];
  while (tekens.length > 1 && tekstBreedte(tekens.join("").trimEnd() + "…", px) > maximum) tekens.pop();
  return tekens.join("").trimEnd() + "…";
}

let markeerTab = null; // Vergelijken: het aangeklikte tabblad (naam); alle lijnen van dat tabblad worden gemarkeerd
function tekenGrafiek(resultaten = laatsteResultaten, ids = { grafiek: "grafiek" }, stelsels = gekozenStelsels) {
  // Eén lijn per tabblad en stelsel: begint met het startvermogen, daarna de waarde na elk jaar.
  const lijnen = [];
  // Extra lijn bij het 2029-stelsel: van het één-na-laatste naar het laatste jaar, maar dan met het nettobedrag
  // (na aftrek van de uitgestelde belasting over de nog niet gerealiseerde winst).
  const nettoLijnen = [];
  resultaten.forEach(res => {
    const kleur = KLEUREN[res.index % KLEUREN.length]; // kleur blijft per tabblad gelijk
    const naam = res.naam;
    if (stelsels.has("2029")) {
      const punten = [res.V0, ...res.u.jaren.map(j => j.nieuw.eindTotaal)];
      lijnen.push({ naam: naam + " (2029)", tab: naam, stelsel: "2029-stelsel", kleur, streep: "", punten, belasting: res.u.belasting2029 });
      if (punten.length >= 2) nettoLijnen.push({ naam: naam + " (2029, netto na uitgestelde belasting)", tab: naam, stelsel: "2029-stelsel netto", kleur, van: punten[punten.length - 2], bruto: punten[punten.length - 1], naar: res.u.eind2029 - res.u.latent, belasting: res.u.belasting2029 + res.u.latent, i: punten.length - 1 });
    }
    if (stelsels.has("huidig")) lijnen.push({ naam: naam + " (huidig)", tab: naam, stelsel: "Huidig stelsel", kleur, streep: "7 5", punten: [res.V0, ...res.u.jaren.map(j => j.huidig.eindTotaal)], belasting: res.u.belastingHuidig });
    if (stelsels.has("geen")) lijnen.push({ naam: naam + " (zonder belasting)", tab: naam, stelsel: "Zonder belasting", kleur, streep: "10 3 2 3", punten: [res.V0, ...res.u.jaren.map(j => j.geen.eindTotaal)], belasting: 0 });
    if (stelsels.has("vab")) lijnen.push({ naam: naam + " (VAB)", tab: naam, stelsel: "VAB", kleur, streep: "1.5 5", punten: [res.V0, ...res.u.jaren.map(j => j.vab.eindTotaal)], belasting: res.u.belastingVab });
  });

  // Bij Scenario's wordt de grafiek op de echte breedte getekend, zodat de cijfers groter blijven dan bij een verkleinde tekening.
  const opBreedte = ids.grafiek === "grafiek2";
  // Bij Vergelijken staan het belastingstelsel en de naam van het scenario naast de eindbedragen; er is geen legenda.
  const metNaam = ids.grafiek === "grafiek";
  const sl = o => (metNaam ? ` data-s="${veilig(o.tab)}"` : "");
  // De legenda komt eerst: de hoogte van de grafiek houdt rekening met het aantal regels ervan.
  legendaPerGrafiek[ids.grafiek] = [...lijnen, ...nettoLijnen].map(l => ({ naam: l.naam, kleur: l.kleur, streep: l.streep === undefined ? "9 4 2 4" : l.streep }));
  const lijnStijl = l => `<span><svg width="30" height="8"><line x1="1" x2="29" y1="4" y2="4" stroke="${l.kleur}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${l.streep === undefined ? "9 4 2 4" : l.streep}"/></svg>${veilig(l.naam)}</span>`;
  if (ids.legenda) element(ids.legenda).innerHTML = [...lijnen, ...nettoLijnen].map(lijnStijl).join(""); // bij Vergelijken staan de namen naast de eindbedragen

  const naamTekst = l => (metNaam ? ` ${l.stelsel}` : "");
  // Bedragen naast de grafiek: ongeveer 13 pixels op het scherm (12 bij Scenario's), ook als de tekening wordt uitgerekt.
  const getekend = element(ids.grafiek).clientWidth;
  const bedragPx = opBreedte ? 12 : Math.max(9, Math.min(12, getekend ? 13000 / getekend : 12)), bedragSchaal = bedragPx / (opBreedte ? 13 : 12);
  // Bij Scenario's alleen het vermogen; bij Vergelijken ook de betaalde belasting en het stelsel.
  const labelTekst = (l, bedrag) => opBreedte ? euroRond(bedrag) : `${euroRond(bedrag)} (${euroRond(l.belasting)})${naamTekst(l)}`;
  // Uitgebreide weergave bij Scenario's: de grafiek deelt de rij met de totalen en de boxplot, dus er is minder ruimte tussen de lijnen en de bedragen.
  const krap = opBreedte && getekend > 0 && getekend < 700 && !document.body.classList.contains("eenvoudig");
  const KOPBEDRAG = opBreedte ? "Vermogen" : "Vermogen (betaalde belasting)", KOPTAB = opBreedte ? "Stelsel" : "Scenario";
  // Rechts van de bedragen staat nog een kolom. Vergelijken: de naam van het scenario (lange namen worden ingekort); Scenario's: het stelsel, afgekort.
  const KORT_STELSEL = { "2029-stelsel": "2029", "2029-stelsel netto": "2029 netto", "Huidig stelsel": "huidig", "VAB": "VAB", "Zonder belasting": "geen" };
  const tabNaam = naam => kortAf(naam, bedragPx, 17 * bedragPx);
  const kolomTekst = l => opBreedte ? KORT_STELSEL[l.stelsel] : tabNaam(l.tab);
  const bedragKolom = Math.max(...[KOPBEDRAG, ...lijnen.map(l => labelTekst(l, l.punten[l.punten.length - 1])), ...nettoLijnen.map(n => labelTekst(n, n.naar))].map(t => tekstBreedte(t, bedragPx))) + 16;
  const tabKolom = Math.max(...[KOPTAB, ...[...lijnen, ...nettoLijnen].map(kolomTekst)].map(t => tekstBreedte(t, bedragPx))) + 6;
  const TUSSEN = krap ? 24 : 44; // ruimte tussen het laatste jaar en de eindbedragen
  const links = krap ? 60 : 74, rechts = TUSSEN + bedragKolom + tabKolom, boven = metNaam ? 24 : 30, onder = metNaam ? 28 : opBreedte && document.body.classList.contains("eenvoudig") ? 30 : 44; // rechts: ruimte voor de eindbedragen
  const stapLabel = 18 * bedragSchaal; // ruimte tussen de bedragen onder elkaar
  // Vergelijken is lager, maar groeit mee als er zoveel eindbedragen zijn dat ze anders niet onder elkaar passen.
  const hoogteVergelijken = Math.max(vergelijkHoogte(), boven + onder + (lijnen.length + nettoLijnen.length) * stapLabel);
  const B = opBreedte ? Math.max(krap ? 340 : 480, element(ids.grafiek).clientWidth || 780) : 1000, H = opBreedte ? vulHoogte("grafiek2") || scenarioHoogte() : metNaam ? hoogteVergelijken : 400;
  // Tijdens het doorrekenen van de simulaties is het vak van de boxplot even hoog als straks de boxplot zelf (48 pixels: legenda en rand).
  if (opBreedte) element("mcgrafieken").style.setProperty("--rekenhoogte", `${Math.min(300, H - 26) + 48}px`);
  const aantal = Math.max(...lijnen.map(l => l.punten.length - 1));
  const alle = [...lijnen.flatMap(l => l.punten), ...nettoLijnen.map(n => n.naar)];
  const laagste = Math.min(...alle), hoogste = Math.max(...alle);
  // Begin bij nul, tenzij alle lijnen ver daarboven blijven; dan is inzoomen leesbaarder.
  const schaal = mooieSchaal(laagste >= 0.5 * hoogste ? laagste * 0.9 : Math.min(0, laagste), hoogste);
  const x = i => links + (aantal ? i / aantal : 0) * (B - links - rechts);
  const y = w => H - onder - ((w - schaal.min) / (schaal.max - schaal.min || 1)) * (H - boven - onder);
  const eerstejaar = resultaten[0]?.u.jaren[0]?.jaar ?? STARTJAAR;
  const jaarTekst = i => (i === 0 ? "start" : eerstejaar + i - 1);

  const asPx = bedragPx * 0.92; // bedragen en jaartallen langs de assen: iets kleiner dan de eindbedragen
  let svg = `<svg viewBox="0 0 ${B} ${H}" width="100%" role="img" aria-label="Waardeontwikkeling per scenario" style="display:block">`;
  schaal.ticks.forEach(w => {
    svg += `<line x1="${links}" x2="${B - rechts}" y1="${y(w)}" y2="${y(w)}" style="stroke:var(--lijn)" stroke-width="1"${w === schaal.min ? "" : ' stroke-dasharray="2 4"'}/>` +
      `<text x="${links - 10}" y="${y(w) + asPx * 0.35}" text-anchor="end" style="font-size:${asPx}px">${kortBedrag(w)}</text>`;
  });
  const stapJaar = Math.max(1, Math.ceil(aantal / (opBreedte ? Math.max(3, Math.floor((B - links - rechts) / 52)) : 12)));
  for (let i = 0; i <= aantal; i += stapJaar) svg += `<text x="${x(i)}" y="${H - onder + (metNaam ? 17 : 20)}" text-anchor="middle" style="font-size:${asPx}px">${jaarTekst(i)}</text>`;
  svg += `<line id="gids" y1="${boven}" y2="${H - onder}" style="stroke:var(--zacht)" stroke-width="1" visibility="hidden"/>`;
  nettoLijnen.forEach(n => {
    svg += `<line${sl(n)} x1="${x(n.i - 1)}" y1="${y(n.van)}" x2="${x(n.i)}" y2="${y(n.naar)}" stroke="${n.kleur}" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="9 4 2 4"/>` +
      `<circle${sl(n)} cx="${x(n.i)}" cy="${y(n.naar)}" r="4.5" fill="var(--vlak)" stroke="${n.kleur}" stroke-width="2.4"/>`;
  });
  lijnen.forEach(l => {
    const reeks = l.punten.map((w, i) => `${x(i)},${y(w)}`).join(" ");
    svg += `<polyline${sl(l)} points="${reeks}" fill="none" stroke="${l.kleur}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${l.streep}"/>` +
      (metNaam ? `<polyline${sl(l)} class="klikvlak" points="${reeks}" fill="none" stroke="transparent" stroke-width="14" stroke-linejoin="round" style="cursor:pointer;pointer-events:stroke"/>` : "");
    const laatste = l.punten.length - 1;
    svg += `<circle${sl(l)} cx="${x(0)}" cy="${y(l.punten[0])}" r="3.5" fill="${l.kleur}" style="stroke:var(--vlak)" stroke-width="1.5"/>` +
      `<circle${sl(l)} cx="${x(laatste)}" cy="${y(l.punten[laatste])}" r="4.5" fill="${l.kleur}" style="stroke:var(--vlak)" stroke-width="2"/>`;
  });
  // Eindbedragen rechts naast de grafiek, op de hoogte van het eindpunt; labels die elkaar raken schuiven uit elkaar.
  // Ze staan altijd in één kolom, ook als een tabblad een kortere looptijd heeft; een dunne stippellijn wijst dan naar het eindpunt.
  const xTekst = x(aantal) + TUSSEN;
  const eindpunten = [
    ...lijnen.map(l => ({ s: l.tab, kolom: kolomTekst(l), kleur: l.kleur, y: y(l.punten[l.punten.length - 1]), tekst: labelTekst(l, l.punten[l.punten.length - 1]), xEind: x(l.punten.length - 1) })),
    ...nettoLijnen.map(n => ({ s: n.tab, kolom: kolomTekst(n), kleur: n.kleur, y: y(n.naar), tekst: labelTekst(n, n.naar), xEind: x(n.i) })),
  ].sort((a, b) => a.y - b.y);
  const verdeel = (onderkant, stap) => {
    eindpunten.forEach((e, i) => { e.ly = i && e.y < eindpunten[i - 1].ly + stap ? eindpunten[i - 1].ly + stap : e.y; });
    for (let i = eindpunten.length - 1; i >= 0; i--) { // tegen de onderkant: terugschuiven
      const grens = i === eindpunten.length - 1 ? onderkant : eindpunten[i + 1].ly - stap;
      if (eindpunten[i].ly > grens) eindpunten[i].ly = grens;
    }
  };
  verdeel(H - onder + 4, stapLabel);
  // Vergelijken: de exportknop staat rechtsonder over de tekening. Raakt hij een bedrag of naam, dan schuiven de bedragen omhoog; de grafiek wordt niet hoger.
  const knop = metNaam && exportknopVak();
  if (knop) {
    const bovenKnop = H - knop.hoogte - 8, gezien = new Set();
    const raakt = eindpunten.some(e => {
      const eerste = !gezien.has(e.s); // de naam staat alleen bij het bovenste bedrag van elk scenario
      gezien.add(e.s);
      const rechterkant = eerste ? xTekst + bedragKolom + tekstBreedte(e.kolom, bedragPx) : xTekst + tekstBreedte(e.tekst, bedragPx);
      return e.ly > bovenKnop && rechterkant > knop.links;
    });
    if (raakt) verdeel(bovenKnop, Math.min(stapLabel, (bovenKnop - boven - 4) / Math.max(1, eindpunten.length - 1)));
  }
  svg += `<text x="${xTekst}" y="${boven - 12}" style="font-size:${bedragPx}px" font-weight="600">${KOPBEDRAG}</text>`;
  const xTab = xTekst + bedragKolom, metTabnaam = new Set(); // Vergelijken: de tabbladnaam staat alleen bij het bovenste bedrag van elk tabblad
  svg += `<text x="${xTab}" y="${boven - 12}" style="font-size:${bedragPx}px" font-weight="600">${KOPTAB}</text>`;
  eindpunten.forEach(e => {
    const es = metNaam ? ` data-s="${veilig(e.s)}"` : "";
    const korter = e.xEind < x(aantal) - 1;
    svg += (korter || Math.abs(e.ly - e.y) > 1 ? `<line${es} x1="${e.xEind + 6}" y1="${e.y}" x2="${xTekst - 2}" y2="${e.ly}" stroke="${e.kleur}" stroke-width="1"${korter ? ' stroke-dasharray="1 4" stroke-opacity=".7"' : ""}/>` : "") +
      `<text${es} x="${xTekst}" y="${e.ly + 4}" style="fill:${e.kleur};font-size:${bedragPx}px;font-weight:600${metNaam ? ";cursor:pointer" : ""}">${e.tekst}</text>`;
    if (opBreedte || !metTabnaam.has(e.s)) {
      metTabnaam.add(e.s);
      svg += `<text${es} x="${xTab}" y="${e.ly + 4}" style="fill:${e.kleur};font-size:${bedragPx}px;font-weight:600${metNaam ? ";cursor:pointer" : ""}">${metNaam ? `<title>${veilig(e.s)}</title>` : ""}${veilig(e.kolom)}</text>`;
    }
  });
  element(ids.grafiek).innerHTML = svg + `</svg><div class="tip" hidden></div>`;

  // Bij het bewegen over de grafiek toont een hulplijn het jaar en de waarden van alle lijnen.
  const kader = element(ids.grafiek), figuur = kader.querySelector("svg"), tip = kader.querySelector(".tip"), gids = kader.querySelector("#gids");
  figuur.onmousemove = e => {
    const vak = figuur.getBoundingClientRect(), kaderVak = kader.getBoundingClientRect();
    const i = Math.max(0, Math.min(aantal, Math.round(((e.clientX - vak.left) / vak.width * B - links) / (B - links - rechts) * aantal)));
    if (i === aantal) { tip.hidden = true; gids.setAttribute("visibility", "hidden"); return; } // bij het laatste jaar staan de eindbedragen al rechts
    gids.setAttribute("x1", x(i)); gids.setAttribute("x2", x(i)); gids.setAttribute("visibility", "visible");
    tip.innerHTML = `<b>${jaarTekst(i) === "start" ? "Start" : "Eind " + jaarTekst(i)}</b>` + lijnen.filter(l => i < l.punten.length)
      .sort((a, b) => b.punten[i] - a.punten[i])
      .map(l => `<span${metNaam && markeerTab && l.tab !== markeerTab ? ' style="opacity:.35"' : ""}><i style="background:${l.kleur}"></i>${veilig(l.naam)}: ${(i === l.punten.length - 1 ? euroRond : euro)(l.punten[i])}</span>`).join("") +
      nettoLijnen.filter(n => n.i === i).map(n => `<span${metNaam && markeerTab && n.tab !== markeerTab ? ' style="opacity:.35"' : ""}><i style="background:${n.kleur}"></i>${veilig(n.naam)}: ${euroRond(n.naar)}</span>`).join("");
    tip.hidden = false;
    const links0 = x(i) / B * vak.width + (vak.left - kaderVak.left);
    tip.style.left = (links0 + tip.offsetWidth + 20 > kaderVak.width ? links0 - tip.offsetWidth - 12 : links0 + 12) + "px";
    tip.style.top = "14px";
  };
  figuur.onmouseleave = () => { tip.hidden = true; gids.setAttribute("visibility", "hidden"); };

  // Vergelijken: klik op een lijn of op de tekst ernaast om alle stelsels van dat tabblad te markeren; de rest wordt veel lichter getekend.
  if (metNaam) {
    const bestaat = [...figuur.querySelectorAll("[data-s]")].some(el => el.dataset.s === markeerTab);
    if (!bestaat) markeerTab = null;
    const pas = () => figuur.querySelectorAll("[data-s]").forEach(el => {
      el.style.opacity = markeerTab && el.dataset.s !== markeerTab ? "0.28" : "";
    });
    figuur.onclick = e => {
      const doel = e.target.closest("[data-s]");
      markeerTab = !doel || doel.dataset.s === markeerTab ? null : doel.dataset.s; // opnieuw klikken of naast de lijnen klikken: weer alles tonen
      pas();
    };
    pas();
  }
}

// Vergelijken: de plaats van de exportknop in eenheden van de tekening (1000 breed): de linkerkant, en de hoogte vanaf de onderkant met wat ruimte.
function exportknopVak() {
  const vak = element("grafiek"), rij = element("exportpng").parentElement, breedte = vak.clientWidth - 20; // zonder de witruimte links en rechts
  if (breedte <= 0) return null;
  const eenheid = 1000 / breedte;
  return { links: (rij.offsetLeft - vak.offsetLeft - 10 - 8) * eenheid, hoogte: (rij.offsetHeight + 6 + 2) * eenheid };
}

// Vergelijken: hoogte van de tekening (die is 1000 eenheden breed), zo dat het langste tabblad met invoer eronder nog op het scherm past.
const RUIMTE_INVOER = 358; // pixels: het invoerblok met 11 regels en de randen en marges tussen de grafiek en de onderkant van het scherm
function vergelijkHoogte() {
  const vak = element("grafiek"), breedte = vak.clientWidth - 20; // zonder de witruimte links en rechts
  if (breedte <= 0 || window.innerWidth < 1200) return 290;
  const boven = document.querySelector(".vastekop").offsetHeight + vak.getBoundingClientRect().top - element("verg").getBoundingClientRect().top;
  return Math.max(230, Math.min(420, window.innerHeight - boven - RUIMTE_INVOER)) * 1000 / breedte;
}

// Uitgebreid, met de grafiek, de totalen en de boxplot naast elkaar: de tabel bepaalt de hoogte en de tekeningen vullen hun blok.
// Geeft de vrije hoogte van het vak terug, of 0 als de blokken niet naast elkaar staan (zie css/stijl.css).
function vulHoogte(id) {
  const vak = element(id);
  return getComputedStyle(vak).flexGrow === "1" && getComputedStyle(vak.parentElement).flexDirection === "column" && vak.clientHeight ? Math.max(160, vak.clientHeight) : 0;
}

// Hoogte van de grafiek bij Scenario's. In de simpele weergave volgt die de hoogte van het venster, zodat de hele pagina
// op een full hd-scherm past (679 pixels: alles boven en onder de grafiek; een langere legenda komt daar nog bij). Staan de blokken onder elkaar, dan heeft dat geen zin.
function scenarioHoogte() {
  if (!document.body.classList.contains("eenvoudig") || window.innerWidth <= 900) return 380;
  const extraLegenda = Math.max(0, element("legenda2").offsetHeight - 26);
  return Math.max(200, Math.min(366, window.innerHeight - 679 - extraLegenda));
}

// Boxplot per stelsel: de streep in het vak is de mediaan (het getal erboven), het vak loopt van het 25e tot 75e percentiel, de lijnen van het 10e tot 90e.
// waarden: [10e, mediaan, 90e, 25e, 75e percentiel]
// groepen: [{ naam, balken: [{ naam, kleur, waarden: [laag, mediaan, hoog, q1, q3] }] }]
// Een diagram van gewone breedte heeft plaats voor 10 staven. Zijn het er meer, dan wordt de tekening naar verhouding breder
// (staven: het aantal staven waarop de breedte wordt afgestemd) en scrolt hij als hij niet op het scherm past.
const MAX_STAVEN = 10, STAAFBREEDTE = 38; // 10 staven van 38 pixels: de kleinste breedte van een diagram
function staafGrafiek(titel, groepen, metLegenda, altijdWaarde, legendaFilter = () => true, breedtePx = 0, staven = 0, hoogte = 300) {
  const compact = breedtePx > 0; // naast de grafiek: echte breedte en grotere cijfers
  const B = compact ? Math.max(280, breedtePx) : 520 * Math.max(1, staven / MAX_STAVEN), H = hoogte, links = compact ? 74 : 64, rechts = 12, boven = 26, onder = 44;
  const schaal = mooieSchaal(0, Math.max(1, ...groepen.flatMap(g => g.balken.map(b => b.waarden[2]))));
  const y = w => H - onder - (w / schaal.max) * (H - boven - onder);
  const ruimte = compact ? 20 : 0; // smalle diagrammen: iets ruimte tussen de as en de eerste staaf, zodat labels de aslabels niet raken
  const breedteGroep = (B - links - rechts - ruimte) / groepen.length;
  let svg = `<svg viewBox="0 0 ${B} ${H}" width="100%" role="img" aria-label="${veilig(titel)}" style="display:block${staven > MAX_STAVEN ? `;min-width:${staven * STAAFBREEDTE}px` : ""}">`;
  schaal.ticks.forEach(w => {
    svg += `<line x1="${links}" x2="${B - rechts}" y1="${y(w)}" y2="${y(w)}" style="stroke:var(--lijn)"${w === 0 ? "" : ' stroke-dasharray="2 4"'}/>` +
      `<text x="${links - 8}" y="${y(w) + 4}" text-anchor="end">${kortBedrag(w)}</text>`;
  });
  groepen.forEach((g, gi) => {
    const midden = links + ruimte + breedteGroep * (gi + 0.5), n = g.balken.length;
    const breedte = Math.min(56, breedteGroep * 0.7 / n), tussen = Math.min(8, breedte * 0.2);
    const begin = midden - (n * breedte + (n - 1) * tussen) / 2;
    g.balken.forEach((b, bi) => {
      const [laag, mediaan, hoog, q1 = laag, q3 = hoog] = b.waarden, x0 = begin + bi * (breedte + tussen), xm = x0 + breedte / 2;
      const kap = Math.min(6, breedte / 3);
      svg += `<g><title>${veilig(g.naam)} – ${veilig(b.naam)}: mediaan ${euroRond(mediaan)} (10%: ${euroRond(laag)}, 25%: ${euroRond(q1)}, 75%: ${euroRond(q3)}, 90%: ${euroRond(hoog)})</title>` +
        `<line x1="${xm}" x2="${xm}" y1="${y(laag)}" y2="${y(q1)}" style="stroke:var(--tekst)" stroke-width="1.6"/>` +
        `<line x1="${xm}" x2="${xm}" y1="${y(q3)}" y2="${y(hoog)}" style="stroke:var(--tekst)" stroke-width="1.6"/>` +
        `<line x1="${xm - kap}" x2="${xm + kap}" y1="${y(laag)}" y2="${y(laag)}" style="stroke:var(--tekst)" stroke-width="1.6"/>` +
        `<line x1="${xm - kap}" x2="${xm + kap}" y1="${y(hoog)}" y2="${y(hoog)}" style="stroke:var(--tekst)" stroke-width="1.6"/>` +
        `<rect x="${x0}" y="${y(q3)}" width="${breedte}" height="${Math.max(1, y(q1) - y(q3))}" rx="2" fill="${b.kleur}" fill-opacity="${b.licht ? ".4" : ".88"}" style="stroke:var(--tekst)" stroke-width="1.2"/>` +
        `<line x1="${x0}" x2="${x0 + breedte}" y1="${y(mediaan)}" y2="${y(mediaan)}" style="stroke:var(--tekst)" stroke-width="2.4"/>` +
        (breedte >= 46 || altijdWaarde ? `<text x="${xm}" y="${y(hoog) - 6}" text-anchor="middle" style="fill:var(--tekst);font-weight:600${breedte < 46 && !compact ? ";font-size:10.5px" : ""}">${breedte < 46 || compact ? kortBedrag(mediaan).replace("€ ", "") : kortBedrag(mediaan)}</text>` : "") + `</g>`;
    });
    const regels = compact ? g.naam.split(/ – | |(?<=-)/) : g.naam.split(" – "); // smalle diagrammen: elk woord op een eigen regel, zodat de namen niet overlappen
    svg += `<text x="${midden}" y="${H - 26 + (regels.length > 1 ? 0 : 8)}" text-anchor="middle"${compact ? ' style="font-size:12px"' : ""}>${regels.map((r, i) => `<tspan x="${midden}" dy="${i ? 14 : 0}">${veilig(r)}</tspan>`).join("")}</text>`;
  });
  // Legenda: bij "alle" de unieke staven van alle groepen, anders de staven van de eerste groep.
  const legendaBalken = metLegenda === "alle"
    ? groepen.flatMap(g => g.balken).filter((b, i, rij) => rij.findIndex(x => x.naam === b.naam) === i).filter(legendaFilter) : groepen[0].balken.filter(legendaFilter);
  const legenda = metLegenda
    ? `<div class="staaflegenda">${legendaBalken.map(b => `<span><i style="background:${b.kleur};opacity:${b.licht ? ".4" : "1"}"></i>${veilig(b.naam)}</span>`).join("")}</div>` : "";
  return `<div class="w"><h3>${veilig(titel)}</h3>${svg}</svg>${legenda}</div>`;
}

// Rijen van vatSpreidingSamen in de volgorde van toonSpreiding: belasting 2029, belasting huidig, netto 2029, eind huidig, belasting VAB, eind VAB.
function tekenSpreidingTab([bel2029, belHuidig, netto, eindHuidig, belVab, eindVab, bruto, belNetto, belGeen, eindGeen], st = new Set(["2029", "huidig", "vab"])) {
  const groep = (naam, kleur, rij) => ({ naam, balken: [{ naam, kleur, waarden: rij.waarden }] });
  const groep2029 = { naam: "2029-stelsel", balken: [
    { naam: "2029 bruto (vóór uitgestelde belasting)", kleur: STELSELKLEUR.bruto2029, waarden: bruto.waarden },
    { naam: "2029 netto (na uitgestelde belasting)", kleur: STELSELKLEUR["2029"], waarden: netto.waarden }] };
  const zonderEigenNaam = b => b.naam !== "Huidig stelsel" && b.naam !== "VAB" && b.naam !== "Zonder belasting"; // staan al onder de staaf
  const belasting2029 = { naam: "2029-stelsel", balken: [
    { naam: "2029 (zonder uitgestelde belasting)", kleur: STELSELKLEUR.bruto2029, waarden: bel2029.waarden },
    { naam: "2029 incl. uitgestelde belasting", kleur: STELSELKLEUR["2029"], waarden: belNetto.waarden }] };
  const eenvoudig = document.body.classList.contains("eenvoudig");
  const breedteVan = id => (element(id).clientWidth || 370) - 34;
  const eindGroepen = [[groep2029, "2029"], [groep("Huidig stelsel", STELSELKLEUR.huidig, eindHuidig), "huidig"], [groep("VAB", STELSELKLEUR.vab, eindVab), "vab"], [groep("Zonder belasting", STELSELKLEUR.geen, eindGeen), "geen"]].filter(([, id]) => st.has(id)).map(([x]) => x);
  // Uitgebreid staan de boxplots naast de tabellen: ze worden getekend op de echte breedte van hun kolom.
  const mcBreedte = (eenvoudig ? element("mcgrafieken").clientWidth : parseFloat(getComputedStyle(element("mcgrafieken")).gridTemplateColumns)) || 370;
  element("mcgrafieken").innerHTML =
    staafGrafiek("Belasting over de hele periode", [[belasting2029, "2029"], [groep("Huidig stelsel", STELSELKLEUR.huidig, belHuidig), "huidig"], [groep("VAB", STELSELKLEUR.vab, belVab), "vab"], [groep("Zonder belasting", STELSELKLEUR.geen, belGeen), "geen"]].filter(([, id]) => st.has(id)).map(([x]) => x), "alle", true, zonderEigenNaam, eenvoudig ? 0 : mcBreedte - 2) +
    staafGrafiek("Eindvermogen", eindGroepen, "alle", true, zonderEigenNaam, mcBreedte - 2, 0, eenvoudig ? Math.min(300, scenarioHoogte() - 26) : 300);
  // Uitgebreide weergave: dezelfde boxplot staat ook naast de grafiek met de waardeontwikkeling.
  const eindplot = hoogte => { element("eindgrafiek").innerHTML = staafGrafiek("Eindvermogen", eindGroepen, "alle", true, zonderEigenNaam, breedteVan("eindgrafiek"), 0, hoogte); };
  if (eenvoudig) { element("eindgrafiek").innerHTML = ""; return; }
  eindplot(300);
  const vak = element("eindsimvak");
  if (!vulHoogte("eindsimvak")) return;
  // De hoogte van de legenda is pas na het tekenen bekend: daarna nog eens, met precies de hoogte die overblijft.
  const over = vak.getBoundingClientRect().bottom - element("eindgrafiek").lastElementChild.getBoundingClientRect().bottom;
  eindplot(Math.max(160, Math.floor(300 + over)));
}
