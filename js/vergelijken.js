// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Tabblad Vergelijken: stelselkeuze, invoertabel, uitkomsten naast elkaar.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

function toonTabkeuze() {
  const stelsels = STELSELS.map(([id, naam]) =>
    `<label><input type="checkbox" data-stelsel="${id}" ${gekozenStelsels.has(id) ? "checked" : ""} ${gekozenStelsels.size <= 1 && gekozenStelsels.has(id) ? "disabled" : ""}> ${naam}</label>`).join("");
  const tabs = tabbladen.map((tab, i) =>
    `<span class="vgtab" draggable="true" data-pos="${i}">${i > 0 ? `<span class="pijl" data-van="${i}" data-r="-1" title="Naar voren verplaatsen">◀</span>` : ""}<label><input type="checkbox" data-i="${i}" ${tab.inVergelijking === false ? "" : "checked"}> ${veilig(tab.naam)}</label>${i < tabbladen.length - 1 ? `<span class="pijl" data-van="${i}" data-r="1" title="Naar achteren verplaatsen">▶</span>` : ""}</span>`).join("");
  element("tabkeuze").innerHTML = `<b>Stelsels</b><div class="vgkeuzes">${stelsels}</div><b>Scenario's</b><div class="vgkeuzes">${tabs}</div>`;
  [...element("tabkeuze").querySelectorAll(".pijl[data-van]")].forEach(pijl => {
    pijl.onclick = () => verplaats(+pijl.dataset.van, +pijl.dataset.van + +pijl.dataset.r);
  });
  [...element("tabkeuze").querySelectorAll(".vgtab")].forEach(vak => {
    vak.ondragstart = gebeurtenis => gebeurtenis.dataTransfer.setData("text/plain", vak.dataset.pos);
    vak.ondragover = gebeurtenis => gebeurtenis.preventDefault();
    vak.ondrop = gebeurtenis => {
      gebeurtenis.preventDefault();
      verplaats(+gebeurtenis.dataTransfer.getData("text/plain"), +vak.dataset.pos);
    };
  });
  [...element("tabkeuze").querySelectorAll("input[data-stelsel]")].forEach(vak => {
    vak.onchange = () => {
      vak.checked ? gekozenStelsels.add(vak.dataset.stelsel) : gekozenStelsels.delete(vak.dataset.stelsel);
      try { localStorage.setItem(STELSELOPSLAG, JSON.stringify([...gekozenStelsels])); } catch (e) { /* alleen in geheugen */ }
      toonVergelijking();
    };
  });
  [...element("tabkeuze").querySelectorAll("input[data-i]")].forEach(vak => {
    vak.onchange = () => {
      tabbladen[+vak.dataset.i].inVergelijking = vak.checked;
      bewaar();
      toonVergelijking();
    };
  });
}

// Het vinkje voor een vast gemiddeld rendement hoort alleen bij de gekozen bron: de dataset bij historische data, de verdeling bij normaal of Student-t.
function vastRendementRelevant(id) {
  const bron = element("bron").value;
  if (id === "gemrend") return bron === "historisch" && heeftData();
  if (id === "gemmu") return bron === "normaal" || bron === "student";
  return true;
}

function toonVergelijking() {
  wisVergelijkMax();
  toonTabkeuze(); // staat in de vaste balk, dus ook zonder data zichtbaar
  if (!kanRekenen()) {
    stopSimulaties();
    element("vi").innerHTML = "";
    element("vitabs").innerHTML = "";
    element("vt").innerHTML = `<tbody><tr><td>${GEEN_DATA}</td></tr></tbody>`;
    element("grafiek").innerHTML = "";
    element("vgrafieken").innerHTML = "";
    return;
  }
  // Alleen de aangevinkte tabbladen doen mee in tabel en grafiek.
  const zichtbaar = tabbladen.map((tab, index) => ({ tab, index })).filter(({ tab }) => tab.inVergelijking !== false);
  if (!zichtbaar.length) {
    stopSimulaties();
    element("vi").innerHTML = "";
    element("vitabs").innerHTML = "";
    element("vt").innerHTML = "<tbody><tr><td>Vink minstens één scenario aan om te vergelijken.</td></tr></tbody>";
    element("vgrafieken").innerHTML = "";
    element("grafiek").innerHTML = "";
    return;
  }
  const resultaten = zichtbaar.map(({ tab, index }) => {
    vulVelden(tab);
    const p = leesInvoer();
    return { naam: tab.naam, vast: heeftVastRendement(p), index: tab.id ?? index, V0: p.V0 + p.S0, p, u: uitkomstVan(p) };
  });
  const systemen = STELSELS.filter(([id]) => gekozenStelsels.has(id));
  const eenvoudig = document.body.classList.contains("eenvoudig");
  const rijen = [
    ...(eenvoudig ? SIMPELE_GROEPEN : VERGELIJKGROEPEN).flatMap(([titel, alleIds]) => {
      const ids = alleIds.filter(id => !id.startsWith("#") && vastRendementRelevant(id));
      // Uitgebreid: bij inleg en onttrekkingen staan dezelfde kopjes en korte namen als in het invoerformulier.
      const metKopjes = !eenvoudig && alleIds.some(id => id.startsWith("#")) && ids.some(id => id in KORTE_NAMEN);
      const inhoud = metKopjes ? alleIds.filter((id, i) => {
        if (!id.startsWith("#")) return ids.includes(id);
        const einde = alleIds.findIndex((v, k) => k > i && v.startsWith("#"));
        return alleIds.slice(i + 1, einde < 0 ? undefined : einde).some(v => ids.includes(v)); // geen kopje zonder velden
      }) : ids;
      return ids.length ? [blok(titel, false, true), ...inhoud.map(id => {
        if (id.startsWith("#")) return blok(id.slice(1), false, true, true);
        if (id === "@inleg") {
          return invoerRij("Eenmalige inleg", zichtbaar.map(({ tab }) =>
            veilig(inleggenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}`).join("; ") || "geen")));
        }
        if (id === "@aflossing") {
          return invoerRij("Extra aflossingen", zichtbaar.map(({ tab }) =>
            veilig(aflossingenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}${+e.spaar > 0 ? " (" + e.spaar + "% spaargeld)" : ""}`).join("; ") || "geen")));
        }
        if (id === "@eenmalig") {
          return invoerRij("Eenmalige onttrekking", zichtbaar.map(({ tab }) =>
            veilig(eenmaligenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}${+e.herbeleg > 0 ? " (herbeleg " + e.herbeleg + "%)" : ""}`).join("; ") || "geen")));
        }
        const [, label, standaard, soort] = SIMVELDEN.find(veld => veld[0] === id);
        return invoerRij((metKopjes && KORTE_NAMEN[id]) || (eenvoudig && SIMPELE_NAMEN[id]) || label, zichtbaar.map(({ tab }) => {
          const waarde = tab.waarden[id] ?? standaard;
          return soort === "checkbox" ? (+waarde >= 1 ? "ja" : "nee") : soort === "jaar" && !+waarde ? "geen" : veilig(waarde);
        }), id);
      })] : [];
    }),
  ];
  const kopInvoer = `<thead><tr><th></th>${zichtbaar.map(({ tab, index }) => `<th colspan="${systemen.length}" class="scheid wijzigbaar" data-naamtab="${index}" title="Dubbelklik om de naam te wijzigen">${veilig(tab.naam)}</th>`).join("")}</tr></thead>`;
  toonInvoertabel(kopInvoer, rijen, zichtbaar, systemen);
  laatsteResultaten = resultaten;
  tekenGrafiek(); // de getoonde reeks is snel berekend; de simulaties volgen daarna
  toonVergelijkSpreiding(resultaten, zichtbaar);
}

// Invoertabel: de groepen staan als tabbladen boven de tabel; alleen de regels van de gekozen groep zijn te zien.
let vergelijkTab = leesBlokTab(VERGELIJKTABOPSLAG);
function toonInvoertabel(kop, rijen, zichtbaar, systemen) {
  const groepen = [];
  rijen.forEach(rij => { if (rij.titel && !rij.sub) groepen.push({ titel: rij.titel, rijen: [] }); else groepen[groepen.length - 1].rijen.push(rij); });
  const teken = () => {
    const open = groepen.find(g => g.titel === vergelijkTab) || groepen[0]; // in de simpele weergave ontbreken groepen zonder velden
    tekenBlokTabs(element("vitabs"), groepen.map(g => g.titel), open.titel, titel => { vergelijkTab = titel; bewaarBlokTab(VERGELIJKTABOPSLAG, titel); teken(); });
    // Uitroepteken bij de groepen waarin minstens één regel per scenario verschilt (dezelfde regels zijn geel in de tabel).
    [...element("vitabs").children].forEach((knop, i) => {
      if (!groepen[i].rijen.some(rij => rij.anders)) return;
      knop.classList.add("verschilt");
      knop.title = "De invoer is niet in alle scenario's gelijk";
    });
    element("vi").innerHTML = `${kop}<tbody>${vergelijkRijen(open.rijen, zichtbaar, systemen)}</tbody>`;
  };
  teken();
}

// Vult de resultatentabel en de boxplots. Ontbreken er nog simulaties, dan worden die eerst op de achtergrond doorgerekend;
// intussen staan er puntjes in de tabel en een vlak met de voortgang over de boxplots.
function toonVergelijkSpreiding(resultaten, zichtbaar) {
  resultaten.forEach(x => { x.spreiding = x.vast ? null : spreidingVan(x.p); });
  toonVergelijkResultaten(resultaten, zichtbaar);
  const compleet = resultaten.every(x => x.vast || x.spreiding);
  if (compleet) tekenSpreidingVergelijking(resultaten);
  rekenSimulaties(resultaten.map(x => x.p), "vgbezig", () => toonVergelijkSpreiding(resultaten, zichtbaar));
}

// Bouwstenen voor de tabellen. Blokkop; bij resultaatblokken staan de kopjes 2029-stelsel en huidig stelsel in dezelfde regel.
const blok = (titel, metStelsels = false, invoer = false, sub = false) => ({ titel, metStelsels, invoer, sub });
// Invoerrij: één waarde per tabblad, over alle kolommen van dat tabblad.
const invoerRij = (label, waarden, veld = null) => ({ label, waarden, veld, invoer: true, anders: new Set(waarden).size > 1 });
// Resultaatrij: per tabblad een rijtje [2029-stelsel, huidig stelsel, VAB].
const duoRij = (label, paren) => ({ label, paren });

// Zet de rijen om naar HTML; de kolommen zijn de tabbladen, met per tabblad één kolom per gekozen stelsel.
function vergelijkRijen(rijen, zichtbaar, systemen) {
  const kolommen = 1 + systemen.length * zichtbaar.length;
  const kopStelsels = zichtbaar.map(() => systemen.map(([, naam], k) => `<th${k === 0 ? ' class="scheid"' : ""}>${naam}</th>`).join("")).join("");
  const cellen = rij => rij.titel && rij.metStelsels ? `<tr class="blok"><th>${rij.titel}</th>${kopStelsels}</tr>` : rij.titel ? `<tr class="blok${rij.sub ? " sub" : ""}${rij.invoer ? " invoer" : ""}"><th colspan="${kolommen}">${rij.titel}</th></tr>`
    : rij.waarden ? `<tr class="${rij.anders ? "anders " : ""}invoer"><td>${rij.label}</td>${rij.waarden.map((w, k) => rij.veld
      ? `<td colspan="${systemen.length}" class="scheid wijzigbaar" data-tab="${zichtbaar[k].index}" data-veld="${rij.veld}" title="Klik om te wijzigen">${w === "" ? "0" : w}</td>`
      : `<td colspan="${systemen.length}" class="scheid">${w}</td>`).join("")}</tr>`
    : `<tr><td>${rij.label}</td>${rij.paren.map(cellenVan => cellenVan.map((c, k) => `<td${k === 0 ? ' class="scheid"' : ""}>${c}</td>`).join("")).join("")}</tr>`;
  return rijen.map(cellen).join("");
}

function toonVergelijkResultaten(resultaten, zichtbaar) {
  // Rijen van vatSpreidingSamen: 0 belasting 2029, 1 belasting huidig, 2 bruto 2029, 3 netto 2029, 4 eindvermogen huidig,
  // 5 belasting VAB, 6 eindvermogen VAB. Huidig stelsel en VAB kennen geen uitgestelde belasting: bruto en netto zijn gelijk.
  const systemen = STELSELS.filter(([id]) => gekozenStelsels.has(id));
  const MAX_TABBLADEN_MET_PERCENTAGE = 2; // bij 3 of meer tabbladen geen procentuele verschillen
  const tabbladenVergelijken = zichtbaar.length >= 2 && zichtbaar.length <= MAX_TABBLADEN_MET_PERCENTAGE;
  const referentie = gekozenStelsels.has("huidig") ? "huidig" : systemen[0][0];
  const rijen = [
    blok("Gekozen reeks rendementen", true),
    // Per rij: de waarde per stelsel. Het verschil in procenten is ten opzichte van het huidige stelsel,
    // of van het eerste gekozen stelsel als het huidige stelsel niet is gekozen.
    ...[
      ["Totaal belasting", x => ({ "2029": x.u.belasting2029, huidig: x.u.belastingHuidig, vab: x.u.belastingVab, geen: x.u.belastingGeen }), null, true],
      ["Bruto eindvermogen", x => ({ "2029": x.u.eind2029, huidig: x.u.eindHuidig, vab: x.u.eindVab, geen: x.u.eindGeen }), null, false],
      ["Netto eindvermogen (na uitgestelde belasting)", x => ({ "2029": x.u.eind2029 - x.u.latent, huidig: x.u.eindHuidig, vab: x.u.eindVab, geen: x.u.eindGeen }), null, false],
      ...(resultaten.some(x => x.u.aflossing > 0) ? ["RESTSCHULD"] : []),
      "MEDIAAN",
      ["Mediaan belasting", x => ({ "2029": x.spreiding[0], huidig: x.spreiding[1], vab: x.spreiding[5], geen: x.spreiding[12] }), "m", true],
      ["Mediaan bruto eindvermogen", x => ({ "2029": x.spreiding[2], huidig: x.spreiding[4], vab: x.spreiding[6], geen: x.spreiding[13] }), "m", false],
      ["Mediaan netto eindvermogen", x => ({ "2029": x.spreiding[3], huidig: x.spreiding[4], vab: x.spreiding[6], geen: x.spreiding[13] }), "m", false],
    ].flatMap(def => {
      if (def === "MEDIAAN") {
        const aantallen = [...new Set(resultaten.map(x => x.p.sims))].map(n => n.toLocaleString("nl-NL")); // meestal voor alle tabbladen gelijk
        element("vgspreidingkop").textContent = `Spreiding over ${aantallen.join(" / ")} simulaties`;
        return [blok(`Mediaan over alle simulaties (${aantallen.join(" / ")} simulaties)`, true)];
      }
      if (def === "RESTSCHULD") return [duoRij("Restschuld (niet van het eindvermogen afgetrokken)", resultaten.map(x => systemen.map(() => euroRond(x.u.restschuld))))];
      const [label, waarden, soort, laagIsGoed] = def;
      return [duoRij(label, resultaten.map(x => {
        if (soort === "m" && x.vast) return systemen.map(() => "–"); // vast rendement: geen spreiding
        if (soort === "m" && !x.spreiding) return systemen.map(() => "…"); // nog aan het doorrekenen
        const eerste = resultaten[0], metEerste = eerste !== x && tabbladenVergelijken && !(soort === "m" && !eerste.spreiding);
        const w = waarden(x), w0 = metEerste ? waarden(eerste) : null;
        const getal = s => (soort === "m" ? w[s].mediaan : w[s]);
        const getal0 = s => (soort === "m" ? w0[s].mediaan : w0[s]);
        const tekst = s => (soort === "m" ? w[s][2] : euroRond(w[s]));
        return systemen.map(([s]) => {
          const t = s === "2029" && laagIsGoed ? nadruk(tekst(s)) : tekst(s); // belasting in het 2029-stelsel valt extra op
          if (systemen.length === 1) { // één stelsel: de tabbladen vergelijken met het eerste tabblad
            return !metEerste ? t : metVerschil(t, getal(s), getal0(s), laagIsGoed);
          }
          return s === referentie ? t : metVerschil(t, getal(s), getal(referentie), laagIsGoed);
        });
      }))];
    }),
    duoRij("Kans op eindvermogen van €0 of minder", resultaten.map(x => systemen.map(([s]) => {
      if (x.vast) return "–";
      if (!x.spreiding) return "…";
      const k = x.spreiding[{ "2029": 7, huidig: 8, vab: 9, geen: 14 }[s]];
      return k.kans > 0 ? `<b class="neg">${tekstKans(k.kans)}</b>` : tekstKans(k.kans);
    }))),
  ];
  const kopNamen = zichtbaar.map(({ tab }) => `<th colspan="${systemen.length}" class="scheid">${veilig(tab.naam)}</th>`).join("");
  element("vt").innerHTML = `<thead><tr><th></th>${kopNamen}</tr></thead><tbody>${vergelijkRijen(rijen, zichtbaar, systemen)}</tbody>`;
  voegMaxRijenToe();
}

// Dubbelklik op een tabbladnaam in de invoertabel van Vergelijken om het tabblad te hernoemen.
function hernoemInVergelijking(cel) {
  if (cel.querySelector("input")) return;
  const tab = tabbladen[+cel.dataset.naamtab];
  const veld = document.createElement("input");
  veld.type = "text";
  veld.maxLength = 40;
  veld.value = tab.naam;
  veld.setAttribute("aria-label", "Naam van het scenario");
  veld.style.cssText = "width:100%;min-width:8em;text-align:center";
  cel.textContent = "";
  cel.appendChild(veld);
  let klaar = false;
  const stop = opslaan => {
    if (klaar) return;
    klaar = true;
    if (opslaan) { tab.naam = veld.value.trim() || "Naamloos"; bewaar(); }
    toonTabs();
    toonVergelijking(); // namen staan ook in tabellen en grafieken
  };
  veld.onkeydown = e => { if (e.key === "Enter") stop(true); if (e.key === "Escape") stop(false); };
  veld.onblur = () => stop(true);
  veld.focus();
  veld.select();
}

function tekenSpreidingVergelijking(alle) {
  const resultaten = alle.filter(x => !x.vast); // tabbladen met een vast rendement hebben geen spreiding en dus geen boxplot
  if (!resultaten.length) {
    element("vgrafieken").innerHTML = `<p class="zacht">Alle scenario's rekenen met een vast rendement. Dan is er geen spreiding en dus geen boxplot.</p>`;
    return;
  }
  const balken = (s, a, b, c, d, metBruto, brutoRij = 2, naamBruto = "2029 bruto (vóór uitgestelde belasting)", naamNetto = "2029 netto (na uitgestelde belasting)") => [
    ...(metBruto && gekozenStelsels.has("2029") ? [{ naam: naamBruto, kleur: STELSELKLEUR.bruto2029, waarden: s[brutoRij].waarden }] : []),
    ...(gekozenStelsels.has("2029") ? [{ naam: metBruto ? naamNetto : "2029-stelsel", kleur: STELSELKLEUR["2029"], waarden: s[a].waarden }] : []),
    ...(gekozenStelsels.has("huidig") ? [{ naam: "Huidig stelsel", kleur: STELSELKLEUR.huidig, waarden: s[b].waarden }] : []),
    ...(gekozenStelsels.has("vab") ? [{ naam: "VAB", kleur: STELSELKLEUR.vab, waarden: s[c].waarden }] : []),
    ...(gekozenStelsels.has("geen") ? [{ naam: "Zonder belasting", kleur: STELSELKLEUR.geen, waarden: s[d].waarden }] : [])];
  const diagrammen = [
    ["Belasting over de hele periode", resultaten.map(x => ({ naam: x.naam, balken: balken(x.spreiding, 11, 1, 5, 12, true, 0, "2029 (zonder uitgestelde belasting)", "2029 incl. uitgestelde belasting") }))],
    ["Eindvermogen", resultaten.map(x => ({ naam: x.naam, balken: balken(x.spreiding, 3, 4, 6, 13, true) }))],
    ["Bruto en netto eindvermogen naast elkaar", brutoNettoGroepen(resultaten)],
  ];
  // Bij meer dan 10 staven worden alle diagrammen breder, zodat er minder naast elkaar staan.
  const staven = Math.max(...diagrammen.map(([, groepen]) => groepen.reduce((som, g) => som + g.balken.length, 0)));
  element("vgrafieken").style.setProperty("--diagrambreedte", `${Math.max(MAX_STAVEN, staven) * STAAFBREEDTE}px`);
  element("vgrafieken").innerHTML = diagrammen.map(([titel, groepen]) => staafGrafiek(titel, groepen, true, true, undefined, 0, staven)).join("");
}

// Bruto = eindvermogen vóór uitgestelde belasting (alleen bij het 2029-stelsel verschilt dat van netto).
// Eén tabblad: per bruto en netto de stelsels naast elkaar.
// Meerdere tabbladen: per stelsel (2029 apart bruto en netto) de tabbladen naast elkaar.
function brutoNettoGroepen(resultaten) {
  const stelsels = [["2029", "2029-stelsel", 2, 3], ["huidig", "Huidig stelsel", 4, 4], ["vab", "VAB", 6, 6], ["geen", "Zonder belasting", 13, 13]].filter(x => gekozenStelsels.has(x[0]));
  // Bij meerdere stelsels alleen het 2029-stelsel (het enige met een verschil tussen bruto en netto), als dat gekozen is.
  if (stelsels.length > 1 && stelsels[0][0] === "2029") stelsels.length = 1;
  if (resultaten.length === 1) {
    const s = resultaten[0].spreiding;
    return [["bruto", 2], ["netto", 3]].map(([soort, rij]) => ({ naam: soort,
      balken: stelsels.map(x => ({ naam: x[1], kleur: STELSELKLEUR[x[0]], waarden: s[x[rij]].waarden })) }));
  }
  const groepen = [];
  stelsels.forEach(([sleutel, naam, bruto, netto]) => {
    const maak = (titel, rij) => ({ naam: titel, balken: resultaten.map((r, i) => ({ naam: r.naam, kleur: KLEUREN[i % KLEUREN.length], waarden: r.spreiding[rij].waarden })) });
    if (bruto === netto) groepen.push(maak(naam, netto));
    else { groepen.push(maak(naam + " – bruto", bruto)); groepen.push(maak(naam + " – netto", netto)); }
  });
  return groepen;
}
