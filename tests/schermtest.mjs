// Opent de tool in Firefox (zonder venster) en controleert het scherm. Nodig: Firefox en Node 22 of nieuwer.
//   node tests/schermtest.mjs                       op 1920, 1440 en 700 breed
//   node tests/schermtest.mjs 2560 3840             op andere breedtes (voor weergave-4k)
//   node tests/schermtest.mjs --fotos=map 1920      bewaart ook schermafbeeldingen in die map
import { startFirefox } from "./firefox.mjs";

const PROJECT = new URL("../", import.meta.url);
const fotos = process.argv.find(a => a.startsWith("--fotos="))?.slice(8);
const breedtes = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
let mislukt = 0;
const meld = (goed, wat) => { if (!goed) mislukt++; console.log(goed ? "goed   " : "FOUT   ", wat); };

const f = await startFirefox();
const foto = async naam => { if (fotos) await f.foto(`${fotos}/${naam}.png`, false); };
try {
  for (const breedte of breedtes.length ? breedtes : [1920, 1440, 700]) {
    const hoogte = Math.max(940, Math.round(breedte * 940 / 1920));
    await f.maat(breedte, hoogte);
    await f.ga(new URL("index.html", PROJECT).href);
    await f.js(`localStorage.clear(); element("databanner")?.remove(); element("sims").value = 50; zetWeergave("eenvoudig"); kies(0)`);
    await f.klaar();
    const breed = `document.documentElement.scrollWidth <= innerWidth`;
    const simpel = await f.js(`return { hoog: document.documentElement.scrollHeight, breed: ${breed}, svg: !!document.querySelector("#grafiek2 svg") }`);
    meld(simpel.svg, `${breedte} Simpel: de grafiek staat er`);
    if (breedte >= 1920) meld(simpel.hoog <= hoogte, `${breedte} Simpel: past op het scherm (${simpel.hoog} van ${hoogte})`);
    await foto(`${breedte}-simpel`);

    await f.js(`zetWeergave("uitgebreid"); Object.assign(tabbladen[0].waarden, { V0: 600000, D0: 90000, S0: 40000, afMaand: 600, W0: "30000", ws: 2030 }); kies(0)`);
    await f.klaar();
    const uitgebreid = await f.js(`element("jaren").querySelector("tr[data-rij]").click();
      return { breed: ${breed}, rijen: element("jaren").querySelectorAll("tr[data-rij]").length, jaren: invoer.n, plots: document.querySelectorAll("#mcgrafieken svg").length,
        uitleg: element("jaren").querySelector("pre")?.textContent || "", fout: /NaN|undefined|Infinity/.test(document.body.innerText) }`);
    meld(uitgebreid.rijen === uitgebreid.jaren && uitgebreid.plots === 2, `${breedte} Uitgebreid: alle jaren en beide boxplots`);
    meld(uitgebreid.uitleg.includes("2029-stelsel") && !uitgebreid.fout, `${breedte} Uitgebreid: de berekening van een jaar opent, geen lege of kapotte getallen`);
    if (breedte >= 1440) meld(uitgebreid.breed, `${breedte} Uitgebreid: niet breder dan het scherm`);
    await foto(`${breedte}-uitgebreid`);

    const stappen = await f.js(`const vul = (k, i, waarde) => { const veld = document.querySelector('#wjStappen [data-k="' + k + '"][data-i="' + i + '"]'); veld.value = waarde; ["input", "change"].forEach(soort => veld.dispatchEvent(new Event(soort, { bubbles: true }))); };
      const kolommen = () => element("wjStappen").rows[0].cells.length - 1, uit = [kolommen()];
      vul("jaar", 0, 2035); vul("bedrag", 0, "4%"); uit.push(kolommen());
      vul("jaar", 1, 2040); uit.push(JSON.stringify(leesInvoer().wjStappen), tabbladen[0].waarden.wjStappen.length);
      for (let i = 1; i < 5; i++) { vul("jaar", i, 2040 + i); vul("bedrag", i, 100000 + i); }
      const vak = element("wjStappen").parentElement; uit.push(kolommen(), innerWidth < 1400 || vak.scrollWidth <= vak.clientWidth);
      for (let i = 4; i >= 0; i--) { vul("bedrag", i, ""); } vul("jaar", 0, ""); uit.push(kolommen());
      return uit.join(" ");`);
    meld(stappen === '2 3 [{"jaar":2035,"bedrag":0,"pct":4},{"jaar":2040,"bedrag":0,"pct":0}] 2 6 true 2', `${breedte} Uitgebreid: de tabel met onttrekkingen krijgt er een kolom bij na een bedrag, tot zes (${stappen})`);
    await f.klaar();
    await f.js(`tabbladen.push({ ...kopie(tabbladen[0]), naam: "Tweede" }); tabbladen.at(-1).waarden.W0 = "4%"; kies(tabbladen.length)`);
    await f.klaar();
    const onderkant = await f.js(`return [...document.querySelectorAll("#vitabs button")].map(k => k.textContent).map(naam => {
      [...document.querySelectorAll("#vitabs button")].find(k => k.textContent === naam).click();
      return [naam, Math.round(element("vi").getBoundingClientRect().bottom)]; })`);
    meld(await f.js(`return !!document.querySelector("#grafiek svg") && document.querySelectorAll("#vgrafieken svg").length === 3`), `${breedte} Vergelijken: grafiek en drie boxplots`);
    const lijnen = await f.js(`return ["vi", "vt", "vm"].map(id => [...element(id).tHead.rows[0].cells].map((cel, i, alle) => Math.round(cel.getBoundingClientRect().left - alle[0].getBoundingClientRect().left)).join(" "))`);
    if (breedte >= 1440 && breedte <= 1920) meld(lijnen[0] === lijnen[1] && lijnen[0] === lijnen[2], `${breedte} Vergelijken: de lijnen in de invoer, de resultaten en de mediane totalen staan onder elkaar (${lijnen.join(" | ")})`);
    if (breedte >= 1440 && breedte <= 1920) {
      // Zes scenario's met twee stelsels passen naast elkaar zonder te schuiven; daarna alles weer zoals het was.
      const zes = await f.js(`const oud = [...tabbladen], stelsels = [...gekozenStelsels];
        while (tabbladen.length < 6) tabbladen.push({ ...kopie(tabbladen[0]), naam: "Extra " + tabbladen.length });
        gekozenStelsels.clear(); ["2029", "huidig"].forEach(id => gekozenStelsels.add(id));
        toonVergelijking();
        const over = ["vi", "vt", "vm"].map(id => element(id).parentElement.scrollWidth - element(id).parentElement.clientWidth);
        tabbladen.splice(0, tabbladen.length, ...oud); gekozenStelsels.clear(); stelsels.forEach(id => gekozenStelsels.add(id));
        bewaar(); toonVergelijking();
        return over;`);
      meld(zes.every(over => over <= 1), `${breedte} Vergelijken: zes scenario's passen zonder te schuiven (${zes.join(", ")})`);
      await new Promise(klaar => setTimeout(klaar, 1500)); // de simulaties staan er weer
    }
    const klap = await f.js(`const regels = () => element("vm").rows.length, klik = () => element("vm").querySelector('[data-uitklap="kosten"]').click();
      const dicht = regels(); klik(); const open = regels(); klik(); return [open - dicht, regels() - dicht];`);
    meld(klap[0] === 4 && klap[1] === 0, `${breedte} Vergelijken: de kosten in de mediane totalen klappen uit en weer in`);
    // Het eerste en het laatste scenario (dat ertussen heeft een vast rendement). De mediane simulatie is gekozen op het netto eindvermogen in het eerste stelsel: dat bedrag staat ook bij de resultaten.
    const medianen = await f.js(`const cel = (tabel, naam, k) => [...element(tabel).rows].find(r => r.cells[0].textContent === naam).cells[k].textContent.split(" (")[0];
      return [1, 1 + gekozenStelsels.size * (tabbladen.length - 1)].map(k => [cel("vm", "Netto", k), cel("vt", "Mediaan netto eindvermogen", k)]);`);
    meld(medianen.every(([a, b]) => a === b && a.includes("€")), `${breedte} Vergelijken: totalen van de mediane simulatie kloppen (${medianen.map(m => m[0]).join(", ")})`);
    const teLaag = onderkant.filter(([, onder]) => onder > hoogte).map(([naam, onder]) => `${naam} (${onder})`);
    if (breedte >= 1920) meld(!teLaag.length, `${breedte} Vergelijken: de invoer past onder de grafiek${teLaag.length ? ": niet " + teLaag.join(", ") : ""}`);
    await foto(`${breedte}-vergelijken`);
    await f.js(`kies(tabbladen.length + 1)`);
    const wachtDoel = `for (let i = 0; i < 240 && element("doelUitkomst").innerText.includes("Bezig"); i++) await new Promise(klaar => setTimeout(klaar, 100));`;
    const doelTab = await f.js(`${wachtDoel} const uit = element("doelTab").innerText;
      return { breed: ${breed}, hoog: document.documentElement.scrollHeight, rijen: element("doelInlegTabel").tBodies[0].rows.length + element("doelRendementTabel").tBodies[0].rows.length, fout: /NaN|undefined|Infinity|Bezig/.test(uit), koppen: element("doelInlegTabel").tHead.rows[0].cells.length, schuift: [...element("doelTab").querySelectorAll(".w")].some(vak => vak.scrollWidth > vak.clientWidth + 1) };`);
    meld(doelTab.rijen === 7 && doelTab.koppen === 5 && !doelTab.fout && !doelTab.schuift, `${breedte} Doelbedrag: beide tabellen zijn ingevuld, met een kolom per stelsel die past`);
    if (breedte >= 1440) meld(doelTab.breed && doelTab.hoog <= hoogte, `${breedte} Doelbedrag: past op het scherm (${doelTab.hoog} van ${hoogte})`);
    const blokken = await f.js(`return [...document.querySelectorAll(".doelinvoer > fieldset, .doelvragen > fieldset")].map(blok => blok.getBoundingClientRect()).map(r => [r.top, r.height].map(Math.round).join(" "))`);
    if (breedte >= 1440) meld(blokken.length === 4 && blokken[0] === blokken[1] && blokken[2] === blokken[3], `${breedte} Doelbedrag: de blokken naast elkaar zijn even hoog (${blokken.join(" | ")})`);
    await foto(`${breedte}-doelbedrag`);
  }
  // Een waarde overnemen in de andere scenario's: alleen in rijen die verschillen, alleen in scenario's die meedoen, en ook tijdens het invullen.
  const over = await f.js(`
    const oud = kopie(tabbladen), oudTab = vergelijkTab, uit = [];
    const muis = doel => doel.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button: 0 }));
    const open = titel => [...element("vitabs").children].find(k => k.textContent === titel).click();
    const cel = (tab, veld) => element("vi").querySelector('td[data-tab="' + tab + '"][data-veld="' + veld + '"]');
    const stand = id => tabbladen.map(t => (typeof t.waarden[id] === "object" ? JSON.stringify(t.waarden[id]) : t.waarden[id])).join(",");
    while (tabbladen.length < 4) tabbladen.push({ ...kopie(tabbladen[0]), naam: "Extra " + tabbladen.length, id: 90 + tabbladen.length });
    tabbladen.length = 4; tabbladen.forEach((t, i) => { t.inVergelijking = i !== 3; Object.assign(t.waarden, { V0: 1000 * (i + 1), S0: 500, partner: i === 1 ? 1 : 0, inleggen: i === 2 ? [{ jaar: 2031, bedrag: "700" }] : [], wjStappen: i ? [] : [{ jaar: 2040, bedrag: "100" }] }); });
    toonVergelijking(); open("Vermogen en inkomen");
    uit.push(!cel(0, "S0").querySelector(".overnemen") && !!cel(0, "V0").querySelector(".overnemen")); // gelijk: geen knopje
    muis(cel(1, "V0").querySelector(".overnemen")); uit.push(stand("V0"));
    muis(cel(0, "S0")); cel(0, "S0").querySelector("input").value = 800; muis(cel(0, "S0").querySelector(".overnemen")); uit.push(stand("S0"));
    open("Belasting"); cel(1, "partner").querySelector(".overnemen").click(); uit.push(stand("partner"));
    open("Onttrekking"); muis(cel(0, "wjStappen").querySelector(".overnemen")); uit.push(stand("wjStappen"));
    tabbladen[1].waarden.wjStappen[0].bedrag = "5"; uit.push(tabbladen[0].waarden.wjStappen[0].bedrag); // een eigen kopie, geen gedeelde lijst
    open("Eenmalige inleg en onttrekking"); muis(element("vi").querySelector('[data-van="2"][data-bron="@inleg"]')); uit.push(stand("inleggen"));
    uit.push(JSON.parse(localStorage.getItem(OPSLAG)).slice(0, 3).every(t => t.waarden.S0 === 800));
    tabbladen.splice(0, tabbladen.length, ...oud); vergelijkTab = oudTab; bewaar(); toonVergelijking();
    return uit.join(" | ");`);
  const lijst = '[{"jaar":2040,"bedrag":"100"}]', los = '[{"jaar":2031,"bedrag":"700"}]';
  meld(over === `true | 2000,2000,2000,4000 | 800,800,800,500 | 1,1,1,0 | ${lijst},${lijst},${lijst},[] | 100 | ${los},${los},${los},[] | true`, `Vergelijken: een waarde overnemen in de andere scenario's (${over})`);
  // Eén vinkje voor een vast rendement: het blijft gelden als er historische data wordt geladen, en een oud vinkje voor de dataset telt nog mee.
  const vast = await f.js(`
    const oud = { maanden, bron: element("bron").value, tab: kopie(tabbladen[0].waarden) }, uit = [];
    const kijk = () => { kies(0); const r = maakRendementen(invoer, invoer.reeks); uit.push([!element("gemmu").closest("label").hidden, new Set(r.map(x => x.toFixed(9))).size === 1, (r[0] * 100).toFixed(2)].join(" ")); };
    delete tabbladen[0].waarden.gemrend; tabbladen[0].waarden.gemmu = 1;
    maanden = []; element("bron").value = "student"; element("mu").value = 8; kijk();
    maanden = Array.from({ length: 24 }, () => 0.01); element("bron").value = "historisch"; koersData = false; kijk();
    Object.assign(tabbladen[0].waarden, { gemmu: 0, gemrend: 1 }); kijk();
    maanden = oud.maanden; element("bron").value = oud.bron; tabbladen[0].waarden = oud.tab; bewaar(); kies(tabbladen.length);
    return uit.join(" | ");`);
  meld(vast === "true true 8.00 | true true 12.68 | true true 12.68", `Vast gemiddeld rendement geldt voor de verdeling en voor de dataset (${vast})`);
  // Meerdere processorkernen geven precies hetzelfde als de pagina alleen, ook met reële waarden en met eigen koersdata.
  const kernen = await f.js(`
    stopSimulaties();
    const p = { ...leesInvoer(), sims: 1200, reeel: 1, ahkaan: 1, pensA: 25000, tk: 0.1 }, uit = {};
    const reken = async p => {
      rekenCache.clear(); halfKlaar.clear();
      let voorlopig = 0;
      await new Promise(klaar => rekenSimulaties([p], "mcbezig", () => { voorlopig = spreidingVan(p).aantal; }, klaar));
      return [voorlopig, JSON.stringify(spreidingVan(p))];
    };
    for (const [naam, bron, data] of [["verdeling", "student", []], ["data", "historisch", Array.from({ length: 60 }, (_, i) => 0.03 * Math.sin(i) + 0.005)]]) {
      maanden = data; koersData = data.length > 0;
      const q = { ...p, bron, mu: 8, sigma: 15, nu: 5 };
      kernen = null;
      const met = await reken(q), aantal = kernen?.length || 0;
      kernen?.forEach(kern => kern.stop());
      kernen = [];
      const zonder = await reken(q);
      kernen = null;
      uit[naam] = { aantal, voorlopig: met[0], gelijk: met[1] === zonder[1] };
    }
    return uit;`);
  Object.entries(kernen).forEach(([naam, k]) => meld(k.aantal > 0 && k.gelijk && k.voorlopig === 500, `rekenkernen (${naam}): ${k.aantal} kernen, zelfde uitkomst, eerst voorlopig na ${k.voorlopig}`));
  // De mediane simulatie: evenveel simulaties met een lager als met een hoger netto eindvermogen, en de tabel toont dat bedrag.
  const mediaan = await f.js(`
    stopSimulaties(); maanden = []; koersData = false;
    kies(0); stopSimulaties();
    invoer = { ...leesInvoer(), V0: 500000, n: 15, sims: 601, bron: "student", mu: 8, sigma: 15, nu: 5 };
    uitkomst = uitkomstVan(invoer);
    await new Promise(klaar => rekenSimulaties([invoer], "mcbezig", () => {}, klaar));
    toonSpreiding();
    const netto = Array.from({ length: 601 }, (_, i) => simuleer(invoer, maakSimulatieRendementen(invoer, i)).nieuw.netto);
    const midden = netto[spreidingVan(invoer).nieuw.mediaanNummer], rij = [...element("mcTotalen").rows].find(r => r.cells[0].textContent === "Netto");
    return { lager: netto.filter(x => x < midden).length, hoger: netto.filter(x => x > midden).length, klopt: rij.cells[1].textContent.startsWith(euroRond(midden)) };`);
  meld(mediaan.lager === 300 && mediaan.hoger === 300 && mediaan.klopt, `mediane simulatie: ${mediaan.lager} lager, ${mediaan.hoger} hoger, en de tabel klopt`);
  // Maximale onttrekking: apart nagerekend met alle simulaties. Het gevonden bedrag haalt de slagingskans, € 100 meer niet.
  const max = await f.js(`
    stopSimulaties(); maanden = []; koersData = false;
    const p = { ...leesInvoer(), V0: 500000, ws: 2030, n: 20, sims: 800, bron: "student", mu: 8, sigma: 15, nu: 5 };
    const uit = await zoekMaxOnttrekking(p, 0.9, new Set(["2029", "huidig", "vab", "geen"]), () => true, () => {});
    return Object.entries(uit).map(([id, { bedrag, kans }]) => {
      const kansBij = w => Array.from({ length: p.sims }, (_, i) => vanStelsel(simuleer({ ...p, W0: w, Wp: 0 }, maakSimulatieRendementen(p, i)), id).eind > 0.5).filter(Boolean).length / p.sims;
      return { id, bedrag, goed: Math.abs(kansBij(bedrag) - kans) < 1e-9 && kans >= 0.9 && kansBij(bedrag + 100) < 0.9 };
    });`);
  meld(max.length === 4 && max.every(m => m.bedrag > 0 && m.goed), `maximale onttrekking klopt per stelsel: ${max.map(m => m.bedrag).join(", ")}`);
  // Minimaal spaargeld: een simulatie waarin de beleggingen en het vrije spaargeld ooit op zijn, is niet geslaagd. De slagingskans en de maximale onttrekking gebruiken dezelfde grens.
  const minimum = await f.js(`
    stopSimulaties(); maanden = []; koersData = false;
    const uit = [], basis = { ...leesInvoer(), V0: 500000, S0: 50000, spaarMin: 20000, W0: 25000, Wp: 0, Wm: 0, Km: 0, ws: 2030, n: 25, wjStappen: [], wmStappen: [], sims: 400, bron: "student", mu: 8, sigma: 15, nu: 5, gemmu: 0 };
    for (const [naam, anders] of [["gewoon", {}], ["31 december", { wbegin: 0 }], ["per maand", { W0: 0, Wm: 2000 }], ["spaargeld onder het minimum", { S0: 10000 }], ["reeel", { reeel: 1 }],
      ["stopt later", { W0: 45000, wjStappen: [{ jaar: 2045, bedrag: 0, pct: 0 }] }], ["pensioen dekt alles", { W0: 45000, leeftijd: 60, aow: 70, pensA: 90000 }]]) {
      const p = { ...basis, ...anders }, u = Array.from({ length: p.sims }, (_, i) => simuleer(p, maakSimulatieRendementen(p, i)));
      const spreiding = vatSpreidingSamen(rekenStuk(p, 0, p.sims), p.sims, bodemVan(p));
      for (const id of ["nieuw", "huidig", "vab", "geen"]) {
        const op = u.filter(x => x.jarenNominaal.some(j => j[id].eind <= 0.5 && j[id].spaarEind <= p.spaarMin + 0.5)).length / p.sims, kans = spreiding[id].kansBruto.kans;
        uit.push({ naam: naam + " " + id, op, kans, goed: op > 0 && op === kans });
      }
      if (naam === "gewoon") {
        const slaagt = 1 - spreiding.huidig.kansBruto.kans, max = await zoekMaxOnttrekking(p, slaagt, new Set(["huidig"]), () => true, () => {});
        uit.push({ naam: "maximum bij dezelfde kans", max: max.huidig.bedrag, goed: max.huidig.bedrag >= p.W0 && max.huidig.bedrag < p.W0 * 1.05 });
      }
    }
    // De uitleg op het scherm: alleen met een minimum.
    const bewaard = invoer, teksten = [0, 20000].map(spaarMin => { invoer = { ...bewaard, spaarMin }; toonSpreiding(); return element("kansKop").textContent + " " + element("kansUitleg").hidden; });
    invoer = bewaard; toonSpreiding();
    uit.push({ naam: "uitleg", teksten, goed: teksten[0].endsWith("€ 0 over) true") && teksten[1].endsWith("minimale spaargeld over) false") });
    return uit;`);
  meld(minimum.every(m => m.goed), `slagingskans met minimaal spaargeld klopt in ${minimum.length} controles${minimum.filter(m => !m.goed).map(m => "; " + JSON.stringify(m)).join("")}`);
  // Doelbedrag: apart nagerekend, zonder belasting maand voor maand en na belasting met alle simulaties, voor de verdeling en voor historische data.
  const doelen = await f.js(`
    const uit = [], oud = { maanden, bron: element("bron").value };
    const maandVoorMaand = (V0, Km, rendementen) => { let inleg = Km; return rendementen.reduce((w, r) => { for (let m = 0; m < 12; m++) w = w * (1 + r) ** (1 / 12) + inleg; if (element("doelInflatieAan").checked) inleg *= 1.03; return w; }, V0); };
    for (const [bron, data, dividend, inflatie] of [["student", [], 2, 0], ["student", [], 4, 1], ["historisch", Array.from({ length: 120 }, (_, i) => 0.04 * Math.sin(i * 1.7) + 0.006), 0, 1]]) {
      maanden = data; koersData = false; element("bron").value = bron; element("sims").value = 600;
      Object.entries({ doelBedrag: 300000, doelJaren: 15, doelStart: 20000, doelDividend: dividend, doelInflatieAan: inflatie, doelInflatie: 3 }).forEach(([id, w]) => zetVeld(id, w));
      const { p, doel, stelsels } = leesDoel(), groei = inlegGroei(p), doelGoed = Math.abs(doel - (inflatie ? 300000 * 1.03 ** 14 : 300000)) < 0.01 && p.dy === dividend, reeksen = Array.from({ length: p.sims }, (_, i) => maakSimulatieRendementen(p, i));
      const zonder = Float64Array.from(reeksen, r => inlegZonderBelasting(doel, p.V0, r, groei)).sort();
      const alle = await zoekDoelInleg(p, doel, stelsels, 900, zonder, () => true);
      for (const stelsel of stelsels) {
        const na = alle[stelsel];
        const deel = goed => reeksen.filter(goed).length / p.sims;
        const kansNa = Km => deel(r => simuleer({ ...p, Km }, r)[stelsel].netto >= doel), kansZonder = Km => deel(r => maandVoorMaand(p.V0, Km, r) >= doel);
        const goedNa = na.bedragen.every((Km, i) => kansNa(Km * 1.001) >= DOELKANSEN[i] && kansNa(Km * 0.99) < DOELKANSEN[i]);
        const goedZonder = DOELKANSEN.every((k, i) => { const Km = zonder[plaatsVan(k, p.sims)]; return kansZonder(Km * 1.000001) >= k && kansZonder(Km * 0.999) < k; });
        const vast = Array(p.n).fill(0.05), Km = inlegNaBelasting(p, doel, stelsel, vast);
        const vastGoed = Math.abs(simuleer({ ...p, Km }, vast)[stelsel].netto - doel) < 1 && Math.abs(simuleer({ ...p, Km: inlegZonderBelasting(doel, p.V0, vast, groei) }, vast).geen.eind - doel) < 1;
        uit.push([bron, "dividend " + dividend, "inflatie " + inflatie, stelsel, doelGoed, goedNa, goedZonder, vastGoed, na.kans === kansNa(900), na.bedragen.map(Math.round).join("/")].join(" "));
      }
    }
    maanden = oud.maanden; element("bron").value = oud.bron;
    return uit;`);
  meld(doelen.length === 9 && doelen.every(d => !d.includes("false")), `doelbedrag klopt met de aparte narekening: ${doelen.join(" | ")}`);
  // Doelbedrag volgt de bron en de waarden van Rendementen en simulaties, ook als er historische data is geladen.
  const bronnen = await f.js(`
    const oud = { maanden, sigma: element("sigma").value, mu: element("mu").value, vast: element("vastRend").value, bron: element("bron").value }, uit = [];
    maanden = Array.from({ length: 48 }, (_, i) => (i % 2 ? 0.03 : -0.01)); koersData = false; element("sims").value = 50;
    kies(tabbladen.length + 1);
    const kijk = async (bron, velden = {}) => {
      Object.entries(velden).forEach(([id, w]) => { element(id).value = w; });
      element("bron").value = bron; element("bron").onchange();
      for (let i = 0; i < 200 && element("doelUitkomst").innerText.includes("Bezig"); i++) await new Promise(klaar => setTimeout(klaar, 50));
      const rijen = element("doelInlegTabel").tBodies[0].rows;
      uit.push([bron, rijen[0].cells[0].textContent.match(/[(](.*)[)]/)[1], rijen.length, element("doelBron").textContent.includes({ historisch: "historische data", "data-gemiddeld": "gemiddelde van", vast: "vaste", normaal: "normale", student: "Student" }[bron])].join(" "));
    };
    await kijk("historisch"); await kijk("data-gemiddeld"); await kijk("vast", { vastRend: 6.5 }); await kijk("normaal", { mu: 5, sigma: 10 }); await kijk("student", { mu: 9, sigma: 20 });
    maanden = oud.maanden; element("bron").value = oud.bron; element("sigma").value = oud.sigma; element("mu").value = oud.mu; element("vastRend").value = oud.vast; bronHandmatig = false; bewaarReeks(); kies(0); stopSimulaties();
    return uit.join(" | ");`);
  const datagemiddelde = ((((0.99 * 1.03) ** 6) - 1) * 100).toFixed(2).replace(".", ",") + "%";
  meld(bronnen === `historisch ${datagemiddelde} 4 true | data-gemiddeld ${datagemiddelde} 1 true | vast 6,50% 1 true | normaal 5,00% 4 true | student 9,00% 4 true`, `doelbedrag volgt de gekozen rendementen (${bronnen})`);
  // Nettopensioen in de maximale onttrekking: zonder heffingskortingen is dat bruto min box 1-belasting, vanaf de AOW-leeftijd.
  const pensioen = await f.js(`
    const p = { ...leesInvoer(), V0: 500000, n: 20, startjaar: 2029, ws: 2030, leeftijd: 60, aow: 67, pensA: 28000, b1: 0, ahkaan: 0, b1ta1: 17.94, b1g1: 39337, bron: "student", mu: 8, sigma: 15, nu: 5 };
    return JSON.stringify(pensioenPerPeriode(p, "huidig", 40000));`);
  meld(pensioen === '[{"van":2030,"tot":2035,"pensioen":0},{"van":2036,"tot":2048,"pensioen":23000}]', `maximale onttrekking, deel nettopensioen: ${pensioen}`);
  await f.ga(new URL("box3-rekentool.html", PROJECT).href);
  meld(await f.js(`return typeof uitkomst === "object" && HOOFDTABS.length === document.querySelectorAll("#hoofdtabs button").length`), "box3-rekentool.html werkt");
  // De voorbeelden openen in Simpel, ook met een oude keuze voor Uitgebreid. Bij eigen scenario's blijft de gekozen weergave staan.
  const start = [];
  for (const eigen of [false, true]) {
    await f.js(`localStorage.clear(); localStorage.setItem(WEERGAVEOPSLAG, "uitgebreid"); if (${eigen}) localStorage.setItem(OPSLAG, JSON.stringify([{ naam: "Eigen", waarden: {}, inVergelijking: true }]));`);
    await f.ga(new URL("index.html", PROJECT).href);
    await f.klaar();
    start.push(await f.js(`return [tabbladen[0].naam, document.querySelector("#weergaverij .aan").dataset.weergave, document.body.classList.contains("eenvoudig"), localStorage.getItem(WEERGAVEOPSLAG)].join(" ")`));
  }
  await f.js(`localStorage.clear()`);
  meld(start.join(" | ") === "50k 100pm eenvoudig true eenvoudig | Eigen uitgebreid false uitgebreid", `de voorbeelden openen in Simpel, eigen scenario's in de gekozen weergave (${start.join(" | ")})`);
  meld(!f.fouten.length, `geen JavaScript-fouten${f.fouten.length ? ": " + f.fouten.join(" | ") : ""}`);
} catch (fout) {
  meld(false, fout.message);
}
process.exit(mislukt ? 1 : 0);
