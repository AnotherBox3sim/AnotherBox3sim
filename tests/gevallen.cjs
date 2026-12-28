// Hulp bij rekentest.cjs: laadt de rekencode en maakt gevallen met willekeurige invoer, elke keer dezelfde.
const fs = require("fs"), path = require("path"), vm = require("vm");

// De scripts zijn gewone browserscripts (geen modules); ze draaien hier samen in één afgesloten omgeving.
function laad(map = path.join(__dirname, "..")) {
  const code = ["config", "hulp", "belasting"].map(naam => fs.readFileSync(path.join(map, "js", naam + ".js"), "utf8")).join("\n");
  const omgeving = { console };
  vm.createContext(omgeving);
  vm.runInContext(code + "\nglobalThis.uit = { simuleer, VELDEN };", omgeving);
  return omgeving.uit;
}

// Standaardinvoer, zoals leesInvoer die maakt als er niets is ingevuld. Tarieven staan hier vast, zodat een nieuw
// tarief in config.js de tests niet laat mislukken.
const TARIEVEN = { t1: 35.5, t2: 38.5, grens: 60000, vrij: 1800, th: 36, f: 6.38, hvv: 60280, fs: 1.27, fd: 2.85, sdr: 3800, vab: 36, vabvrij: 1800,
  b1t1: 35.84, b1g1: 39337, b1t2: 38.02, b1g2: 80819, b1t3: 49.5, ahkmax: 3164, ahkpunt: 30910, ahkperc: 6.34,
  b1ta1: 17.94, ahkamax: 1584, ahkaperc: 3.174, okmax: 2100, okpunt: 46718, okperc: 15, aokmax: 549 };
const basis = VELDEN => ({ ...Object.fromEntries(VELDEN.map(([id, , waarde]) => [id, +waarde || 0])), ...TARIEVEN,
  wbegin: 0, // onttrekken aan het einde van het jaar; de tests voor 1 januari zetten hem aan
  startjaar: 2029, is: 2029, ks: 2029, ws: 2029, wms: 2029, afStart: 2029, Wp: 0, wmStappen: [], wjStappen: [], eenmalige: [], eenmaligeInleg: [], aflossingen: [] });

function willekeur(zaad) { // mulberry32: een kleine reeks die bij hetzelfde zaad altijd gelijk is
  return () => {
    zaad = (zaad + 0x6d2b79f5) | 0;
    let t = Math.imul(zaad ^ (zaad >>> 15), 1 | zaad);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function maakGeval(VELDEN, nummer) {
  const trek = willekeur(1000 + nummer);
  const tussen = (a, b) => Math.round((a + trek() * (b - a)) * 100) / 100, jaar = (a, b) => Math.floor(a + trek() * (b - a + 1));
  const kies = (...opties) => opties[Math.floor(trek() * opties.length)];
  const p = { ...basis(VELDEN),
    startjaar: kies(2027, 2028, 2029, 2030), V0: kies(0, tussen(5e4, 3e6), tussen(3e5, 1e6)), S0: kies(0, tussen(0, 2e5)), D0: kies(0, tussen(1e4, 4e5)),
    leeftijd: jaar(30, 75), aow: 67, pensA: kies(0, tussen(5e3, 9e4)), pens: kies(0, 2e4), pstart: jaar(2028, 2040),
    b1: kies(0, tussen(0, 1e5)), b1stop: kies(0, 2035), b1inf: kies(0, 1), b1index: kies(0, 1), ahkaan: kies(0, 1), partner: kies(0, 1),
    W0: kies(0, tussen(0, 9e4)), Wp: kies(0, 0, 4), ws: jaar(2027, 2035), we: kies(0, 2045), Wm: kies(0, tussen(0, 4e3)), wms: jaar(2027, 2035), wme: kies(0, 2040),
    I0: kies(0, tussen(0, 3e4)), is: jaar(2027, 2030), Km: kies(0, tussen(0, 3e3)), ks: jaar(2027, 2030), iinf: kies(0, 1), eiinf: kies(0, 1), eoinf: kies(0, 1),
    herbeleg: kies(0, 1), uit: kies(0, 1), spaarEerst: kies(0, 1), spaarMin: kies(0, 2e4), harvest: kies(0, 1), aftrek: kies(0, 1),
    tk: kies(0, 0.2), kosten: kies(0, 0.15), fonds: kies(0, 0.22), dy: kies(0, 2), inf: kies(0, 2.5), rs: kies(0, 2), rd: kies(0, 5), reeel: kies(0, 0, 1),
    afMaand: kies(0, tussen(0, 2e3)), afEind: kies(0, 2035), afKlaar: kies(0, jaar(2030, 2045)), afVan: jaar(2027, 2032), afJaar: kies(0, jaar(2028, 2045)),
    afMaandUit: kies({}, { bedrag: 400 }, { pct: 0.5 }), afKlaarUit: kies({}, { pct: 1 }), afIneensUit: kies({}, { bedrag: 1e4 }),
    aflossingen: kies([], [{ jaar: 2031, bedrag: 2e4, uit: kies({}, { pct: 0.4 }) }]), eenmaligeInleg: kies([], [{ jaar: 2031, bedrag: 2e4 }]),
    eenmalige: kies([], [{ jaar: 2033, pct: 0.1, herbeleg: kies(0, 0.5) }, { jaar: 2033, bedrag: 2e4, herbeleg: kies(0, 0.3) }]) };
  // Een eindjaar (tot en met) is nu een kolom zonder bedrag vanaf het jaar erna.
  [["we", "wjStappen"], ["wme", "wmStappen"]].forEach(([eind, naam]) => { if (p[eind]) p[naam] = [{ jaar: p[eind] + 1, bedrag: 0, pct: 0 }]; delete p[eind]; });
  return { p, rendementen: Array.from({ length: jaar(5, 30) }, () => tussen(-25, 35) / 100) };
}

module.exports = { laad, basis, maakGeval };
