// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Tabblad Doelbedrag: welke inleg per maand of welk gemiddeld rendement is nodig om een doelbedrag te halen?
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const DOELVELDEN = ["doelBedrag", "doelJaren", "doelStart", "doelStelsel", "doelPartner", "doelInleg"];
const DOELKANSEN = [0.5, 0.75, 0.9];
const DOELMAXSIMS = 4000; // meer simulaties maken de uitkomst hier nauwelijks nauwkeuriger

try {
  const bewaard = JSON.parse(localStorage.getItem(DOELOPSLAG)) || {};
  DOELVELDEN.forEach(id => { if (id in bewaard) zetVeld(id, bewaard[id]); });
} catch (e) { /* standaardwaarden houden */ }
if (!element("doelStelsel").value) element("doelStelsel").value = "nieuw"; // onbekende keuze in een oud of aangepast bestand

// Alle invoer voor simuleer(): de standaardwaarden van een leeg scenario, met de tarieven van Belastingtarieven en de velden van dit tabblad.
// Is er historische data geladen, dan rekent dit tabblad daar altijd mee; anders met de bron van Rendementen en simulaties.
function leesDoel() {
  const getal = id => Math.max(0, +element(id).value || 0);
  const basis = Object.fromEntries(VELDEN.map(([id, , standaard]) => [id, Math.max(0, +standaard || 0)]));
  TARIEVEN.forEach(id => { basis[id] = getal(id); });
  const n = Math.min(60, Math.max(1, Math.round(getal("doelJaren")) || 1));
  const bron = heeftData() ? "historisch" : element("bron").value;
  const p = { ...basis, V0: getal("doelStart"), n, partner: leesVeld("doelPartner"), startjaar: STARTJAAR, ks: STARTJAAR, ke: 0,
    Wp: 0, wmStappen: [], wjStappen: [], eenmalige: [], eenmaligeInleg: [], aflossingen: [], afMaandUit: {}, afKlaarUit: {}, afIneensUit: {},
    bron, reeks: 1, gemmu: 0, vastRend: +element("vastRend").value || 0, blok: Math.max(1, Math.round(getal("blok") || 12)),
    mu: +element("mu").value || 0, sigma: getal("sigma"), nu: bron === "student" ? Math.min(100, Math.max(2.5, getal("nu") || 5)) : 0,
    sims: Math.min(DOELMAXSIMS, Math.max(10, Math.round(getal("sims")) || DOELMAXSIMS)) };
  return { p, doel: getal("doelBedrag"), stelsel: element("doelStelsel").value, inleg: getal("doelInleg") };
}

// Het samengestelde gemiddelde per jaar (als deel) van de data of de verdeling waar de simulaties uit trekken.
function doelGemiddelde(p) {
  if (p.bron === "historisch") return maakHistorischeRendementen({ ...p, n: 1 }, 0)[0];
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
function inlegZonderBelasting(doel, V0, rendementen) {
  let start = V0, perEuro = 0;
  rendementen.forEach(r => { start *= 1 + r; perEuro = perEuro * (1 + r) + 12 * maandFactor(r); });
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

// Het eindvermogen van de simulaties met deze nummers, bij de inleg in p.
async function doelEindwaarden(p, stelsel, nummers, mag) {
  const eind = new Float64Array(nummers.length), plek = post => BEWAARD.findIndex(([s, wat]) => s === stelsel && wat === post);
  const eindPlek = plek("eind"), latentPlek = eindigtVoorRegeling(p) ? -1 : plek("latent"); // alleen het 2029-stelsel heeft uitgestelde belasting
  const stukken = [];
  for (let van = 0; van < nummers.length; van += STUKGROOTTE) {
    stukken.push({ p, van, tot: Math.min(nummers.length, van + STUKGROOTTE), nummers, bewaar: (getallen, begin) => {
      for (let k = 0; k < getallen.length / BEWAARD.length; k++) {
        const rij = k * BEWAARD.length;
        eind[begin + k] = getallen[rij + eindPlek] - (latentPlek >= 0 ? getallen[rij + latentPlek] : 0);
      }
    } });
  }
  await verdeelOverKernen(stukken, mag, () => {});
  return eind;
}

// Na belasting is de inleg niet direct uit te rekenen. Per simulatie houden we bij welke inleg net te weinig was (laag) en welke genoeg (hoog),
// met het eindvermogen daarbij. Daartussen schatten we met een rechte lijn; op die schatting rekenen we opnieuw, tot het bedrag niet meer verandert.
// Dat hoeft alleen voor simulaties waarvan de schatting in de buurt ligt (marge): bij de andere is al duidelijk of het bedrag genoeg is.
// zonder: de gesorteerde inleg zonder belasting, als beginpunt. Geeft per kans het maandbedrag, en de kans bij de ingevulde inleg.
async function zoekDoelInleg(p, doel, stelsel, inleg, zonder, mag) {
  const aantal = p.sims, laag = new Float64Array(aantal).fill(-1), hoog = new Float64Array(aantal).fill(Infinity);
  const bijLaag = new Float64Array(aantal), bijHoog = new Float64Array(aantal);
  const schat = i => (hoog[i] === Infinity || hoog[i] === 0 ? hoog[i]
    : laag[i] < 0 ? 0 : laag[i] + (doel - bijLaag[i]) * (hoog[i] - laag[i]) / (bijHoog[i] - bijLaag[i]));
  const meet = async (Km, marge = Infinity) => {
    const nummers = [];
    for (let i = 0; i < aantal; i++) {
      if (Km > laag[i] && Km < hoog[i] && (hoog[i] === Infinity || Math.abs(schat(i) - Km) <= marge * Km)) nummers.push(i);
    }
    if (!nummers.length) return;
    const eind = await doelEindwaarden({ ...p, Km }, stelsel, nummers, mag);
    if (!mag()) return;
    nummers.forEach((i, k) => { if (eind[k] >= doel) { hoog[i] = Km; bijHoog[i] = eind[k]; } else { laag[i] = Km; bijLaag[i] = eind[k]; } });
  };
  const schatting = kans => Float64Array.from(hoog, (_, i) => schat(i)).sort()[plaatsVan(kans, aantal)];
  if (p.V0 > 0) await meet(0); else laag.fill(0); // zonder startvermogen en zonder inleg blijft het € 0
  let boven = Math.max(zonder[plaatsVan(DOELKANSEN.at(-1), aantal)] * 1.3, doel / (12 * p.n) / 4);
  if (mag()) await meet(boven);
  const bedragen = [];
  for (const kans of DOELKANSEN) {
    let Km = schatting(kans);
    for (let ronde = 0; ronde < 25 && mag(); ronde++) {
      if (Km === Infinity) boven *= 2;
      await meet(Km === Infinity ? boven : Km, ronde ? 0.05 : 0.25);
      const volgende = schatting(kans), klaar = Math.abs(volgende - Km) <= Math.max(0.1, Km * 1e-4);
      Km = volgende;
      if (klaar) break;
    }
    bedragen.push(Km);
  }
  if (mag()) await meet(inleg, 0.25);
  return mag() ? { bedragen, kans: Array.from(hoog, (_, i) => schat(i)).filter(Km => Km <= inleg).length / aantal } : null;
}

const doelPercentage = deel => (deel * 100).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";
const naarMaand = jaarlijks => Math.pow(1 + jaarlijks, 1 / 12) - 1;
const doelInlegTekst = bedrag => (Number.isFinite(bedrag) ? euro(Math.max(0, Math.ceil(bedrag - 1e-6))) : "Niet haalbaar"); // naar boven: met een euro minder haal je het net niet

let doelRonde = 0;

async function toonDoel() {
  const ronde = ++doelRonde, mag = () => ronde === doelRonde && !element("doelTab").hidden;
  const { p, doel, stelsel, inleg } = leesDoel();
  const invoerOk = doel > 0, kan = kanRekenen() && invoerOk;
  element("doelMelding").textContent = !kanRekenen() ? GEEN_DATA : invoerOk ? "" : "Vul een doelbedrag in.";
  element("doelUitkomst").hidden = !kan;
  if (!kan) return;

  const vast = p.bron === "vast", gemiddeld = doelGemiddelde(p), gelijk = Array.from({ length: p.n }, () => gemiddeld);
  const stelselNaam = element("doelStelsel").selectedOptions[0].textContent;
  const koppen = ["", "Zonder belasting", `Na belasting (${stelselNaam})`];
  const eindjaar = STARTJAAR + p.n - 1;
  element("doelBron").textContent = (p.bron === "historisch"
    ? `Rendementen: historische data "${datasets[datasetKeuze]?.naam || "zonder naam"}", ${maanden.length} maanden, gemiddeld ${doelPercentage(gemiddeld)} per jaar.`
    : vast ? `Er is geen historische data geladen. De tool rekent met het vaste rendement van ${doelPercentage(gemiddeld)} per jaar dat je zelf hebt ingevuld.`
    : `Er is geen historische data geladen. De tool rekent met een aanname: een kansverdeling met gemiddeld ${doelPercentage(gemiddeld)} per jaar. Laad data op het tabblad Historische data voor echte historische rendementen.`)
    + ` Looptijd: 1 januari ${STARTJAAR} tot en met 31 december ${eindjaar}.`;

  // Vraag 1 zonder belasting en met een vast rendement, en vraag 2: direct uit te rekenen.
  const gemiddeldZonder = inlegZonderBelasting(doel, p.V0, gelijk);
  const gemiddeldNa = inlegNaBelasting(p, doel, stelsel, gelijk);
  const zonder = vast ? null : Float64Array.from({ length: p.sims }, (_, i) => inlegZonderBelasting(doel, p.V0, maakSimulatieRendementen(p, i))).sort();
  const elkJaar = r => Array.from({ length: p.n }, () => r);
  const LAAGST = -0.99, HOOGST = 10; // zoekgebied: -99% tot 1000% per jaar
  const nodigZonder = laagsteWaarde(r => inlegZonderBelasting(doel, p.V0, elkJaar(r)) <= inleg, LAAGST, HOOGST);
  const metInleg = { ...p, Km: inleg };
  const nodigNa = laagsteWaarde(r => eindNa(metInleg, stelsel, elkJaar(r)) >= doel, LAAGST, HOOGST);
  const rendementTekst = (r, om = x => x) => (r === Infinity ? "Niet haalbaar" : r === LAAGST ? "Geen" : doelPercentage(om(r)));

  const toon = na => {
    const wacht = '<span class="zacht">Bezig…</span>';
    tabel("doelInlegTabel", koppen, [
      [`Elk jaar het gemiddelde (${doelPercentage(gemiddeld)})`, doelInlegTekst(gemiddeldZonder), doelInlegTekst(gemiddeldNa)],
      ...(vast ? [] : DOELKANSEN.map((kans, i) => [`Kans van ${kans * 100}% dat je het haalt`, doelInlegTekst(zonder[plaatsVan(kans, p.sims)]), na ? doelInlegTekst(na.bedragen[i]) : wacht])),
    ]);
    tabel("doelRendementTabel", koppen, [
      ["Nodig per jaar", rendementTekst(nodigZonder), rendementTekst(nodigNa)],
      ["Omgerekend per maand", rendementTekst(nodigZonder, naarMaand), rendementTekst(nodigNa, naarMaand)],
      ...(vast ? [] : [["Kans dat je het haalt", procentHeel(zonder.filter(k => k <= inleg).length / p.sims), na ? procentHeel(na.kans) : wacht]]),
    ]);
  };
  const totaal = p.V0 + inleg * 12 * p.n;
  element("doelVergelijk").textContent = `Je legt in totaal ${euro(totaal)} in${p.V0 > 0 ? ", inclusief je startvermogen" : ""}. `
    + (totaal >= doel ? "Dat is al genoeg voor je doelbedrag, dus je hebt geen positief rendement nodig."
      : `Ter vergelijking: het gemiddelde ${p.bron === "historisch" ? "van je historische data" : "waar de tool mee rekent"} is ${doelPercentage(gemiddeld)} per jaar.`);
  toon(null);
  if (vast) return;
  await adempauze();
  const na = mag() ? await zoekDoelInleg(p, doel, stelsel, inleg, zonder, mag) : null;
  if (na && mag()) toon(na);
}

const procentHeel = deel => (deel > 0 && deel < 0.01 ? "minder dan 1%" : deel < 1 && deel > 0.99 ? "meer dan 99%" : Math.round(deel * 100) + "%");

element("doelInvoer").onchange = element("doelInleg").onchange = () => {
  try { localStorage.setItem(DOELOPSLAG, JSON.stringify(Object.fromEntries(DOELVELDEN.map(id => [id, leesVeld(id)])))); } catch (e) { /* alleen in geheugen */ }
  toonDoel();
};
