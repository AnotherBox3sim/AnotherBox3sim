// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Simulaties verdelen over meerdere processorkernen (web workers), zodat ze sneller klaar zijn en de pagina intussen reageert.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// Van elke simulatie bewaren we alleen deze getallen, achter elkaar in één lange lijst (Float64Array). Netto eindvermogen = eind min latent.
const BEWAARD = [["nieuw", "belasting"], ["nieuw", "eind"], ["nieuw", "latent"], ["huidig", "belasting"], ["huidig", "eind"],
  ["vab", "belasting"], ["vab", "eind"], ["geen", "belasting"], ["geen", "eind"]];

// Rekent simulatie van t/m tot-1 door; met een lijst nummers zijn dat plekken in die lijst. klaarVoor = tijdstip waarop we stoppen, ook als het stuk nog niet af is.
function rekenStuk(p, van, tot, nummers = null, klaarVoor = Infinity) {
  const getallen = [];
  let plek = van;
  do {
    const uitkomst = simuleer(p, maakSimulatieRendementen(p, nummers ? nummers[plek] : plek));
    BEWAARD.forEach(([stelsel, post]) => getallen.push(uitkomst[stelsel][post]));
  } while (++plek < tot && performance.now() < klaarVoor);
  return Float64Array.from(getallen);
}

// Een kern kan geen scripts laden als de pagina rechtstreeks van schijf is geopend. Daarom krijgt hij de code als tekst mee.
// Gebruikt de berekening een nieuwe functie of constante, dan moet die in deze lijst staan (tests/schermtest.mjs controleert dat).
function kernCode() {
  const functies = { heffing2029, maandFactor, schuldJaar, gemisteOpbrengst, box1Belasting, heffingskorting, betaalOnttrekking, renteOver,
    vermogenVoorOnttrekking, beginOnttrekking, jaar2029, kasstroom, jaarHuidig, jaarVAB, deflateer, inPeriode, telOp, inkomenInJaar, maandKolommen, jaarKolommen, kolomInJaar, onttrekkingInJaar, inlegInJaar,
    metPensioen, totalenVan, simuleer, aantalPersonen, maakToeval, maandenVoor, heeftData, maakHistorischeRendementen, normaalGetal, gammaGetal,
    studentGetal, maakVerdelingRendementen, maakSimulatieRendementen, rekenStuk };
  const vast = { STARTJAAR, REGELINGSJAAR, VERLIESDREMPEL, MINIMUM_MAANDEN, BEWAARD };
  return Object.entries(vast).map(([naam, waarde]) => `const ${naam} = ${JSON.stringify(waarde)};`).join("\n")
    + `\nconst REEEL_NIET_SCHALEN = new Set(${JSON.stringify([...REEEL_NIET_SCHALEN])});`
    + `\nlet maanden, koersData, simulatieZaad, koersCache = { sleutel: "", lijst: [] };\n`
    + Object.entries(functies).map(([naam, functie]) => `const ${naam} = ${functie};`).join("\n")
    + `\nonmessage = ({ data }) => {
      ({ maanden, koersData, simulatieZaad } = data);
      try { postMessage({ id: data.id, getallen: rekenStuk(data.p, data.van, data.tot, data.nummers) }); }
      catch (fout) { postMessage({ id: data.id, fout: String(fout) }); }
    };`;
}

const KERNEN_STOPPEN_NA = 20000; // milliseconden zonder werk; daarna geven we het geheugen terug
let kernen = null; // null: nog niet gestart; leeg: werkt niet in deze browser
let kernenRust = 0;

function startKernen() {
  if (kernen) return kernen;
  const aantal = Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)); // één kern blijft vrij voor de pagina
  try {
    const adres = URL.createObjectURL(new Blob([kernCode()], { type: "text/javascript" }));
    kernen = Array.from({ length: aantal }, () => maakKern(adres));
  } catch (fout) { kernen = []; }
  return kernen;
}

function maakKern(adres) {
  const werker = new Worker(adres), wachtend = new Map();
  let volgendId = 0;
  werker.onmessage = ({ data }) => {
    const { klaar, mis } = wachtend.get(data.id);
    wachtend.delete(data.id);
    if (data.fout) mis(new Error(data.fout)); else klaar(data.getallen);
  };
  werker.onerror = gebeurtenis => {
    gebeurtenis.preventDefault();
    wachtend.forEach(({ mis }) => mis(new Error("De rekenkern start niet")));
    wachtend.clear();
  };
  return {
    stop: () => werker.terminate(),
    bezig: () => wachtend.size > 0,
    reken: ({ p, van, tot, nummers }) => new Promise((klaar, mis) => {
      const id = volgendId++;
      wachtend.set(id, { klaar, mis });
      werker.postMessage({ id, p, van, tot, nummers, maanden, koersData, simulatieZaad });
    }),
  };
}

// Zonder werk stoppen de kernen na een tijdje; bij de volgende berekening starten ze weer.
function laatKernenRusten() {
  clearTimeout(kernenRust);
  kernenRust = setTimeout(() => {
    if (!kernen?.length) return;
    if (kernen.some(kern => kern.bezig())) return laatKernenRusten();
    kernen.forEach(kern => kern.stop());
    kernen = null;
  }, KERNEN_STOPPEN_NA);
}

const adempauze = () => new Promise(verder => setTimeout(verder, 0)); // de pagina mag intussen reageren
const REKENSTUK = 40; // milliseconden rekenen per keer als de pagina het zelf doet

// Rekent alle stukken { p, van, tot, bewaar } door, eventueel met nummers (zie rekenStuk). mag() wordt voor elk stuk gevraagd: false = stoppen. na() volgt na elk stuk.
async function verdeelOverKernen(stukken, mag, na) {
  const wachtrij = [...stukken];
  clearTimeout(kernenRust);
  await Promise.all(startKernen().map(async kern => {
    while (wachtrij.length && mag()) {
      const stuk = wachtrij.shift();
      try { stuk.bewaar(await kern.reken(stuk), stuk.van); }
      catch (fout) { wachtrij.push(stuk); kernen = []; return; } // werkt niet: hieronder rekent de pagina zelf verder
      na();
    }
  }));
  for (const { p, van, tot, nummers, bewaar } of wachtrij) {
    for (let begin = van; begin < tot;) {
      if (!mag()) return laatKernenRusten();
      const getallen = rekenStuk(p, begin, tot, nummers, performance.now() + REKENSTUK);
      bewaar(getallen, begin);
      begin += getallen.length / BEWAARD.length;
      na();
      await adempauze();
    }
  }
  laatKernenRusten();
}
