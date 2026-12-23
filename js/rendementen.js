// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Rendementen: historische data, bootstrap, kansverdelingen (normaal, Student-t).
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// Voorspelbare willekeurige getallen (mulberry32): hetzelfde zaad geeft dezelfde reeks.
function maakToeval(start) {
  let toestand = start;
  return () => {
    toestand = (toestand + 0x6D2B79F5) | 0;
    let t = Math.imul(toestand ^ (toestand >>> 15), 1 | toestand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Maandrendementen zoals het model ze gebruikt. Zijn de data koersen na dividenduitkering, dan komt het dividend
// (% per jaar uit de instellingen van het tabblad, gelijk over de maanden verdeeld) erbij om het totaalrendement te krijgen.
let koersCache = { sleutel: "", lijst: [] };
function maandenVoor(dy) {
  if (!koersData || !(dy > 0)) return maanden;
  const sleutel = `${maanden.length}:${maanden[0]}:${maanden[maanden.length - 1]}:${dy}`;
  if (koersCache.sleutel !== sleutel) koersCache = { sleutel, lijst: maanden.map(r => (1 + r) * (1 + dy / 100) ** (1 / 12) - 1) };
  return koersCache.lijst;
}
const huidigDividend = () => (typeof invoer !== "undefined" && invoer ? invoer.dy : 0);

const heeftData = () => maanden.length >= MINIMUM_MAANDEN;

// Rekenen kan zonder data als de rendementen uit een kansverdeling of een vast rendement komen.
const kanRekenen = () => heeftData() || ["vast", "normaal", "student"].includes(element("bron").value);

// Bootstrap: trek aaneengesloten blokken maanden uit de geschiedenis (cirkelvormig) en
// maak daar per jaar het samengestelde rendement van. Reeks 0 gebruikt het gemiddelde.
function maakHistorischeRendementen(p, nummer, toeval) {
  const maanden = maandenVoor(p.dy); // lokaal: totaalrendement per maand
  const aantal = maanden.length;
  if (!nummer) {
    // Meetkundig (samengesteld) gemiddelde, hetzelfde als "gemiddeld rendement per jaar" bij Historische data.
    // Het rekenkundig gemiddelde van maandrendementen ligt hoger (door de schommelingen) en zou het rendement overschatten.
    const jaarlijks = maanden.reduce((v, r) => v * (1 + r), 1) ** (12 / aantal) - 1;
    return Array.from({ length: p.n }, () => jaarlijks);
  }
  const blok = Math.max(1, Math.min(Math.round(p.blok) || 12, aantal));
  const getrokken = [];
  while (getrokken.length < 12 * p.n) {
    const start = Math.floor(toeval() * aantal);
    for (let k = 0; k < blok && getrokken.length < 12 * p.n; k++) getrokken.push(maanden[(start + k) % aantal]);
  }
  return Array.from({ length: p.n }, (_, jaar) =>
    getrokken.slice(jaar * 12, jaar * 12 + 12).reduce((waarde, r) => waarde * (1 + r), 1) - 1);
}

// Standaardnormaal getal (Box-Muller) en Student-t getal uit gelijkmatige toevalsgetallen.
function normaalGetal(toeval) {
  return Math.sqrt(-2 * Math.log(1 - toeval())) * Math.cos(2 * Math.PI * toeval());
}

function gammaGetal(vorm, toeval) { // Marsaglia-Tsang, voor vorm >= 1
  const d = vorm - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { x = normaalGetal(toeval); v = 1 + c * x; } while (v <= 0);
    v = v * v * v;
    const u = 1 - toeval();
    if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v;
  }
}

function studentGetal(nu, toeval) {
  const chiKwadraat = 2 * gammaGetal(nu / 2, toeval);
  return normaalGetal(toeval) / Math.sqrt(chiKwadraat / nu);
}

// Jaarrendementen uit een kansverdeling: elke maand een logrendement met gemiddelde m en spreiding s, dat per jaar
// wordt samengesteld. Normaal: logrendementen zijn normaal verdeeld (lognormale rendementen). Student-t: dezelfde
// spreiding, maar met zwaardere staarten (vaker flinke dalingen en stijgingen), zoals echte maandrendementen.
// mu is het samengestelde jaarrendement (de mediaan van het jaarrendement), sigma de standaardafwijking per jaar.
function maakVerdelingRendementen(p, toeval) {
  const m = Math.log(1 + p.mu / 100) / 12;
  const s = (p.sigma / 100) / Math.sqrt(12);
  const schaal = p.bron === "student" ? Math.sqrt((p.nu - 2) / p.nu) : 1; // zelfde variantie als de normale verdeling
  return Array.from({ length: p.n }, () => {
    let som = 0;
    for (let maand = 0; maand < 12; maand++) {
      const z = p.bron === "student" ? studentGetal(p.nu, toeval) * schaal : normaalGetal(toeval);
      som += m + s * z;
    }
    return Math.exp(som) - 1;
  });
}

// Schat de parameters uit de geladen maandrendementen (logrendementen): gemiddelde, spreiding en overtollige kurtosis.
function schatVerdeling() {
  const l = maandenVoor(huidigDividend()).map(r => Math.log(1 + r));
  const n = l.length;
  const m = l.reduce((a, b) => a + b, 0) / n;
  const varianceSteekproef = l.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1);
  const variancePopulatie = l.reduce((a, b) => a + (b - m) ** 2, 0) / n;
  const kurtosis = l.reduce((a, b) => a + (b - m) ** 4, 0) / n / (variancePopulatie ** 2) - 3;
  const nu = kurtosis > 0.15 ? Math.min(30, Math.max(3, 4 + 6 / kurtosis)) : 30;
  return { mu: (Math.exp(12 * m) - 1) * 100, sigma: Math.sqrt(varianceSteekproef * 12) * 100, nu, kurtosis };
}

// Reeks 0 is het vaste gemiddelde uit de data, andere nummers zijn getrokken reeksen.
function maakRendementen(p, nummer) {
  if (p.bron === "vast") return Array.from({ length: p.n }, () => p.vastRend / 100);
  const toeval = maakToeval(zaad * 100003 + nummer);
  if ((p.bron === "normaal" || p.bron === "student") && p.gemmu >= 1) return Array.from({ length: p.n }, () => p.mu / 100); // elk jaar het gemiddelde van de verdeling
  if (p.bron === "normaal" || p.bron === "student") return maakVerdelingRendementen(p, toeval);
  return maakHistorischeRendementen(p, nummer, toeval);
}

// Rendementen voor de extra simulaties: altijd een willekeurige trekking uit de hele dataset,
// nooit het vaste gemiddelde en nooit de gekozen reeks. Eigen zaad, gelijk voor alle tabbladen.
function maakSimulatieRendementen(p, nummer) {
  const toeval = maakToeval(7000000 + simulatieZaad * 1000003 + nummer);
  if (p.bron === "normaal" || p.bron === "student") return maakVerdelingRendementen(p, toeval);
  if (!heeftData()) return Array.from({ length: p.n }, () => p.vastRend / 100); // vast rendement zonder data: geen spreiding
  return maakHistorischeRendementen(p, nummer + 1, toeval); // nummer + 1: nooit 0, dus altijd willekeurig
}
