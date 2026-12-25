// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Opstarten: velden opbouwen, opgeslagen waarden laden, gebeurtenissen koppelen en eerste berekening. Wordt als laatste geladen.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

try {
  const bewaard = JSON.parse(localStorage.getItem(KOLOMOPSLAG));
  if (Array.isArray(bewaard)) zichtbareKolommen = new Set(["jaar", ...bewaard.filter(id => JAARKOLOMMEN.some(k => k.id === id))]);
} catch (e) { /* standaardkeuze houden */ }

element("tabs").onclick = gebeurtenis => {
  if (gebeurtenis.target.closest(".kruis")) {
    if (!wisBevestigen) { wisBevestigen = true; return toonTabs(); } // eerst bevestigen, dan pas verwijderen
    tabbladen.splice(actief, 1);
    bewaar();
    return kies(Math.min(actief, tabbladen.length - 1));
  }
  const pijl = gebeurtenis.target.closest(".pijl");
  if (pijl) return verplaats(actief, actief + +pijl.dataset.r);
  const knop = gebeurtenis.target.closest("button");
  if (!knop || gebeurtenis.target.tagName === "INPUT") return;
  const i = [...element("tabs").children].indexOf(knop), nu = Date.now();
  if (i < tabbladen.length && laatsteKlik.i === i && nu - laatsteKlik.tijd < 450) {
    laatsteKlik = { i: -1, tijd: 0 };
    return hernoem(i);
  }
  laatsteKlik = { i, tijd: nu };
  kies(i);
};

try {
  const bewaard = JSON.parse(localStorage.getItem(STELSELOPSLAG));
  if (Array.isArray(bewaard) && bewaard.filter(s => STELSELS.some(([id]) => id === s)).length >= 1) gekozenStelsels = new Set(bewaard);
} catch (e) { /* alle drie */ }

// Dubbelklik op een getal in de invoertabel van Vergelijken om de invoer van dat tabblad te wijzigen.
element("vi").ondblclick = gebeurtenis => {
  const naamCel = gebeurtenis.target.closest("th[data-naamtab]");
  if (naamCel) return hernoemInVergelijking(naamCel);
  const cel = gebeurtenis.target.closest("td.wijzigbaar");
  if (!cel || cel.querySelector("input")) return;
  const tab = tabbladen[+cel.dataset.tab], id = cel.dataset.veld;
  const [, , standaard, soort] = SIMVELDEN.find(veld => veld[0] === id);
  const huidig = tab.waarden[id] ?? standaard;
  const opslaan = waarde => {
    if (soort === "tekst" ? typeof waarde !== "string" : !Number.isFinite(waarde)) return;
    tab.waarden[id] = waarde;
    bewaar();
    toonVergelijking(); // de andere tabbladen komen uit de cache; alleen dit tabblad wordt opnieuw berekend
  };
  if (soort === "checkbox") return opslaan(+huidig >= 1 ? 0 : 1); // ja/nee wisselt direct
  const veld = document.createElement("input");
  veld.type = soort === "tekst" ? "text" : "number";
  veld.step = "any";
  veld.value = soort === "jaar" && !+huidig ? "" : huidig;
  if (soort === "jaar") veld.placeholder = "geen";
  veld.setAttribute("aria-label", "Nieuwe waarde");
  cel.textContent = "";
  cel.appendChild(veld);
  let klaar = false;
  const stop = bewaren => {
    if (klaar) return;
    klaar = true;
    if (bewaren && soort === "jaar" && veld.value === "") opslaan(0);
    else if (bewaren && veld.value !== "") opslaan(soort === "tekst" ? veld.value : +veld.value);
    else toonVergelijking();
  };
  veld.onkeydown = e => { if (e.key === "Enter") stop(true); if (e.key === "Escape") stop(false); };
  veld.onblur = () => stop(true);
  veld.focus();
  veld.select();
};

// Velden onder elkaar; een id die met ## begint is een subkopje binnen het blok.
function veldenMetSubkoppen(ids) {
  const delen = [{ kop: "", ids: [] }];
  ids.forEach(id => { if (id.startsWith("##")) delen.push({ kop: id.slice(2), ids: [] }); else delen[delen.length - 1].ids.push(id); });
  return delen.map(d => `${d.kop ? `<h5 class="subkop">${d.kop}</h5>` : ""}<div class="velden stapel">${maakVelden(d.ids.map(id => SIMVELDEN.find(veld => veld[0] === id)))}</div>`).join("");
}

// Elke groep bestaat uit subgroepen (kopjes beginnen met #); die staan naast elkaar als er ruimte is, de velden onder elkaar.
element("in").innerHTML = GROEPEN.map(([titel, ids]) => {
  const subs = [];
  ids.forEach(id => {
    if (id.startsWith("#") && !id.startsWith("##")) subs.push({ titel: id.slice(1), ids: [] });
    else (subs.length ? subs : subs.push({ titel: "", ids: [] }) && subs)[subs.length - 1].ids.push(id);
  });
  return `<fieldset class="groep${NAAST_GROEPEN.includes(titel) ? " naast" : ""}"><legend>${titel}</legend><div class="subgroepen"${KOLOMBREEDTES[titel] ? ` style="--kolommen:${KOLOMBREEDTES[titel]}"` : ""}>${subs.map(sub => `<div class="sub" data-sub="${sub.titel}">${sub.titel ? `<h4>${sub.titel}</h4>` : ""}
${veldenMetSubkoppen(sub.ids.filter(id => id !== "@eenmalig" && id !== "@inleg"))}${sub.ids.includes("@eenmalig") ? EENMALIG_UITLEG : ""}${sub.ids.includes("@inleg") ? INLEG_UITLEG : ""}</div>`).join("")}</div></fieldset>`;
}).join("");

// Eenvoudige weergave: de gekozen subblokken verhuizen naar één blok; bij de uitgebreide weergave gaan ze terug op hun plek.
element("in").insertAdjacentHTML("afterbegin", `<fieldset class="groep naast" id="eenvoudig" hidden><legend>Invoer</legend><div class="subgroepen" style="--kolommen:1fr 1fr 1fr"></div></fieldset>`);
// Elk invoerblok kan worden ingeklapt door op de titel te klikken; de keuze wordt bewaard.
const DICHTOPSLAG = "box3-invoerblokken-dicht";
let dichteBlokken = [];
try { dichteBlokken = JSON.parse(localStorage.getItem(DICHTOPSLAG)) || []; } catch (e) { /* alles open */ }
document.querySelectorAll("#in > fieldset.groep").forEach(blok => {
  const kop = blok.querySelector("legend");
  kop.tabIndex = 0;
  kop.setAttribute("role", "button");
  const zet = dicht => {
    blok.classList.toggle("dicht", dicht);
    kop.setAttribute("aria-expanded", String(!dicht));
  };
  zet(dichteBlokken.includes(kop.textContent));
  const wissel = () => {
    zet(!blok.classList.contains("dicht"));
    dichteBlokken = dichteBlokken.filter(t => t !== kop.textContent);
    if (blok.classList.contains("dicht")) dichteBlokken.push(kop.textContent);
    try { localStorage.setItem(DICHTOPSLAG, JSON.stringify(dichteBlokken)); } catch (e) { /* alleen in geheugen */ }
  };
  kop.onclick = wissel;
  kop.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); wissel(); } };
});
const subPlaatsen = new Map();
// In de simpele weergave is "Dividend en rente" een eigen blok; in de uitgebreide weergave een tussenkopje onder Vermogen.
let dividendBlok = null;
function maakDividendBlok() {
  if (dividendBlok) return dividendBlok.sub;
  const kop = [...document.querySelectorAll(".sub h5.subkop")].find(h => h.textContent === "Dividend en rente");
  const velden = kop?.nextElementSibling;
  if (!velden) return null;
  const sub = document.createElement("div");
  sub.className = "sub";
  sub.dataset.sub = "Dividend en rente";
  const h4 = document.createElement("h4");
  h4.textContent = "Dividend en rente";
  const plek = document.createComment("dividend");
  velden.replaceWith(plek);
  sub.append(h4, velden);
  kop.hidden = true;
  dividendBlok = { sub, kop, velden, plek };
  return sub;
}
function herstelDividendBlok() {
  if (!dividendBlok) return;
  dividendBlok.plek.replaceWith(dividendBlok.velden);
  dividendBlok.kop.hidden = false;
  dividendBlok.sub.remove();
  dividendBlok = null;
}
// Deze invoervelden verschijnen niet in de simpele weergave.
["harvest", "eigen2029", "e1", "e2", "evrij", "I0", "is", "W0", "ws", "ie", "Km", "ks", "ke", "Wm", "wms", "we", "wme", "iinf"].forEach(id => { element(id).closest("label").dataset.uitgebreid = ""; });
// In de simpele weergave staat de keuze voor het (gemiddelde) rendement onder "Belasting en rendement".
let inlegTabel = null;
const SIMPELE_TIPS = {
  Km: "Een vast bedrag dat je elke maand inlegt, in prijzen van het startjaar. Het is onbelast, bijvoorbeeld een maandelijkse storting. Het begint in het startjaar dat je rechts invult en stopt vanaf het jaar waarin de onttrekking begint. Elk maandbedrag telt vanaf het einde van de maand mee in het rendement.",
  Wm: "Een vast bedrag dat je elke maand opneemt, in prijzen van het startjaar. Het telt als uitgaven. Het begint in het startjaar dat je rechts invult. Elk maandbedrag gaat aan het einde van de maand uit je vermogen.\n\nHet nettopensioen vanaf de AOW-leeftijd (na box 1 belasting en heffingskortingen) telt mee voor dit gewenste bedrag: de beleggingen leveren alleen het verschil. Ander box 1 inkomen telt niet mee.",
  iinf: "De inleg per maand stijgt elk jaar mee met de inflatie. De onttrekking per maand stijgt altijd mee met de inflatie."
};
// In de simpele weergave staan inleg en onttrekking per maand in één kleine tabel: de invoervakken zelf verhuizen naar de tabel.
function voegInlegEnOnttrekkingSamen(eenvoudig) {
  const inleg = document.querySelector('.sub[data-sub="Inleg (onbelast)"]');
  if (!inleg) return;
  const kop = inleg.querySelector("h4");
  const rijen = [["Inleg per maand (€)", "Km", "ks"], ["Onttrekking per maand (€)", "Wm", "wms"], ["Inflatiecorrectie", "iinf", null]];
  if (eenvoudig && !inlegTabel) {
    const tabel = document.createElement("table");
    tabel.className = "inlegtabel";
    tabel.innerHTML = "<tbody></tbody>";
    const verhuisd = [];
    rijen.forEach(([naam, bedrag, jaar]) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.append(naam);
      const tip = element(bedrag).closest("label").querySelector("button.vraag");
      if (tip) {
        verhuisd.push({ knop: tip, ouder: tip.parentNode, tekst: tip.dataset.tip });
        if (SIMPELE_TIPS[bedrag]) tip.dataset.tip = SIMPELE_TIPS[bedrag]; // in de simpele weergave staat er niets over het jaarbedrag in
        th.append(" ", tip);
      }
      tr.appendChild(th);
      [bedrag, jaar].forEach(id => {
        const td = document.createElement("td");
        if (id) {
          const veld = element(id);
          verhuisd.push({ veld, label: veld.closest("label"), placeholder: veld.placeholder, titel: veld.title });
          if (veld.type !== "checkbox") {
            const isJaar = id === jaar;
            veld.placeholder = isJaar ? "startjaar" : "bedrag";
            if (isJaar) { td.className = "jaarcel"; veld.title = `Startjaar: de ${bedrag === "Km" ? "inleg" : "onttrekking"} per maand begint in dit jaar`; } // alleen in de simpele weergave else { td.className = "bedragcel"; veld.dataset.leegbij0 = ""; if (+veld.value === 0) veld.value = ""; } // bedrag: leeg met voorbeeldtekst zolang er niets is ingevuld (de waarde is dan 0)
          }
          td.appendChild(veld);
        }
        tr.appendChild(td);
      });
      if (!jaar) tr.lastChild.remove(); // de checkbox krijgt twee kolommen
      if (!jaar) tr.lastChild.colSpan = 2;
      tabel.tBodies[0].appendChild(tr);
    });
    inleg.appendChild(tabel);
    inlegTabel = { tabel, verhuisd };
    if (kop) kop.textContent = "Inleg en onttrekking";
  } else if (!eenvoudig && inlegTabel) {
    inlegTabel.verhuisd.forEach(v => {
      if (v.veld) {
        if (v.veld.type !== "checkbox") { v.veld.placeholder = v.placeholder; v.veld.title = v.titel || ""; if ("leegbij0" in v.veld.dataset) { delete v.veld.dataset.leegbij0; if (v.veld.value === "") v.veld.value = "0"; } }
        if (v.veld.type === "checkbox") v.label.prepend(v.veld); else v.label.appendChild(v.veld); }
      else { v.ouder.appendChild(v.knop); if (v.tekst !== undefined) v.knop.dataset.tip = v.tekst; }
    });
    inlegTabel.tabel.remove();
    inlegTabel = null;
    if (kop) kop.textContent = "Inleg (onbelast)";
  }
}
let vastRendementPlek = null;
function verplaatsVastRendement(eenvoudig) {
  toonVastRendement(); // zorgt dat de tekst bestaat
  const labels = [element("vastrendtekst"), element("gemrend").closest("label"), element("gemmu").closest("label")];
  const belasting = element("in").querySelector('.sub[data-sub="Belasting"]') || element("eenvoudig").querySelector('.sub[data-sub="Belasting"]');
  if (!belasting) return;
  const kop = belasting.querySelector("h4");
  if (eenvoudig) {
    if (!vastRendementPlek) vastRendementPlek = labels[1].parentNode;
    labels.forEach(l => belasting.querySelector(".velden").appendChild(l));
    if (kop) kop.textContent = "Belasting en rendement";
  } else if (vastRendementPlek) {
    labels.forEach(l => vastRendementPlek.appendChild(l));
    vastRendementPlek.before(labels[0]); // de zin staat boven de vinkjes
    vastRendementPlek = null;
    if (kop) kop.textContent = "Belasting";
  }
}
function zetWeergave(weergave, bewaren = true) {
  const eenvoudig = weergave === "eenvoudig";
  const houder = element("eenvoudig").querySelector(".subgroepen");
  if (eenvoudig) {
    EENVOUDIGE_BLOKKEN.forEach(titel => {
      if (titel === "Dividend en rente") { const nieuw = maakDividendBlok(); if (nieuw) houder.appendChild(nieuw); return; }
      const blok = element("in").querySelector(`.sub[data-sub="${titel}"]`);
      if (!blok || subPlaatsen.has(titel)) return;
      const plek = document.createComment(titel);
      blok.replaceWith(plek);
      subPlaatsen.set(titel, plek);
      houder.appendChild(blok);
    });
  } else {
    herstelDividendBlok();
    subPlaatsen.forEach((plek, titel) => {
      const blok = houder.querySelector(`.sub[data-sub="${titel}"]`);
      if (blok) plek.replaceWith(blok);
    });
    subPlaatsen.clear();
  }
  verplaatsVastRendement(eenvoudig);
  voegInlegEnOnttrekkingSamen(eenvoudig);
  if (typeof synchroniseerInlegModus === "function") synchroniseerInlegModus(); // de velden staan weer in hun label
  element("eenvoudig").hidden = !eenvoudig;
  if (eenvoudig) element("waardevak").open = true;
  document.body.classList.toggle("eenvoudig", eenvoudig);
  if (typeof zetSpreidingKop === "function") zetSpreidingKop();
  if (!element("verg").hidden && typeof toonVergelijking === "function") toonVergelijking(); // de invoertabel bij Vergelijken volgt de weergave
  else if (typeof uitkomst !== "undefined" && uitkomst && typeof herbereken === "function") herbereken(); // grafieken opnieuw tekenen op de juiste breedte
  document.querySelectorAll("#weergaverij button").forEach(knop => knop.classList.toggle("aan", knop.dataset.weergave === weergave));
  if (bewaren) { try { localStorage.setItem(WEERGAVEOPSLAG, weergave); } catch (e) { /* alleen in geheugen */ } }
}
// In de simpele weergave blijft de waardeontwikkeling altijd open; de knop in de kop blijft gewoon werken.
element("waardevak").querySelector("summary").addEventListener("click", e => {
  if (document.body.classList.contains("eenvoudig") && !e.target.closest("button")) e.preventDefault();
});
let hertekenen = 0;
window.addEventListener("resize", () => {
  if (!document.body.classList.contains("eenvoudig") || !element("sim").offsetParent) return;
  clearTimeout(hertekenen);
  hertekenen = setTimeout(() => { if (typeof uitkomst !== "undefined" && uitkomst) herbereken(); }, 200);
});
document.querySelectorAll("#weergaverij button").forEach(knop => { knop.onclick = () => zetWeergave(knop.dataset.weergave); });
// Uitgebreide weergave, blokken Inleg en Onttrekking: twee knoppen wisselen tussen per maand en per jaar; alleen de velden van de gekozen vorm staan in beeld.
// Het eerste veld van elke vorm is het bedrag; het bedrag van de andere vorm wordt bij het wisselen leeggemaakt, zodat er maar één vorm meetelt.
const WISSELS = [
  { sub: "Inleg (onbelast)", maand: ["Km", "ks", "ke"], jaar: ["I0", "is", "ie"], isJaar: () => +leesVeld("I0") > 0 && !(+leesVeld("Km") > 0) },
  { sub: "Onttrekking", maand: ["Wm", "wms", "wme"], jaar: ["W0", "ws", "we"], isJaar: () => element("W0").value.trim() !== "" && !(+leesVeld("Wm") > 0) },
];
WISSELS.forEach(w => {
  const wissel = document.createElement("div");
  wissel.className = "weergaverij inlegwissel";
  wissel.dataset.uitgebreid = "";
  wissel.innerHTML = '<button type="button" data-modus="maand">Per maand</button><button type="button" data-modus="jaar">Per jaar</button>';
  document.querySelector(`.sub[data-sub="${w.sub}"] h4`).after(wissel);
  w.knoppen = wissel;
  wissel.onclick = gebeurtenis => { const knop = gebeurtenis.target.closest("button[data-modus]"); if (knop) kiesWisselModus(w, knop.dataset.modus); };
});
function toonWisselModus(w, modus) {
  ["maand", "jaar"].forEach(naam => w[naam].forEach(id => element(id).closest("label")?.classList.toggle("inlegverborgen", naam !== modus))); // in de simpele weergave staan sommige velden in de tabel, niet in een label
  w.knoppen.querySelectorAll("button").forEach(knop => knop.classList.toggle("aan", knop.dataset.modus === modus));
}
function kiesWisselModus(w, modus) {
  const bedrag = element(w[modus === "maand" ? "jaar" : "maand"][0]);
  if (bedrag.value.trim() !== "" && +bedrag.value !== 0 || (bedrag.type === "text" && bedrag.value.trim() !== "")) { zetVeld(bedrag.id, 0); bedrag.dispatchEvent(new Event("change", { bubbles: true })); }
  toonWisselModus(w, modus);
}
// Bij het openen van een tabblad: per jaar als alleen daar een bedrag staat, anders per maand (standaard).
function synchroniseerInlegModus() {
  WISSELS.forEach(w => toonWisselModus(w, w.isJaar() ? "jaar" : "maand"));
}

{
  let bewaard = "eenvoudig";
  try { bewaard = localStorage.getItem(WEERGAVEOPSLAG) === "uitgebreid" ? "uitgebreid" : "eenvoudig"; } catch (e) { /* standaard */ }
  zetWeergave(bewaard, false);
}

element("eigen2029").addEventListener("change", toonEigenTarief);
toonEigenTarief();

element("tv").innerHTML = TARIEFGROEPEN.map(([titel, ids, toelichting]) =>
  `<fieldset class="groep naast tarieven"><legend>${titel}</legend>${toelichting ? `<p class="uitleg">${toelichting}</p>` : ""}<div class="velden stapel">${maakVelden(ids.map(id => TARIEFVELDEN.find(veld => veld[0] === id)))}</div></fieldset>`).join("");

try {
  const bewaard = JSON.parse(localStorage.getItem(TARIEFOPSLAG)) || {};
  TARIEVEN.forEach(id => { if (id in bewaard) element(id).value = bewaard[id]; });
} catch (e) { /* standaardwaarden houden */ }

element("tv").onchange = bewaarTarieven;

// Stelselkeuze in de instellingen van een tabblad: minimaal één stelsel blijft aan.
["st2029", "sthuidig", "stvab", "stgeen"].forEach(id => {
  element(id).addEventListener("change", () => {
    if (!["st2029", "sthuidig", "stvab", "stgeen"].some(x => element(x).checked)) element(id).checked = true;
  });
});

// Kolomkeuze voor de tabel per jaar
tekenKolomkeuze();

element("kolomlijst").onchange = gebeurtenis => {
  const id = gebeurtenis.target.dataset.kolom;
  if (!id || JAARKOLOMMEN.find(k => k.id === id)?.vast) return; // de kolom Jaar blijft altijd zichtbaar
  if (gebeurtenis.target.checked) zichtbareKolommen.add(id); else zichtbareKolommen.delete(id);
  bewaarKolommen();
  if (uitkomst) toonJaren();
};

element("kolommenAlle").onclick = () => {
  zichtbareKolommen = new Set(JAARKOLOMMEN.map(k => k.id));
  bewaarKolommen(); tekenKolomkeuze(); if (uitkomst) toonJaren();
};

element("kolommenKern").onclick = () => {
  zichtbareKolommen = new Set(JAARKOLOMMEN.filter(k => k.standaard).map(k => k.id));
  bewaarKolommen(); tekenKolomkeuze(); if (uitkomst) toonJaren();
};

element("laad").onclick = () => laadTekst(element("plak").value);

element("wisdata").onclick = () => zetMaanden([], "");

element("herlaad").onclick = laadChartsCsv;

element("bestand").onchange = () => {
  const bestand = element("bestand").files[0];
  if (!bestand) return;
  const lezer = new FileReader();
  lezer.onload = () => laadTekst(String(lezer.result));
  lezer.readAsText(bestand);
};

try {
  let bewaard = JSON.parse(localStorage.getItem(MAANDOPSLAG));
  if (Array.isArray(bewaard)) bewaard = { bron: "upload", rendementen: bewaard }; // oud formaat
  maanden = bewaard?.rendementen || [];
  bron = bewaard?.bron || "";
} catch (e) { maanden = []; }

try { koersData = localStorage.getItem(KOERSOPSLAG) === "1"; } catch (e) { koersData = false; }
element("koersdata").checked = koersData;
element("koersdata").onchange = () => {
  koersData = element("koersdata").checked;
  try { localStorage.setItem(KOERSOPSLAG, koersData ? "1" : "0"); } catch (e) { /* alleen in geheugen */ }
  if (!verdelingBewerkt) vulVerdelingUitData();
  toonVerdelingInfo();
  toonDataStatus();
  herbereken();
};

toonDataStatus();

element("herstel").onclick = () => {
  TARIEFVELDEN.forEach(([id, , standaard]) => (element(id).value = standaard));
  bewaarTarieven();
};

element("in").onchange = wijzig;

// Eenmalige onttrekkingen: een wijziging in een rij wordt eerst hier verwerkt en daarna door wijzig() bewaard.
// Alle eenmalige onttrekkingen staan onder elkaar in de kolom rechts (#eenmalige).
["eenmalige"].forEach(id => {
  element(id).onchange = gebeurtenis => {
    const { i, k } = gebeurtenis.target.dataset;
    if (i === undefined) return;
    eenmaligen[+i][k] = k === "jaar" ? +gebeurtenis.target.value : gebeurtenis.target.value;
  };

  element(id).onclick = gebeurtenis => {
    const weg = gebeurtenis.target.dataset.weg;
    if (weg === undefined) return;
    eenmaligen.splice(+weg, 1);
    tekenEenmalige();
    wijzig();
  };
});

element("inleggen").onchange = gebeurtenis => {
  const { i, k } = gebeurtenis.target.dataset;
  if (i === undefined) return;
  inleggen[+i][k] = k === "jaar" ? +gebeurtenis.target.value : gebeurtenis.target.value;
};

element("inleggen").onclick = gebeurtenis => {
  const weg = gebeurtenis.target.dataset.weg;
  if (weg === undefined) return;
  inleggen.splice(+weg, 1);
  tekenInleggen();
  wijzig();
};

element("inlegToevoegen").onclick = () => {
  inleggen.push({ jaar: STARTJAAR, bedrag: "" });
  tekenInleggen();
  wijzig();
};

element("exportpng").onclick = () => exporteerPng("grafiek", "waardeontwikkeling.png");

element("exportpng2").onclick = () => exporteerPng("grafiek2", "waardeontwikkeling-scenario.png");

element("exportvtgif").onclick = () => exporteerTabelGif(element("vt"), "vergelijking.gif");

document.addEventListener("click", gebeurtenis => {
  const knop = gebeurtenis.target.closest("[data-staafgroep]");
  if (knop) exporteerStaafGroep(element(knop.dataset.staafgroep), knop.dataset.bestand);
});

maakRedditKnoppen(["vt", "tot", "mcBelasting", "mcVermogen"]);

element("exportjarencompact").onclick = () => exporteerJarenCompact(element("jaren"), "resultaten-per-jaar-compact.png");

// PNG-knop bij de totalen, voor de Reddit-knop (die staat in dezelfde rij onder de tabel).
{
  const rij = element("tot").parentElement.nextElementSibling;
  const knop = document.createElement("button");
  knop.type = "button"; knop.id = "exporttotalen"; knop.textContent = "Exporteer als PNG";
  knop.onclick = () => exporteerTabelPng(element("tot"), "totalen-getoonde-reeks.png");
  if (rij && rij.classList.contains("exportrij")) rij.prepend(knop, " ");
}
element("exporttabel").onclick = () => exporteerTabelPng(element("jaren"), "resultaten-per-jaar.png");

element("eenmaligToevoegen").onclick = () => {
  eenmaligen.push({ jaar: STARTJAAR, bedrag: "", herbeleg: 0 });
  tekenEenmalige();
  wijzig();
};

try {
  const bewaard = JSON.parse(localStorage.getItem(REEKSOPSLAG));
  if (bewaard) { zaad = bewaard.zaad || 1; simulatieZaad = bewaard.simulatieZaad || 1; element("bron").value = bewaard.bron || (bewaard.vast ?? String(bewaard.reeks) === "0" ? "data-gemiddeld" : "historisch");
    if (bewaard.vastRend) element("vastRend").value = bewaard.vastRend;
    verdelingBewerkt = !!bewaard.verdelingBewerkt; bronHandmatig = !!bewaard.bronHandmatig;
    if (verdelingBewerkt) { element("mu").value = bewaard.mu; element("sigma").value = bewaard.sigma; element("nu").value = bewaard.nu; } if (bewaard.sims) element("sims").value = Math.min(4000, bewaard.sims); /* bij het openen nooit meer dan 4.000, zodat het laden snel blijft */ if (bewaard.blok) element("blok").value = bewaard.blok; }
} catch (e) { /* standaardwaarden houden */ }

// Knoppen in de kopjes trekken nieuwe rendementen of simulaties zonder het blok in of uit te klappen.
document.addEventListener("click", gebeurtenis => {
  const knop = gebeurtenis.target.closest("[data-trek]");
  if (!knop) return;
  gebeurtenis.preventDefault();
  element(knop.dataset.trek).onclick();
});

element("bron").onchange = () => { bronHandmatig = true; toonBronvelden(); bewaarReeks(); kies(actief); };

element("vastRend").onchange = () => { bewaarReeks(); toonVastRendement(); kies(actief); };

["mu", "sigma", "nu"].forEach(id => { element(id).onchange = () => { verdelingBewerkt = true; bewaarReeks(); kies(actief); }; });

element("schat").onclick = () => { verdelingBewerkt = false; vulVerdelingUitData(); toonVerdelingInfo(); bewaarReeks(); kies(actief); };

element("sims").onchange = element("blok").onchange = () => { bewaarReeks(); kies(actief); };

if (!verdelingBewerkt) vulVerdelingUitData();

toonBanner();

toonBronvelden();

bewaarReeks();

element("nieuw").onclick = () => {
  zaad++;
  if (["vast", "data-gemiddeld"].includes(element("bron").value)) element("bron").value = "historisch"; // een nieuwe reeks trekken toont meteen die reeks
  toonBronvelden();
  bewaarReeks();
  kies(actief);
};

element("nieuwesims").onclick = () => {
  simulatieZaad++;
  bewaarReeks();
  kies(actief);
};

element("kopieer").onclick = () => {
  const bron = Math.min(actief < tabbladen.length ? actief : laatsteTabblad, tabbladen.length - 1);
  const tab = kopie(tabbladen[bron]);
  const basis = tabbladen[bron].naam.replace(/ \(kopie( \d+)?\)$/, "");
  let nummer = 1;
  while (tabbladen.some(t => t.naam === `${basis} (kopie${nummer > 1 ? " " + nummer : ""})`)) nummer++;
  tab.naam = `${basis} (kopie${nummer > 1 ? " " + nummer : ""})`;
  tab.inVergelijking = true;
  tab.id = Math.max(-1, ...tabbladen.map(t => t.id ?? -1)) + 1;
  tabbladen.splice(bron + 1, 0, tab); // direct naast het gekopieerde tabblad
  bewaar();
  kies(bron + 1);
};

// Het plusje opent een nieuw tabblad met de standaardwaarden (alle velden vallen terug op hun standaard).
element("plus").onclick = () => {
  let nummer = tabbladen.length + 1;
  while (tabbladen.some(t => t.naam === `Werkblad ${nummer}`)) nummer++;
  tabbladen.push({ naam: `Werkblad ${nummer}`, waarden: {}, inVergelijking: true, id: Math.max(-1, ...tabbladen.map(t => t.id ?? -1)) + 1 });
  bewaar();
  kies(tabbladen.length - 1);
};

try { tabbladen = JSON.parse(localStorage.getItem(OPSLAG)); } catch (e) { tabbladen = null; }

if (!Array.isArray(tabbladen) || !tabbladen.length) {
  // Eerste opstart: drie voorbeeldtabbladen, de eerste twee met € 50.000 vermogen, € 10.000 spaargeld en € 100 inleg per maand.
  const voorbeeld = { ...leesVelden(), V0: 50000, S0: 10000, Km: 100 };
  const begin = +voorbeeld.startjaar || STARTJAAR;
  tabbladen = [
    { naam: "Voorbeeld", waarden: { ...voorbeeld }, inVergelijking: true },
    { naam: "Voorbeeld vast %", waarden: { ...voorbeeld, gemmu: 1 }, inVergelijking: true },
    // Derde voorbeeld: 20 jaar lang € 200 per maand inleggen, daarna € 500 per maand onttrekken.
    { naam: "Voorbeeld inleg en onttrekking", waarden: { ...voorbeeld, Km: 200, ks: begin, ke: begin + 19, Wm: 500, wms: begin + 20 }, inVergelijking: true },
  ];
}

// Elk tabblad krijgt een vast nummer; daar hangt zijn kleur in de grafiek aan.
let hoogsteId = Math.max(-1, ...tabbladen.map(t => t.id ?? -1));

tabbladen.forEach(t => { if (t.id == null) t.id = ++hoogsteId; });

// Uitleg bij een vraagtekenicoon: hover om te openen (of klik om vast te zetten), klik ergens anders of druk op Escape om te sluiten.
{
  const vak = document.createElement("div");
  vak.className = "tipvak";
  vak.setAttribute("role", "tooltip");
  vak.hidden = true;
  document.body.appendChild(vak);
  let open = null;
  let vast = false; // vastgezet door een klik: blijft open tot je ergens anders klikt
  const sluit = () => { vak.hidden = true; open = null; vast = false; };
  const toon = knop => {
    vak.textContent = knop.dataset.tip;
    vak.hidden = false;
    const r = knop.getBoundingClientRect();
    const breedte = Math.min(280, window.innerWidth - 16);
    vak.style.width = breedte + "px";
    vak.style.left = Math.max(8, Math.min(window.innerWidth - breedte - 8, r.left + r.width / 2 - breedte / 2)) + "px";
    vak.style.top = r.bottom + 8 + "px";
    open = knop;
  };
  // De uitleg verschijnt al als je met de muis boven het vraagteken staat en verdwijnt als je weggaat (tenzij vastgeklikt).
  document.addEventListener("mouseover", gebeurtenis => {
    const knop = gebeurtenis.target.closest?.("button.vraag");
    if (knop && !vast && open !== knop) toon(knop);
  });
  document.addEventListener("mouseout", gebeurtenis => {
    const knop = gebeurtenis.target.closest?.("button.vraag");
    if (knop && !vast && !knop.contains(gebeurtenis.relatedTarget)) sluit();
  });
  document.addEventListener("click", gebeurtenis => {
    const knop = gebeurtenis.target.closest?.("button.vraag");
    if (!knop) return sluit();
    gebeurtenis.preventDefault();
    if (vast && open === knop) return sluit();
    toon(knop);
    vast = true;
  });
  document.addEventListener("keydown", gebeurtenis => { if (gebeurtenis.key === "Escape") sluit(); });
  window.addEventListener("scroll", sluit, { passive: true });
}

document.querySelectorAll("details.vast > summary").forEach(x => x.addEventListener("click", e => e.preventDefault()));

element("naarData").onclick = () => kies(tabbladen.length + 2);

kies(0);

if (bron !== "upload") laadChartsCsv();

element("maxBereken").onclick = berekenMaxOnttrekking;
element("vMaxBereken").onclick = berekenMaxOnttrekkingVergelijking;

// Hoogte van de vaste paginakop, zodat tabelkoppen er net onder blijven plakken.
{
  const kop = document.querySelector(".vastekop");
  const zet = () => document.documentElement.style.setProperty("--kophoogte", kop.offsetHeight - 1 + "px");
  zet();
  if (window.ResizeObserver) new ResizeObserver(zet).observe(kop); else window.addEventListener("resize", zet);
}
