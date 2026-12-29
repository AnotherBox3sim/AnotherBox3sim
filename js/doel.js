// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Tabblad Doelbedrag: welke inleg per maand of welk gemiddeld rendement is nodig om een doelbedrag te halen?
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// Per stelsel: het vinkje, de naam in simuleer() en de kop van de kolom.
const DOELSTELSELS = [["doel2029", "nieuw", "2029-stelsel"], ["doelHuidig", "huidig", "Huidig stelsel"], ["doelVab", "vab", "VAB"]];
const DOELVELDEN = ["doelBedrag", "doelJaren", "doelStart", ...DOELSTELSELS.map(([id]) => id), "doelPartner", "doelInleg", "doelDividend", "doelInflatieAan", "doelInflatie"];
const DOELKANSEN = [0.5, 0.75, 0.9];
const DOELMAXSIMS = 4000; // meer simulaties maken de uitkomst hier nauwelijks nauwkeuriger

try {
  const bewaard = JSON.parse(localStorage.getItem(DOELOPSLAG)) || {};
  DOELVELDEN.forEach(id => { if (id in bewaard) zetVeld(id, bewaard[id]); });
} catch (e) { /* standaardwaarden houden */ }

// Alle invoer voor simuleer(): de standaardwaarden van een leeg scenario, met de tarieven van Belastingtarieven en de velden van dit tabblad.
// De rendementen volgen de keuze op het tabblad Rendementen en simulaties: historische data, een kansverdeling of een vast rendement.
function leesDoel() {
  const getal = id => Math.max(0, +element(id).value || 0);
  const basis = Object.fromEntries(VELDEN.map(([id, , standaard]) => [id, Math.max(0, +standaard || 0)]));
  TARIEVEN.forEach(id => { basis[id] = getal(id); });
  const n = Math.min(60, Math.max(1, Math.round(getal("doelJaren")) || 1));
  const bron = element("bron").value;
  const inf = getal("doelInflatie"), iinf = leesVeld("doelInflatieAan"); // met inflatiecorrectie stijgt de inleg elk jaar mee
  const p = { ...basis, V0: getal("doelStart"), n, dy: getal("doelDividend"), inf, iinf, partner: leesVeld("doelPartner"), startjaar: STARTJAAR, ks: STARTJAAR, ke: 0,
    Wp: 0, wmStappen: [], wjStappen: [], eenmalige: [], eenmaligeInleg: [], aflossingen: [], afMaandUit: {}, afKlaarUit: {}, afIneensUit: {},
    bron, reeks: 1, gemmu: 0, vastRend: +element("vastRend").value || 0, blok: Math.max(1, Math.round(getal("blok") || 12)),
    mu: +element("mu").value || 0, sigma: getal("sigma"), nu: bron === "student" ? Math.min(100, Math.max(2.5, getal("nu") || 5)) : 0,
    sims: Math.min(DOELMAXSIMS, Math.max(10, Math.round(getal("sims")) || DOELMAXSIMS)) };
  // Met inflatiecorrectie is het doelbedrag in prijzen van het startjaar. Het laatste jaar is n - 1 jaar later, net als bij de reële waarden van een scenario.
  const doelNu = getal("doelBedrag"), doel = doelNu * inlegGroei(p) ** (n - 1);
  return { p, doel, doelNu, stelsels: DOELSTELSELS.filter(([id]) => element(id).checked).map(([, stelsel]) => stelsel), inleg: getal("doelInleg") };
}

// Zoveel keer zo hoog is de inleg elk jaar vergeleken met het jaar ervoor.
const inlegGroei = p => (p.iinf >= 1 ? 1 + p.inf / 100 : 1);

// Het samengestelde gemiddelde per jaar (als deel) van de data of de verdeling waar de simulaties uit trekken.
function doelGemiddelde(p) {
  if (p.bron === "historisch" || p.bron === "data-gemiddeld") return maakHistorischeRendementen({ ...p, n: 1 }, 0)[0];
  return (p.bron === "vast" ? p.vastRend : p.mu) / 100;
}

// De laagste x waarbij haalt(x) waar is; haalt moet bij hogere x waar blijven. Infinity: ook bij hoog lukt het niet.
function laagsteWaarde(haalt, laag, hoog) {
  if (!haalt(hoog)) return Infinity;
  if (haalt(laag)) return laag;
  for (let i = 0; i < 60; i++) {
    const midden = (laag + hoog) / 2;
    if (haalt(midden)) hoog = midden; else laag = midden;
  }
  return hoog;
}

// Zonder belasting is de inleg direct uit te rekenen: het startvermogen groeit mee, elke euro inleg per maand groeit naar een vast bedrag aan het einde.
// groei: zie inlegGroei. De uitkomst is de inleg in het eerste jaar.
function inlegZonderBelasting(doel, V0, rendementen, groei = 1) {
  let start = V0, perEuro = 0;
  rendementen.forEach((r, i) => { start *= 1 + r; perEuro = perEuro * (1 + r) + 12 * maandFactor(r) * groei ** i; });
  return start >= doel ? 0 : (doel - start) / perEuro;
}

// Eindvermogen na de belasting van een stelsel; bij 2029 ook na de belasting over winst die je pas bij verkoop betaalt.
// Eindigt de looptijd vóór 2029, dan is er bij verkoop nog geen belasting over die winst.
const eindigtVoorRegeling = p => p.startjaar + p.n - 1 < REGELINGSJAAR;
const eindNa = (p, stelsel, rendementen) => simuleer(p, rendementen)[stelsel][eindigtVoorRegeling(p) ? "eind" : "netto"];

const inlegNaBelasting = (p, doel, stelsel, rendementen) =>
  laagsteWaarde(Km => eindNa({ ...p, Km }, stelsel, rendementen) >= doel, 0, doel * 2); // het dubbele doelbedrag per maand is altijd genoeg

// Plaats van een kans in een lijst die van laag naar hoog is gesorteerd: tot en met die plaats zit minstens dat deel van de simulaties.
const plaatsVan = (kans, aantal) => Math.max(0, Math.ceil(kans * aantal - 1e-9) - 1);

// Het eindvermogen van de simulaties met deze nummers bij de inleg in p, voor elk stelsel in de lijst.
async function doelEindwaarden(p, stelsels, nummers, mag) {
  const plek = (stelsel, post) => BEWAARD.findIndex(([s, wat]) => s === stelsel && wat === post);
  const lijst = stelsels.map(stelsel => ({ eind: new Float64Array(nummers.length), eindPlek: plek(stelsel, "eind"),
    latentPlek: eindigtVoorRegeling(p) ? -1 : plek(stelsel, "latent") })); // alleen het 2029-stelsel heeft uitgestelde belasting
  const stukken = [];
  for (let van = 0; van < nummers.length; van += STUKGROOTTE) {
    stukken.push({ p, van, tot: Math.min(nummers.length, van + STUKGROOTTE), nummers, bewaar: (getallen, begin) => {
      for (let k = 0; k < getallen.length / BEWAARD.length; k++) {
        const rij = k * BEWAARD.length;
        lijst.forEach(({ eind, eindPlek, latentPlek }) => { eind[begin + k] = getallen[rij + eindPlek] - (latentPlek >= 0 ? getallen[rij + latentPlek] : 0); });
      }
    } });
  }
  await verdeelOverKernen(stukken, mag, () => {});
  return lijst.map(({ eind }) => eind);
}

// Na belasting is de inleg niet direct uit te rekenen. Per stelsel en simulatie houden we bij welke inleg net te weinig was (laag) en welke genoeg
// (hoog), met het eindvermogen daarbij. Daartussen schatten we met een rechte lijn; op die schatting rekenen we opnieuw, tot het bedrag niet meer verandert.
// Dat hoeft alleen voor simulaties waarvan de schatting in de buurt ligt (marge): bij de andere is al duidelijk of het bedrag genoeg is.
// Eén simulatie rekent alle stelsels door, dus wat we voor het ene stelsel uitrekenen, helpt ook bij de andere.
// zonder: de gesorteerde inleg zonder belasting, als beginpunt. Geeft per stelsel de maandbedragen (bij DOELKANSEN) en de kans bij de ingevulde inleg;
// klaar(stelsel, uitkomst) volgt zodra een stelsel af is.
async function zoekDoelInleg(p, doel, stelsels, inleg, zonder, mag, klaar = () => {}) {
  const aantal = p.sims, lijst = () => new Float64Array(aantal);
  const metingen = stelsels.map(stelsel => ({ stelsel, laag: lijst().fill(-1), hoog: lijst().fill(Infinity), bijLaag: lijst(), bijHoog: lijst() }));
  const schat = ({ laag, hoog, bijLaag, bijHoog }, i) => (hoog[i] === Infinity || hoog[i] === 0 ? hoog[i]
    : laag[i] < 0 ? 0 : laag[i] + (doel - bijLaag[i]) * (hoog[i] - laag[i]) / (bijHoog[i] - bijLaag[i]));
  const meet = async (meting, Km, marge = Infinity) => {
    const nummers = [];
    for (let i = 0; i < aantal; i++) {
      if (Km > meting.laag[i] && Km < meting.hoog[i] && (meting.hoog[i] === Infinity || Math.abs(schat(meting, i) - Km) <= marge * Km)) nummers.push(i);
    }
    if (!nummers.length) return;
    const waarden = await doelEindwaarden({ ...p, Km }, stelsels, nummers, mag);
    if (!mag()) return;
    metingen.forEach(({ laag, hoog, bijLaag, bijHoog }, m) => nummers.forEach((i, k) => {
      const eind = waarden[m][k];
      if (Km <= laag[i] || Km >= hoog[i]) return; // hier wisten we al meer
      if (eind >= doel) { hoog[i] = Km; bijHoog[i] = eind; } else { laag[i] = Km; bijLaag[i] = eind; }
    }));
  };
  if (p.V0 > 0) await meet(metingen[0], 0); else metingen.forEach(({ laag }) => laag.fill(0)); // zonder startvermogen en zonder inleg blijft het € 0
  let boven = Math.max(zonder[plaatsVan(DOELKANSEN.at(-1), aantal)] * 1.3, doel / (12 * p.n) / 4);
  if (mag()) await meet(metingen[0], boven);
  const uitkomsten = {};
  for (const meting of metingen) {
    const schattingen = () => Float64Array.from(meting.hoog, (_, i) => schat(meting, i));
    const bijKans = kans => schattingen().sort()[plaatsVan(kans, aantal)];
    const bedragen = [];
    for (const kans of DOELKANSEN) {
      let Km = bijKans(kans);
      for (let ronde = 0; ronde < 25 && mag(); ronde++) {
        if (Km === Infinity) boven *= 2;
        await meet(meting, Km === Infinity ? boven : Km, ronde ? 0.05 : 0.25);
        const volgende = bijKans(kans), stabiel = Math.abs(volgende - Km) <= Math.max(0.1, Km * 1e-4);
        Km = volgende;
        if (stabiel) break;
      }
      bedragen.push(Km);
    }
    if (mag()) await meet(meting, inleg, 0.25);
    if (!mag()) return null;
    uitkomsten[meting.stelsel] = { bedragen, kans: schattingen().filter(Km => Km <= inleg).length / aantal };
    klaar(meting.stelsel, uitkomsten[meting.stelsel]);
  }
  return uitkomsten;
}

const doelPercentage = deel => (deel * 100).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const naarMaand = jaarlijks => Math.pow(1 + jaarlijks, 1 / 12) - 1;
const doelInlegTekst = bedrag => (Number.isFinite(bedrag) ? euro(Math.max(0, Math.ceil(bedrag - 1e-6))) : "Niet haalbaar"); // naar boven: met een euro minder haal je het net niet

let doelRonde = 0;

async function toonDoel() {
  const ronde = ++doelRonde, mag = () => ronde === doelRonde && !element("doelTab").hidden;
  const { p, doel, doelNu, stelsels, inleg } = leesDoel(), groei = inlegGroei(p);
  element("doelInflatie").disabled = !p.iinf;
  const invoerOk = doel > 0, kan = kanRekenen() && invoerOk;
  element("doelMelding").textContent = !kanRekenen() ? GEEN_DATA : invoerOk ? "" : "Vul een doelbedrag in.";
  element("doelUitkomst").hidden = !kan;
  if (!kan) return;

  const vast = heeftVastRendement(p), gemiddeld = doelGemiddelde(p), gelijk = Array.from({ length: p.n }, () => gemiddeld);
  const koppen = ["", "Zonder belasting", ...DOELSTELSELS.filter(([, stelsel]) => stelsels.includes(stelsel)).map(([, , kop]) => kop)];
  const eindjaar = STARTJAAR + p.n - 1;
  element("doelInflatieUitleg").textContent = p.iinf
    ? `Met inflatiecorrectie zijn het doelbedrag en de inleg in prijzen van ${STARTJAAR}. Bij ${doelPercentage(p.inf / 100)} inflatie per jaar is ${euro(doelNu)} nu evenveel waard als ${euro(doel)} in ${eindjaar}; naar dat bedrag rekent de tool toe. Je inleg stijgt elk jaar mee: de tabel toont het bedrag per maand in ${STARTJAAR}. Het nodige rendement is inclusief inflatie.`
    : `Je legt elke maand hetzelfde bedrag in. De bedragen zijn zonder correctie voor inflatie: ${euro(doelNu)} is in ${eindjaar} minder waard dan nu.`;
  const dataset = `"${datasets[datasetKeuze]?.naam || "zonder naam"}" (${maanden.length} maanden)`, perJaar = `${doelPercentage(gemiddeld)} per jaar`;
  element("doelBron").textContent = {
    historisch: `Rendementen: historische data ${dataset}, gemiddeld ${perJaar}.`,
    "data-gemiddeld": `Rendementen: elk jaar het gemiddelde van de historische data ${dataset}, ${perJaar}.`,
    vast: `Rendementen: elk jaar het vaste rendement dat je zelf hebt ingevuld, ${perJaar}.`,
    normaal: `Rendementen: normale verdeling, gemiddeld ${perJaar} met een standaardafwijking van ${doelPercentage(p.sigma / 100)}.`,
    student: `Rendementen: Student-t-verdeling, gemiddeld ${perJaar} met een standaardafwijking van ${doelPercentage(p.sigma / 100)}.`,
  }[p.bron] + `${heeftData() ? "" : " Er is geen historische data geladen."} Je past dit aan op het tabblad Rendementen en simulaties. Looptijd: 1 januari ${STARTJAAR} tot en met 31 december ${eindjaar}.`;

  // Vraag 1 zonder belasting en met een vast rendement, en vraag 2: direct uit te rekenen.
  const gemiddeldZonder = inlegZonderBelasting(doel, p.V0, gelijk, groei);
  const gemiddeldNa = stelsels.map(stelsel => inlegNaBelasting(p, doel, stelsel, gelijk));
  const zonder = vast ? null : Float64Array.from({ length: p.sims }, (_, i) => inlegZonderBelasting(doel, p.V0, maakSimulatieRendementen(p, i), groei)).sort();
  const elkJaar = r => Array.from({ length: p.n }, () => r);
  const LAAGST = -0.99, HOOGST = 10; // zoekgebied: -99% tot 1000% per jaar
  const nodigZonder = laagsteWaarde(r => inlegZonderBelasting(doel, p.V0, elkJaar(r), groei) <= inleg, LAAGST, HOOGST);
  const metInleg = { ...p, Km: inleg };
  const nodigNa = stelsels.map(stelsel => laagsteWaarde(r => eindNa(metInleg, stelsel, elkJaar(r)) >= doel, LAAGST, HOOGST));
  const rendementTekst = (r, om = x => x) => (r === Infinity ? "Niet haalbaar" : r === LAAGST ? "Geen" : doelPercentage(om(r)));

  const na = {}; // per stelsel de uitkomst van de simulaties, zodra die klaar is
  const toon = () => {
    const perStelsel = tekst => stelsels.map(stelsel => (na[stelsel] ? tekst(na[stelsel]) : '<span class="zacht">Bezig…</span>'));
    tabel("doelInlegTabel", koppen, [
      [`Elk jaar het gemiddelde (${doelPercentage(gemiddeld)})`, doelInlegTekst(gemiddeldZonder), ...gemiddeldNa.map(doelInlegTekst)],
      ...(vast ? [] : DOELKANSEN.map((kans, i) => [`Kans van ${kans * 100}% dat je het haalt`, doelInlegTekst(zonder[plaatsVan(kans, p.sims)]), ...perStelsel(({ bedragen }) => doelInlegTekst(bedragen[i]))])),
    ]);
    tabel("doelRendementTabel", koppen, [
      ["Nodig per jaar", rendementTekst(nodigZonder), ...nodigNa.map(r => rendementTekst(r))],
      ["Omgerekend per maand", rendementTekst(nodigZonder, naarMaand), ...nodigNa.map(r => rendementTekst(r, naarMaand))],
      ...(vast ? [] : [["Kans dat je het haalt", procentHeel(zonder.filter(k => k <= inleg).length / p.sims), ...perStelsel(({ kans }) => procentHeel(kans))]]),
    ]);
  };
  const totaal = p.V0 + telOp(gelijk.map((_, i) => inleg * 12 * groei ** i), x => x);
  element("doelVergelijk").textContent = `Je legt in totaal ${euro(totaal)} in${p.V0 > 0 ? ", inclusief je startvermogen" : ""}. `
    + (totaal >= doel ? "Dat is al genoeg voor je doelbedrag, dus je hebt geen positief rendement nodig."
      : `Ter vergelijking: het gemiddelde ${["historisch", "data-gemiddeld"].includes(p.bron) ? "van je historische data" : "waar de tool mee rekent"} is ${doelPercentage(gemiddeld)} per jaar.`);
  element("doelKansUitleg").textContent = vast
    ? "Je rekent met een vast rendement: elk jaar hetzelfde. Daarom zijn er geen kansen. Kies historische data of een kansverdeling bij Rendementen en simulaties om die te zien."
    : "Een kans van 75% betekent: met deze inleg haal je het doelbedrag in 75% van de simulaties. Rendementen schommelen; wil je meer zekerheid, dan moet je meer inleggen.";
  toon();
  if (vast || !stelsels.length) return;
  await adempauze();
  if (mag()) await zoekDoelInleg(p, doel, stelsels, inleg, zonder, mag, (stelsel, uitkomst) => { na[stelsel] = uitkomst; toon(); });
}

const procentHeel = deel => (deel > 0 && deel < 0.01 ? "minder dan 1%" : deel < 1 && deel > 0.99 ? "meer dan 99%" : Math.round(deel * 100) + "%");

element("doelInvoer").onchange = element("doelOpties").onchange = element("doelInleg").onchange = () => {
  try { localStorage.setItem(DOELOPSLAG, JSON.stringify(Object.fromEntries(DOELVELDEN.map(id => [id, leesVeld(id)])))); } catch (e) { /* alleen in geheugen */ }
  toonDoel();
};
