// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Tabblad Vergelijken: stelselkeuze, invoertabel, uitkomsten naast elkaar.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

function toonTabkeuze() {
  const stelsels = STELSELS.map(([id, naam]) =>
    `<label><input type="checkbox" data-stelsel="${id}" ${gekozenStelsels.has(id) ? "checked" : ""} ${gekozenStelsels.size <= 1 && gekozenStelsels.has(id) ? "disabled" : ""}> ${naam}</label>`).join("");
  const pijl = (i, richting, titel, teken) => `<span class="pijl" data-van="${i}" data-r="${richting}" title="${titel}">${teken}</span>`;
  const tabs = tabbladen.map((tab, i) => `<span class="vgtab" draggable="true" data-pos="${i}">`
    + (i > 0 ? pijl(i, -1, "Naar voren verplaatsen", "◀") : "")
    + `<label><input type="checkbox" data-i="${i}" ${tab.inVergelijking === false ? "" : "checked"}> ${veilig(tab.naam)}</label>`
    + (i < tabbladen.length - 1 ? pijl(i, 1, "Naar achteren verplaatsen", "▶") : "") + "</span>").join("");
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

function toonVergelijking() {
  wisVergelijkMax();
  toonTabkeuze(); // staat in de vaste balk, dus ook zonder data zichtbaar
  if (!kanRekenen()) {
    stopSimulaties();
    element("vi").innerHTML = "";
    element("vitabs").innerHTML = "";
    element("vt").innerHTML = `<tbody><tr><td>${GEEN_DATA}</td></tr></tbody>`;
    element("grafiek").innerHTML = "";
    element("vgrafieken").innerHTML = element("vm").innerHTML = "";
    return;
  }
  // Alleen de aangevinkte tabbladen doen mee in tabel en grafiek.
  const zichtbaar = tabbladen.map((tab, index) => ({ tab, index })).filter(({ tab }) => tab.inVergelijking !== false);
  if (!zichtbaar.length) {
    stopSimulaties();
    element("vi").innerHTML = "";
    element("vitabs").innerHTML = "";
    element("vt").innerHTML = "<tbody><tr><td>Vink minstens één scenario aan om te vergelijken.</td></tr></tbody>";
    element("vgrafieken").innerHTML = element("vm").innerHTML = "";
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
      const ids = alleIds.filter(id => !id.startsWith("#") && (id !== "gemmu" || vastRendementRelevant()));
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
            veilig(inleggenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}`).join("; ") || "geen")), null, "", id);
        }
        if (id === "@aflossing") {
          return invoerRij("Extra aflossingen", zichtbaar.map(({ tab }) =>
            veilig(aflossingenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}${e.uit ? " (" + e.uit + " uit spaargeld)" : ""}`).join("; ") || "geen")), null, "", id);
        }
        if (id === "@eenmalig") {
          return invoerRij("Eenmalige onttrekking", zichtbaar.map(({ tab }) =>
            veilig(eenmaligenVanTab(tab).filter(e => e.bedrag !== "").map(e => `${e.jaar}: ${e.bedrag}${+e.herbeleg > 0 ? " (herbeleg " + e.herbeleg + "%)" : ""}`).join("; ") || "geen")), null, "", id);
        }
        if (id.startsWith("@")) { // de volgende kolommen van de onttrekking per maand of per jaar
          return invoerRij("Daarna (jaar: bedrag)", zichtbaar.map(({ tab }) => veilig(stappenAlsTekst(stappenVanTab(tab, id.slice(1))) || "geen")), id.slice(1),
            "Vanaf welk jaar het bedrag verandert, bijvoorbeeld 2040: 2000; 2050: 0. Met 0 stopt de onttrekking.");
        }
        const [, label, standaard, soort] = SIMVELDEN.find(veld => veld[0] === id);
        return invoerRij((metKopjes && KORTE_NAMEN[id]) || (eenvoudig && SIMPELE_NAMEN[id]) || VERGELIJKNAMEN[id] || label, zichtbaar.map(({ tab }) => {
          const waarde = tab.waarden[id] ?? standaard;
          return soort === "checkbox" ? (+waarde >= 1 ? "ja" : "nee") : soort === "jaar" && !+waarde ? "geen" : veilig(waarde);
        }), id, label);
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
  invoerTeksten = groepen.flatMap(g => g.rijen.map(rij => rij.label || "").filter(Boolean));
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
  const toon = () => {
    resultaten.forEach(x => { x.spreiding = x.vast ? null : spreidingVan(x.p); });
    toonVergelijkResultaten(resultaten, zichtbaar);
    toonVergelijkMediaan(resultaten, zichtbaar);
    if (resultaten.every(x => x.vast || x.spreiding)) tekenSpreidingVergelijking(resultaten);
  };
  toon();
  rekenSimulaties(resultaten.map(x => x.p), "vgbezig", toon, () => toonVergelijkSpreiding(resultaten, zichtbaar));
}

// Bouwstenen voor de tabellen. Blokkop; bij resultaatblokken staan de kopjes 2029-stelsel en huidig stelsel in dezelfde regel.
const blok = (titel, metStelsels = false, invoer = false, sub = false) => ({ titel, metStelsels, invoer, sub });
// Invoerrij: één waarde per tabblad, over alle kolommen van dat tabblad.
// veld: het gegeven dat je in de tabel kunt wijzigen (null = niet hier); bron: het gegeven dat een ander scenario kan overnemen.
const invoerRij = (label, waarden, veld = null, uitleg = "", bron = veld) => ({ label, waarden, veld, uitleg, bron, invoer: true, anders: new Set(waarden).size > 1 });

// Knopje om de waarde van een scenario over te nemen in de andere scenario's die meedoen. Het staat in rijen die verschillen en in de cel die je wijzigt.
const overnemenKnop = (tab, bron) => `<button type="button" class="overnemen" data-van="${tab}" data-bron="${bron}" title="Neem deze waarde over in de andere scenario's" aria-label="Neem de waarde van ${veilig(tabbladen[tab].naam)} over in de andere scenario's">`
  + `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h15M15 5l4 4M20 15H5M9 19l-4-4"></path></svg></button>`;
const EENMALIGE_LIJSTEN = { "@inleg": ["inleggen", inleggenVanTab], "@aflossing": ["aflossingen", aflossingenVanTab], "@eenmalig": ["eenmalige", eenmaligenVanTab] };
function neemOver(van, bron) {
  const tab = tabbladen[van];
  const [naam, waarde] = EENMALIGE_LIJSTEN[bron] ? [EENMALIGE_LIJSTEN[bron][0], EENMALIGE_LIJSTEN[bron][1](tab)]
    : [bron, bron in STAPTABELLEN ? stappenVanTab(tab, bron) : tab.waarden[bron] ?? SIMVELDEN.find(([id]) => id === bron)[2]];
  tabbladen.forEach(ander => { if (ander !== tab && ander.inVergelijking !== false) ander.waarden[naam] = kopie(waarde); });
  bewaar();
  toonVergelijking();
}
// Resultaatrij: per tabblad een rijtje [2029-stelsel, huidig stelsel, VAB].
const duoRij = (label, paren) => ({ label, paren });

// Zet de rijen om naar HTML; de kolommen zijn de tabbladen, met per tabblad één kolom per gekozen stelsel.
function vergelijkRijen(rijen, zichtbaar, systemen) {
  const kolommen = 1 + systemen.length * zichtbaar.length;
  const scheid = k => (k === 0 ? ' class="scheid"' : ""); // een lijn vóór elk scenario
  const kopStelsels = zichtbaar.map(() => systemen.map(([, naam], k) => `<th${scheid(k)}>${naam}</th>`).join("")).join("");
  const knop = (rij, k) => (rij.anders && rij.bron ? overnemenKnop(zichtbaar[k].index, rij.bron) : "");
  const invoerCel = (rij, w, k) => rij.veld
    ? `<td colspan="${systemen.length}" class="scheid wijzigbaar" data-tab="${zichtbaar[k].index}" data-veld="${rij.veld}" title="Klik om te wijzigen">${w === "" ? "0" : w}${knop(rij, k)}</td>`
    : `<td colspan="${systemen.length}" class="scheid">${w}${knop(rij, k)}</td>`;
  const cellen = rij => {
    if (rij.titel && rij.metStelsels) return `<tr class="blok"><th>${rij.titel}</th>${kopStelsels}</tr>`;
    if (rij.titel) return `<tr class="blok${rij.sub ? " sub" : ""}${rij.invoer ? " invoer" : ""}"><th colspan="${kolommen}">${rij.titel}</th></tr>`;
    if (rij.waarden) return `<tr class="${rij.anders ? "anders " : ""}invoer"><td${rij.uitleg && rij.uitleg !== rij.label ? ` title="${rij.uitleg}"` : ""}>${rij.label}</td>${rij.waarden.map((w, k) => invoerCel(rij, w, k)).join("")}</tr>`;
    return `<tr><td>${rij.label}</td>${rij.paren.map(paar => paar.map((c, k) => `<td${scheid(k)}>${c}</td>`).join("")).join("")}</tr>`;
  };
  return rijen.map(cellen).join("");
}

function toonVergelijkResultaten(resultaten, zichtbaar) {
  // Alleen het 2029-stelsel kent uitgestelde belasting; bij de andere stelsels zijn bruto en netto gelijk.
  const systemen = STELSELS.filter(([id]) => gekozenStelsels.has(id));
  const MAX_TABBLADEN_MET_PERCENTAGE = 2; // bij 3 of meer tabbladen geen procentuele verschillen
  const tabbladenVergelijken = zichtbaar.length >= 2 && zichtbaar.length <= MAX_TABBLADEN_MET_PERCENTAGE;
  const referentie = gekozenStelsels.has("huidig") ? "huidig" : systemen[0][0];
  const rijen = [
    blok("Gekozen reeks rendementen", true),
    // Per rij: het label, de post in de uitkomsten van een stelsel, "m" bij een mediaan en of een lager bedrag gunstig is. Het verschil in procenten is ten opzichte van het huidige stelsel,
    // of van het eerste gekozen stelsel als het huidige stelsel niet is gekozen.
    ...[
      ["Totaal belasting", "belasting", null, true],
      ["Bruto eindvermogen", "eind", null, false],
      ["Netto eindvermogen (na uitgestelde belasting)", "netto", null, false],
      ...(resultaten.some(x => x.u.aflossing > 0) ? ["RESTSCHULD"] : []),
      "MEDIAAN",
      ["Mediaan belasting", "belasting", "m", true],
      ["Mediaan bruto eindvermogen", "bruto", "m", false],
      ["Mediaan netto eindvermogen", "netto", "m", false],
    ].flatMap(def => {
      if (def === "MEDIAAN") {
        const rekenend = resultaten.filter(x => !x.vast).find(x => x.spreiding?.aantal) || resultaten[0]; // het aantal is voor alle scenario's gelijk
        element("vgspreidingkop").textContent = `Spreiding over ${simulatieTekst(rekenend.p)}`;
        return [blok(`Mediaan over alle simulaties (${simulatieTekst(rekenend.p)})`, true)];
      }
      if (def === "RESTSCHULD") return [duoRij("Restschuld (niet van het eindvermogen afgetrokken)", resultaten.map(x => systemen.map(() => euroRond(x.u.restschuld))))];
      const [label, post, soort, laagIsGoed] = def;
      return [duoRij(label, resultaten.map(x => {
        if (soort === "m" && x.vast) return systemen.map(() => "–"); // vast rendement: geen spreiding
        if (soort === "m" && !x.spreiding) return systemen.map(() => "…"); // nog aan het doorrekenen
        const eerste = resultaten[0], metEerste = eerste !== x && tabbladenVergelijken && !(soort === "m" && !eerste.spreiding);
        const waarde = (van, s) => (soort === "m" ? vanStelsel(van.spreiding, s)[post].mediaan : vanStelsel(van.u, s)[post]);
        const getal = s => waarde(x, s), tekst = s => euroRond(getal(s));
        return systemen.map(([s]) => {
          const t = s === "2029" && laagIsGoed ? nadruk(tekst(s)) : tekst(s); // belasting in het 2029-stelsel valt extra op
          if (systemen.length === 1) { // één stelsel: de tabbladen vergelijken met het eerste tabblad
            return !metEerste ? t : metVerschil(t, getal(s), waarde(eerste, s), laagIsGoed);
          }
          return s === referentie ? t : metVerschil(t, getal(s), getal(referentie), laagIsGoed);
        });
      }))];
    }),
    duoRij(zichtbaar.some(({ tab }) => +tab.waarden.spaarMin > 0) ? "Kans dat hooguit je minimale spaargeld overblijft (zonder minimum: €0 of minder)" : "Kans op eindvermogen van €0 of minder", resultaten.map(x => systemen.map(([s]) => {
      if (x.vast) return "–";
      if (!x.spreiding) return "…";
      const k = vanStelsel(x.spreiding, s).kansNetto;
      return k.kans > 0 ? `<b class="neg">${tekstKans(k.kans)}</b>` : tekstKans(k.kans);
    }))),
  ];
  const kopNamen = zichtbaar.map(({ tab }) => `<th colspan="${systemen.length}" class="scheid">${veilig(tab.naam)}</th>`).join("");
  element("vt").innerHTML = `<thead><tr><th></th>${kopNamen}</tr></thead><tbody>${vergelijkRijen(rijen, zichtbaar, systemen)}</tbody>`;
  voegMaxRijenToe();
}

// De invoer, de resultaten en de mediane totalen krijgen dezelfde kolommen, zodat de lijnen tussen de tekst en de scenario's precies onder elkaar staan.
// De tekstkolom past bij de langste omschrijving, elk scenario bij de langste bedragen; de rest is een lege kolom rechts (zie css/stijl.css).
// Past het niet in de breedte, dan worden de scenario's eerst smaller en komen de percentages onder de bedragen (klasse krap); pas als ook dat
// niet past, schuiven de tabellen samen opzij. Staat een tabel niet onder de invoer (heel breed scherm), dan krijgt hij eigen kolommen.
const SCENARIOKOLOM = 210; // als er ruimte is; een naam als "50k 100pm onttrekking" past op één regel
const SCENARIOKOLOM_KRAP = 110; // minstens; lange namen lopen door op de volgende regel
const STELSELKOLOM_KRAP = 86; // minstens; "2029-stelsel" past op één regel
const TEKSTKOLOM_UITKOMSTEN = 270; // langere omschrijvingen van uitkomsten lopen door op de volgende regel
const TEKSTKOLOM_SMAL = 260; // hoogstens, op een smal scherm
let invoerTeksten = []; // de omschrijvingen van alle groepen in de invoertabel, ook van de tabbladen die dicht zijn
function lijnTabellenUit() {
  const invoerBlok = element("vginvoer"), uitkomsten = ["vt", "vm"].map(element);
  uitkomsten.forEach(tabel => tabel.querySelector("colgroup")?.remove());
  const aantal = uitkomsten[0].tHead?.rows[0].cells.length - 1, perScenario = gekozenStelsels.size;
  if (!aantal || !element("vi").offsetWidth) return;
  const onderInvoer = tabel => {
    const a = invoerBlok.getBoundingClientRect(), b = tabel.closest("details").getBoundingClientRect();
    return Math.abs(a.left - b.left) < 2 && Math.abs(a.width - b.width) < 2;
  };
  const samen = uitkomsten.filter(onderInvoer), los = uitkomsten.filter(tabel => !samen.includes(tabel));
  // De breedte die de teksten en de bedragen nodig hebben; per stelsel gelijk voor alle scenario's.
  const meet = (tabellen, tekst, krap) => {
    tabellen.forEach(tabel => tabel.classList.toggle("krap", krap));
    const nodig = Array(perScenario).fill(krap ? STELSELKOLOM_KRAP : 0);
    tabellen.filter(tabel => tabel.offsetWidth).forEach(tabel => {
      tabel.classList.add("meten");
      [...tabel.tBodies[0].rows].forEach(rij => [...rij.cells].forEach((cel, i) => {
        const breedte = cel.offsetWidth + 1; // 1: offsetWidth is afgerond
        if (i) nodig[(i - 1) % perScenario] = Math.max(nodig[(i - 1) % perScenario], breedte); else tekst = Math.max(tekst, Math.min(breedte, TEKSTKOLOM_UITKOMSTEN));
      }));
      tabel.classList.remove("meten");
    });
    if (window.innerWidth < 1000) tekst = Math.min(tekst, TEKSTKOLOM_SMAL);
    const bedragen = telOp(nodig, w => w), ruimte = Math.min(...tabellen.map(tabel => tabel.parentElement.clientWidth || Infinity));
    const deel = Math.floor((ruimte - tekst - 4) / aantal); // 4: de rand van de tabel en de lijn rechts
    if (!krap && deel < Math.max(bedragen, SCENARIOKOLOM_KRAP)) return meet(tabellen, tekst, true);
    const scenario = Math.max(bedragen, SCENARIOKOLOM_KRAP, Math.min(SCENARIOKOLOM, deel));
    return { tekst, scenario, stelsels: nodig.map(w => w + (scenario - bedragen) / perScenario) };
  };
  const zet = (tabel, { tekst, stelsels }) => {
    const breedtes = [tekst, ...Array.from({ length: aantal * perScenario }, (_, i) => stelsels[i % perScenario])];
    tabel.insertAdjacentHTML("afterbegin", `<colgroup>${breedtes.map(w => `<col style="width:${w}px">`).join("")}</colgroup>`);
  };
  const maten = meet(samen, breedsteInvoertekst(), false);
  element("verg").style.setProperty("--tekstkolom", `${maten.tekst}px`);
  element("verg").style.setProperty("--scenariokolom", `${maten.scenario}px`);
  samen.forEach(tabel => zet(tabel, maten));
  los.forEach(tabel => zet(tabel, meet([tabel], 0, false)));
}

function breedsteInvoertekst() {
  const cel = element("vi").querySelector("tbody td"), stijl = getComputedStyle(cel), potlood = document.createElement("canvas").getContext("2d"), vak = document.createElement("span");
  potlood.font = `650 ${stijl.fontSize} ${stijl.fontFamily}`; // zo vet als een regel die per scenario verschilt
  const breedtes = invoerTeksten.map(tekst => { vak.innerHTML = tekst; return potlood.measureText(vak.textContent.trim()).width; });
  return Math.ceil(Math.max(...breedtes) + parseFloat(stijl.paddingLeft) + parseFloat(stijl.paddingRight)) + 2;
}

// Totalen van de mediane simulatie van elk scenario, met dezelfde regels als bij Scenario's. Elk scenario heeft een eigen mediane simulatie:
// die met het middelste netto eindvermogen in het eerste gekozen stelsel.
const medianenOpen = new Set(); // regels die openstaan: "onttrokken", "kosten" en "belasting"
function toonVergelijkMediaan(resultaten, zichtbaar) {
  const systemen = STELSELS.filter(([id]) => gekozenStelsels.has(id)), [eerste, naam] = systemen[0];
  const kolommen = systemen.map(([id]) => 1 + ["2029", "huidig", "vab", "geen"].indexOf(id));
  const metAflossing = resultaten.some(x => x.u.aflossing > 0);
  const perScenario = resultaten.map(x => {
    const leeg = x.vast ? "–" : x.spreiding ? null : "…"; // vast rendement, of nog aan het doorrekenen
    const rijen = totalenRijen(leeg ? x.u : mediaanUitkomst(x.p, x.spreiding, eerste), gekozenStelsels.has("huidig"), medianenOpen, metAflossing);
    return rijen.map(rij => rij.blok || kolommen.map(k => leeg || rij[k]));
  });
  const rijen = totalenRijen(resultaten[0].u, false, medianenOpen, metAflossing).map((rij, i) => (rij.blok ? blok(rij.blok, true) : duoRij(rij[0], perScenario.map(cellen => cellen[i]))));
  const kopNamen = zichtbaar.map(({ tab }) => `<th colspan="${systemen.length}" class="scheid">${veilig(tab.naam)}</th>`).join("");
  element("vm").innerHTML = `<thead><tr><th></th>${kopNamen}</tr></thead><tbody>${vergelijkRijen(rijen, zichtbaar, systemen)}</tbody>`;
  koppelUitklapknoppen("vm", medianenOpen, () => toonVergelijkMediaan(resultaten, zichtbaar));
  element("vm").dataset.exporttitel = "Totalen van de mediane simulatie";
  element("vmtoelichting").textContent = `Per scenario de simulatie waarvan het netto eindvermogen (${naam}) precies in het midden ligt. Alle stelsels van dat scenario rekenen met de rendementen van die ene simulatie; het eindvermogen van de andere stelsels kan daardoor afwijken van hun eigen mediaan.`
    + (resultaten.some(x => x.vast) ? " Een scenario met een vast rendement heeft geen mediane simulatie." : "");
  lijnTabellenUit();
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
  // Per scenario de gekozen stelsels naast elkaar; het 2029-stelsel met en zonder uitgestelde belasting.
  const groepen = (post2029, post2029Met, naam2029, naam2029Met) => resultaten.map(x => ({ naam: x.naam,
    balken: STELSELS.filter(([id]) => gekozenStelsels.has(id)).flatMap(([id, naam]) => id === "2029" ? [
      { naam: naam2029, kleur: STELSELKLEUR.bruto2029, waarden: x.spreiding.nieuw[post2029].waarden },
      { naam: naam2029Met, kleur: STELSELKLEUR["2029"], waarden: x.spreiding.nieuw[post2029Met].waarden },
    ] : [{ naam, kleur: STELSELKLEUR[id], waarden: x.spreiding[id][post2029].waarden }]) }));
  const diagrammen = [
    ["Belasting over de hele periode", groepen("belasting", "belastingMetUitgesteld", "2029 (zonder uitgestelde belasting)", "2029 incl. uitgestelde belasting")],
    ["Eindvermogen", groepen("bruto", "netto", "2029 bruto (vóór uitgestelde belasting)", "2029 netto (na uitgestelde belasting)")],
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
  const stelsels = STELSELS.filter(([id]) => gekozenStelsels.has(id));
  // Bij meerdere stelsels alleen het 2029-stelsel (het enige met een verschil tussen bruto en netto), als dat gekozen is.
  if (stelsels.length > 1 && stelsels[0][0] === "2029") stelsels.length = 1;
  if (resultaten.length === 1) {
    return ["bruto", "netto"].map(soort => ({ naam: soort,
      balken: stelsels.map(([id, naam]) => ({ naam, kleur: STELSELKLEUR[id], waarden: vanStelsel(resultaten[0].spreiding, id)[soort].waarden })) }));
  }
  const groepen = [];
  stelsels.forEach(([id, naam]) => {
    const maak = (titel, soort) => ({ naam: titel, balken: resultaten.map((r, i) => ({ naam: r.naam, kleur: KLEUREN[i % KLEUREN.length], waarden: vanStelsel(r.spreiding, id)[soort].waarden })) });
    if (id === "2029") groepen.push(maak(naam + " – bruto", "bruto"), maak(naam + " – netto", "netto"));
    else groepen.push(maak(naam, "netto"));
  });
  return groepen;
}
