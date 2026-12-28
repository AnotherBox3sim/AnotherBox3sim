// Controleert de berekening. Draaien: node tests/rekentest.cjs
// Klopt een uitkomst met opzet niet meer (een andere regel of een andere aanpak), reken dan eerst een voorbeeld na en
// leg de nieuwe uitkomsten vast met: node tests/rekentest.cjs --vastleggen
const assert = require("assert"), fs = require("fs"), path = require("path");
const { laad, basis, maakGeval } = require("./gevallen.cjs");

const { simuleer, VELDEN } = laad();
const STELSELS = ["nieuw", "huidig", "vab", "geen"];
const REFERENTIE = path.join(__dirname, "referentie.json");
const cent = x => Math.round(x * 100) / 100;
const bijna = (uitkomst, verwacht, wat, marge = 0.02) =>
  assert(Math.abs(uitkomst - verwacht) <= marge, `${wat}: ${uitkomst} in plaats van ${verwacht}`);

const kort = u => ({
  ...Object.fromEntries(STELSELS.map(s => [s, { eind: cent(u[s].eind), belasting: cent(u[s].belasting), onttrokken: cent(u[s].onttrokken) }])),
  latent: cent(u.nieuw.latent), restschuld: cent(u.restschuld),
});
const reken = nummer => { const { p, rendementen } = maakGeval(VELDEN, nummer); return kort(simuleer(p, rendementen)); };

if (process.argv.includes("--vastleggen")) {
  fs.writeFileSync(REFERENTIE, "[\n" + Array.from({ length: 60 }, (_, i) => JSON.stringify(reken(i))).join(",\n") + "\n]\n");
  console.log("Nieuwe referentie vastgelegd");
  process.exit();
}

const tests = {
  "zelfde uitkomsten als vastgelegd (60 gevallen, eerst gemaakt met versie 0.98)"() {
    JSON.parse(fs.readFileSync(REFERENTIE, "utf8")).forEach((verwacht, i) => {
      const uit = reken(i);
      STELSELS.forEach(s => Object.keys(verwacht[s]).forEach(post => bijna(uit[s][post], verwacht[s][post], `geval ${i}, ${s}.${post}`)));
      ["latent", "restschuld"].forEach(post => bijna(uit[post], verwacht[post], `geval ${i}, ${post}`));
    });
  },

  "geld verdwijnt niet: beginvermogen, rendement en alles wat erin en eruit gaat tellen op tot het eindvermogen"() {
    let gecontroleerd = 0;
    for (let i = 0; i < 800; i++) { // de tweede helft met onttrekken op 1 januari
      const { p, rendementen } = maakGeval(VELDEN, i % 400);
      Object.assign(p, { reeel: 0, uit: 1, wbegin: i < 400 ? 0 : 1 });
      simuleer(p, rendementen).jaren.reduce((spaar, j) => {
        STELSELS.forEach(s => {
          const x = j[s];
          if (!(x.eind > 1) || spaar[s] === null) { spaar[s] = null; return; } // vermogen op: de onttrekking is dan niet volledig betaald
          const erbij = x.begin.waarde * j.rendementNetto + x.rente + j.inleg + j.inkomsten + j.groeiInleg + x.opnieuwBelegd; // direct herbelegd geld telt wel als onttrokken, maar blijft in het vermogen
          const eraf = x.onttrekking + x.groeiOnttrek + x.pctUitgevoerd + j.schuldRente + j.aflossing + x.groeiAflos + x.belasting + x.kosten + x.transactie + x.uitgekeerd;
          bijna(x.eind + x.spaarEind, x.start + spaar[s] + erbij - eraf, `geval ${i}, ${j.jaar}, ${s}`, 0.05); // de herhaling stopt bij een halve cent
          if (p.S0 >= p.spaarMin && p.rs >= 0) assert(x.spaarEind >= Math.min(p.spaarMin, spaar[s]) - 0.01, `geval ${i}, ${j.jaar}, ${s}: spaargeld onder het minimum`);
          spaar[s] = x.spaarEind;
          gecontroleerd++;
        });
        return spaar;
      }, Object.fromEntries(STELSELS.map(s => [s, p.S0])));
    }
    assert(gecontroleerd > 5000, `te weinig jaren gecontroleerd: ${gecontroleerd}`);
  },

  "de schuld loopt sluitend af en de invoer verandert niet"() {
    for (let i = 0; i < 200; i++) {
      const { p, rendementen } = maakGeval(VELDEN, i), vooraf = JSON.stringify(p);
      const { jarenNominaal, restschuld } = simuleer({ ...p, reeel: 0 }, rendementen);
      const einde = jarenNominaal.reduce((schuld, j) => { bijna(j.schuldEind, schuld - j.aflossing, `geval ${i}, ${j.jaar}`); return j.schuldEind; }, p.D0);
      bijna(restschuld, einde, `geval ${i}, restschuld`);
      assert(p.afKlaar === 0 || jarenNominaal.at(-1).jaar < p.afKlaar || einde < 0.01 || p.afVan > p.afKlaar, `geval ${i}: schuld niet weg eind ${p.afKlaar}`);
      simuleer(p, rendementen);
      assert.strictEqual(JSON.stringify(p), vooraf);
    }
  },

  // Deze bedragen zijn los van de tool nagerekend, met een apart programma dat de verkoop zoekt door te halveren.
  "nagerekend voorbeeld: nettopensioen met heffingskortingen"() {
    const u = simuleer({ ...basis(VELDEN), V0: 800000, leeftijd: 70, aow: 67, pensA: 30000, W0: 60000, ahkaan: 1, dy: 2, uit: 1, herbeleg: 1, inf: 0, kosten: 0, fonds: 0, tk: 0, aftrek: 0 }, [0.1]);
    const [jaar] = u.jaren;
    bijna(jaar.nieuw.pensioenNetto, 28379.29, "pensioen 2029"); bijna(jaar.huidig.pensioenNetto, 25281.94, "pensioen huidig");
    bijna(u.nieuw.eind, 842780.29, "eind 2029"); bijna(u.huidig.eind, 828292.05, "eind huidig");
  },
  "nagerekend voorbeeld: onttrekken op 1 januari"() {
    const { jaren } = simuleer({ ...basis(VELDEN), V0: 500000, W0: 30000, wbegin: 1, dy: 2, herbeleg: 1, uit: 1, inf: 2, kosten: 0, fonds: 0, tk: 0, aftrek: 0 }, [0.07, 0.07, 0.07]);
    [500202.0, 499268.61, 497125.65].forEach((eind, i) => bijna(jaren[i].nieuw.eind, eind, `eind 2029-stelsel jaar ${i + 1}`));
    [492800.51, 484620.42, 475400.75].forEach((eind, i) => bijna(jaren[i].huidig.eind, eind, `eind huidig stelsel jaar ${i + 1}`));
  },
  "onttrekken op 1 januari: bij uitgekeerd dividend is het totaal niet meer dan gevraagd, en zonder rendement maakt het moment niet uit"() {
    const p = { ...basis(VELDEN), V0: 500000, W0: 30000, wbegin: 1, dy: 2, herbeleg: 0, uit: 1, inf: 0 };
    const [jaar] = simuleer(p, [0.07]).jaren;
    bijna(jaar.geen.begin.verkocht + jaar.geen.dividend, 30000, "verkoop plus dividend"); bijna(jaar.geen.uitgekeerd, 0, "extra uitgekeerd");
    const stil = { ...p, dy: 0, th: 0, vab: 0 };
    bijna(simuleer(stil, [0, 0, 0]).geen.eind, simuleer({ ...stil, wbegin: 0 }, [0, 0, 0]).geen.eind, "eind zonder rendement");
  },
  // Met de hand: (500000 - 10000) x 1,05 = 514500; (514500 - 20000 x 1,02) x 1,05 = 518805; daarna 4% eraf en x 1,05; het laatste jaar geen onttrekking.
  "nagerekend voorbeeld: de onttrekking verandert per kolom en stopt bij 0"() {
    const p = { ...basis(VELDEN), V0: 500000, wbegin: 1, dy: 0, uit: 1, inf: 2 };
    const perJaar = simuleer({ ...p, W0: 10000, wjStappen: [{ jaar: 2030, bedrag: 20000, pct: 0 }, { jaar: 2031, bedrag: 0, pct: 4 }, { jaar: 2032, bedrag: 0, pct: 0 }] }, [0.05, 0.05, 0.05, 0.05]);
    [514500, 518805, 522955.44, 549103.21].forEach((eind, i) => bijna(perJaar.jaren[i].geen.eind, eind, `eind jaar ${i + 1}`));
    const perMaand = simuleer({ ...p, inf: 0, Km: 100, Wm: 1000, wms: 2030, wmStappen: [{ jaar: 2031, bedrag: 2000, pct: 0 }, { jaar: 2032, bedrag: 0, pct: 0 }] }, [0, 0, 0, 0]);
    [501200, 489200, 465200, 465200].forEach((eind, i) => bijna(perMaand.jaren[i].geen.eind, eind, `eind jaar ${i + 1}, per maand`)); // inleg stopt zodra de onttrekking begint
  },
  "nagerekend voorbeeld: elke maand aflossen, deels uit spaargeld"() {
    const { jaren } = simuleer({ ...basis(VELDEN), V0: 500000, S0: 30000, D0: 100000, spaarMin: 15000, rd: 5, rs: 2, dy: 2, herbeleg: 1, uit: 1, inf: 2, kosten: 0, fonds: 0, tk: 0, aftrek: 0,
      afMaand: 1000, afMaandUit: { bedrag: 400 } }, [0.08, 0.08, 0.08]);
    [526309.51, 554912.05, 586008.51].forEach((eind, i) => bijna(jaren[i].nieuw.eind, eind, `eind 2029-stelsel jaar ${i + 1}`));
    [25756, 21427.12, 17011.66].forEach((spaar, i) => bijna(jaren[i].nieuw.spaarEind, spaar, `spaargeld jaar ${i + 1}`));
    [518658.22, 538861.74, 560700.73].forEach((eind, i) => bijna(jaren[i].huidig.eind, eind, `eind huidig stelsel jaar ${i + 1}`));
  },
};

let mislukt = 0;
Object.entries(tests).forEach(([naam, test]) => {
  try { test(); console.log("goed   ", naam); } catch (fout) { mislukt++; console.log("FOUT   ", naam, "\n        ", fout.message); }
});
process.exit(mislukt ? 1 : 0);
