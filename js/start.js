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

// Dubbelklik op een naam in de invoertabel van Vergelijken om het scenario te hernoemen.
element("vi").ondblclick = gebeurtenis => {
  const naamCel = gebeurtenis.target.closest("th[data-naamtab]");
  if (naamCel) hernoemInVergelijking(naamCel);
};

// Klik op een waarde in de invoertabel van Vergelijken om de invoer van dat tabblad te wijzigen.
// Bij mousedown, want na het bewaren van een andere open cel is de tabel al opnieuw getekend voordat er een klik komt.
element("vi").onmousedown = gebeurtenis => {
  const knop = gebeurtenis.target.closest(".overnemen");
  if (knop) {
    if (gebeurtenis.button !== 0) return;
    gebeurtenis.preventDefault();
    if (sluitOpenCel) sluitOpenCel(true); // eerst bewaren wat je net hebt ingevuld
    return neemOver(+knop.dataset.van, knop.dataset.bron);
  }
  const cel = gebeurtenis.target.closest("td.wijzigbaar");
  if (gebeurtenis.button !== 0 || !cel || cel.querySelector("input")) return;
  gebeurtenis.preventDefault();
  const { tab, veld } = cel.dataset;
  if (sluitOpenCel) sluitOpenCel(true); // bewaart de cel die nog openstond
  else element("vi").querySelector("input")?.blur(); // of de naam die werd gewijzigd
  wijzigCel(tab, veld);
};

// Met het toetsenbord komt er alleen een klik (detail 0).
element("vi").onclick = gebeurtenis => {
  const knop = gebeurtenis.target.closest(".overnemen");
  if (knop && gebeurtenis.detail === 0) neemOver(+knop.dataset.van, knop.dataset.bron);
};

let sluitOpenCel = null; // sluit de cel die nu gewijzigd wordt (true = bewaren)
function wijzigCel(tabNummer, veldId) {
  const cel = element("vi").querySelector(`td[data-tab="${tabNummer}"][data-veld="${veldId}"]`);
  if (!cel) return;
  const tab = tabbladen[+cel.dataset.tab], id = cel.dataset.veld;
  const stappen = id in STAPTABELLEN; // een lijst met jaren en bedragen, hier te wijzigen als één tekst
  const [, , standaard, soort] = stappen ? [, , "", "tekst"] : SIMVELDEN.find(veld => veld[0] === id);
  const huidig = stappen ? stappenAlsTekst(stappenVanTab(tab, id)) : tab.waarden[id] ?? standaard;
  const opslaan = waarde => {
    if (soort === "tekst" ? typeof waarde !== "string" : !Number.isFinite(waarde)) return;
    tab.waarden[id] = stappen ? leesStappenTekst(waarde) : waarde;
    bewaar();
    toonVergelijking(); // de andere tabbladen komen uit de cache; alleen dit tabblad wordt opnieuw berekend
  };
  if (soort === "checkbox") return opslaan(+huidig >= 1 ? 0 : 1); // ja/nee wisselt direct
  const veld = document.createElement("input");
  veld.type = soort === "tekst" ? "text" : "number";
  veld.step = "any";
  veld.value = soort === "jaar" && !+huidig ? "" : huidig;
  if (soort === "jaar") veld.placeholder = "geen";
  if (stappen) veld.placeholder = "2050: 0";
  veld.setAttribute("aria-label", "Nieuwe waarde");
  cel.textContent = "";
  cel.appendChild(veld);
  if (tabbladen.filter(t => t.inVergelijking !== false).length > 1) cel.insertAdjacentHTML("beforeend", overnemenKnop(+tabNummer, id));
  let klaar = false;
  const stop = bewaren => {
    if (klaar) return;
    klaar = true;
    sluitOpenCel = null;
    if (bewaren && soort === "jaar" && veld.value === "") opslaan(0);
    else if (bewaren && (stappen || veld.value !== "")) opslaan(soort === "tekst" ? veld.value : +veld.value);
    else toonVergelijking();
  };
  sluitOpenCel = stop;
  veld.onkeydown = e => {
    if (e.key === "Enter") stop(true);
    if (e.key === "Escape") stop(false);
    if (e.key === "Tab") { // naar de volgende (of met Shift de vorige) waarde; ja/nee wordt overgeslagen
      const cellen = [...element("vi").querySelectorAll("td.wijzigbaar")].filter(td => SIMVELDEN.find(v => v[0] === td.dataset.veld)?.[3] !== "checkbox");
      const volgende = cellen[cellen.indexOf(cel) + (e.shiftKey ? -1 : 1)];
      if (!volgende) return;
      e.preventDefault();
      stop(true);
      wijzigCel(volgende.dataset.tab, volgende.dataset.veld);
    }
  };
  veld.onblur = () => stop(true);
  veld.focus();
  veld.select();
}

const LIJSTEN = { "@eenmalig": EENMALIG_UITLEG, "@inleg": INLEG_UITLEG, "@aflossing": AFLOSSING_UITLEG }; // lijsten met een knop Toevoegen

// Elke groep bestaat uit subgroepen (kopjes beginnen met #); die staan naast elkaar als er ruimte is, de velden onder elkaar.
element("in").innerHTML = GROEPEN.map(([titel, ids]) => {
  const subs = [];
  ids.forEach(id => {
    if (id.startsWith("#")) subs.push({ titel: id.slice(1), ids: [] });
    else (subs.length ? subs : subs.push({ titel: "", ids: [] }) && subs)[subs.length - 1].ids.push(id);
  });
  const inTabel = id => Object.values(STAPTABELLEN).some(({ jaar, bedrag }) => id === jaar || id === bedrag);
  const stapTabel = naam => {
    const { jaar, bedrag, naam: tekst, plek } = STAPTABELLEN[naam], veld = id => SIMVELDEN.find(v => v[0] === id);
    return `<div class="stapvak"><table class="staptabel" id="${naam}"><tbody>
<tr><th scope="row">Startjaar</th><td><label><input id="${jaar}" type="number" step="1" value="${veld(jaar)[2]}" aria-label="Startjaar"></label></td></tr>
<tr><th scope="row"><span class="lt">${tekst}<button type="button" class="vraag" data-tipvan="${bedrag}" data-tip="${veilig(VELDUITLEG[bedrag].tip + STAPTIP)}" aria-label="Uitleg bij ${tekst}">?</button></span></th>
<td><label><input id="${bedrag}" type="${veld(bedrag)[3] === "tekst" ? "text" : "number"}" step="any" inputmode="decimal" placeholder="${plek}" value="${veld(bedrag)[2]}" aria-label="${tekst}"></label></td></tr>
</tbody></table></div><p class="uitleg stapuitleg">${STAPUITLEG}</p>`;
  };
  const subgroep = sub => `<div class="sub" data-sub="${sub.titel}">${sub.titel ? `<h4>${sub.titel}</h4>` : ""}
${sub.ids.filter(id => STAPTABELLEN[id.slice(1)]).map(id => stapTabel(id.slice(1))).join("")}<div class="velden stapel">${maakVelden(sub.ids.filter(id => !id.startsWith("@") && !inTabel(id)).map(id => SIMVELDEN.find(veld => veld[0] === id)))}</div>${sub.ids.map(id => LIJSTEN[id] || "").join("")}</div>`;
  const kolommen = KOLOMBREEDTES[titel] ? ` style="--kolommen:${KOLOMBREEDTES[titel]}"` : "";
  return `<fieldset class="groep naast"><legend>${titel}</legend><div class="subgroepen"${kolommen}>${subs.map(subgroep).join("")}</div></fieldset>`;
}).join("");

// Uitgebreide weergave: de groepen staan als tabbladen in één blok. De titels in de rand zijn de knoppen; de gekozen groep wordt bewaard.
{
  const panelen = [...document.querySelectorAll("#in > fieldset.groep")];
  const namen = panelen.map(paneel => paneel.querySelector("legend").textContent);
  element("in").append(maakTabblok("uitgebreideinvoer", "Invoer", panelen, namen, INVOERTABOPSLAG));
}

// Aannames: de onderwerpen staan als tabbladen in één blok; de disclaimer blijft daar altijd onder staan.
{
  const panelen = [...document.querySelectorAll("#aannames > details:not(.disclaimerblok)")];
  const namen = panelen.map(paneel => paneel.querySelector("summary").textContent.trim());
  element("aannames").prepend(maakTabblok("aannamesblok", "Aannames", panelen, namen, AANNAMESTABOPSLAG));
}

// Eenvoudige weergave: de gekozen subblokken verhuizen naar één blok; bij de uitgebreide weergave gaan ze terug op hun plek.
element("in").insertAdjacentHTML("afterbegin", `<fieldset class="groep naast" id="eenvoudig" hidden><legend>Invoer</legend><div class="subgroepen" style="--kolommen:1fr 1fr 1fr"></div></fieldset>`);
const subPlaatsen = new Map();
// Deze invoervelden verschijnen niet in de simpele weergave.
["harvest", "eigen2029", "e1", "e2", "evrij", "I0", "is", "W0", "ws", "ie", "Km", "ks", "ke", "Wm", "wms", "wbegin", "iinf"].forEach(id => { element(id).closest("label").dataset.uitgebreid = ""; });
// In de simpele weergave staat de keuze voor het (gemiddelde) rendement onder "Belasting en rendement".
let inlegTabel = null;
const SIMPELE_TIPS = {
  Km: "Een vast bedrag dat je elke maand inlegt, in prijzen van het startjaar. Het is onbelast, bijvoorbeeld een maandelijkse storting. Het begint in het startjaar dat je rechts invult en stopt vanaf het jaar waarin de onttrekking begint. Elk maandbedrag telt vanaf het einde van de maand mee in het rendement.",
  Wm: "Een vast bedrag dat je elke maand opneemt, in prijzen van het startjaar. Het telt als uitgaven. Het begint in het startjaar dat je rechts invult. Elk maandbedrag gaat aan het einde van de maand uit je vermogen.\n\nHet nettopensioen vanaf de AOW-leeftijd (na box 1 belasting en heffingskortingen) telt mee voor dit gewenste bedrag: de beleggingen leveren alleen het verschil. Ander box 1 inkomen telt niet mee.",
  iinf: "De inleg per maand stijgt elk jaar mee met de inflatie. De onttrekking per maand stijgt altijd mee met de inflatie."
};
// In de simpele weergave staan inleg en onttrekking per maand in één kleine tabel: de invoervakken zelf verhuizen naar de tabel.
function voegInlegEnOnttrekkingSamen(eenvoudig) {
  const inleg = document.querySelector('.sub[data-sub="Inleg per maand (onbelast)"]');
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
      const tip = document.querySelector(`button.vraag[data-tipvan="${bedrag}"]`) || element(bedrag).closest("label").querySelector("button.vraag");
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
            if (isJaar) {
              td.className = "jaarcel";
              veld.title = `Startjaar: de ${bedrag === "Km" ? "inleg" : "onttrekking"} per maand begint in dit jaar`; // alleen in de simpele weergave
            }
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
        if (v.veld.type === "checkbox") v.label.prepend(v.veld);
        else { v.veld.placeholder = v.placeholder; v.veld.title = v.titel || ""; v.label.appendChild(v.veld); }
      }
      else { v.ouder.appendChild(v.knop); if (v.tekst !== undefined) v.knop.dataset.tip = v.tekst; }
    });
    inlegTabel.tabel.remove();
    inlegTabel = null;
    if (kop) kop.textContent = "Inleg per maand (onbelast)";
  }
}
let vastRendementPlek = null;
function verplaatsVastRendement(eenvoudig) {
  toonVastRendement(); // zorgt dat de tekst bestaat
  const labels = [element("vastrendtekst"), element("gemmu").closest("label")];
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
      const blok = element("in").querySelector(`.sub[data-sub="${titel}"]`);
      if (!blok || subPlaatsen.has(titel)) return;
      const plek = document.createComment(titel);
      blok.replaceWith(plek);
      subPlaatsen.set(titel, plek);
      houder.appendChild(blok);
    });
  } else {
    subPlaatsen.forEach((plek, titel) => {
      const blok = houder.querySelector(`.sub[data-sub="${titel}"]`);
      if (blok) plek.replaceWith(blok);
    });
    subPlaatsen.clear();
  }
  verplaatsVastRendement(eenvoudig);
  voegInlegEnOnttrekkingSamen(eenvoudig);
  element("eenvoudig").hidden = !eenvoudig;
  document.body.classList.toggle("eenvoudig", eenvoudig);
  if (typeof zetSpreidingKop === "function") zetSpreidingKop();
  if (!element("verg").hidden && typeof toonVergelijking === "function") toonVergelijking(); // de invoertabel bij Vergelijken volgt de weergave
  else if (typeof uitkomst !== "undefined" && uitkomst && typeof herbereken === "function") herbereken(); // grafieken opnieuw tekenen op de juiste breedte
  document.querySelectorAll("#weergaverij button").forEach(knop => knop.classList.toggle("aan", knop.dataset.weergave === weergave));
  if (bewaren) { try { localStorage.setItem(WEERGAVEOPSLAG, weergave); } catch (e) { /* alleen in geheugen */ } }
}
let hertekenen = 0;
window.addEventListener("resize", () => {
  clearTimeout(hertekenen);
  hertekenen = setTimeout(() => {
    hertekenScenario();
    if (!element("verg").hidden && element("grafiek").querySelector("svg")) tekenGrafiek();
  }, 200);
});
document.querySelectorAll("#weergaverij button").forEach(knop => { knop.onclick = () => zetWeergave(knop.dataset.weergave); });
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

element("laad").onclick = () => laadTeksten([{ naam: element("plaknaam").value.trim() || "Geplakte data", tekst: element("plak").value }], "plaknaam", "plakstatus");

element("wisdata").onclick = () => vraagWissen("alles");
element("wisJa").onclick = wisDatasets;
element("wisNee").onclick = () => vraagWissen(null);

element("herlaad").onclick = laadIngevuldeBestanden;
element("csvnaam").onchange = () => { element("naamstatus").textContent = bewaarCsvNaam(element("csvnaam").value); }; // de namen gelden ook bij de volgende keer openen
element("csvnaam").onkeydown = e => { if (e.key === "Enter") laadIngevuldeBestanden(); };
element("csvmapknop").onclick = () => element("csvmap").click();
element("csvmap").onchange = () => { if (element("csvmap").files.length) leesCsvMap(element("csvmap").files); element("csvmap").value = ""; };
toonCsvNaam();

element("bestand").onchange = async () => {
  const bestanden = [...element("bestand").files];
  if (!bestanden.length) return;
  const eigenNaam = bestanden.length === 1 ? element("datanaam").value.trim() : ""; // bij meer bestanden: elk zijn bestandsnaam
  laadTeksten(await Promise.all(bestanden.map(async b => ({ naam: eigenNaam || b.name, tekst: await b.text() }))), "datanaam", "laadstatus");
  element("bestand").value = ""; // hetzelfde bestand kan daarna opnieuw worden gekozen
};

try {
  const { lijst, keuze } = leesDatasets(JSON.parse(localStorage.getItem(MAANDOPSLAG)), localStorage.getItem(KOERSOPSLAG) === "1");
  datasets = lijst;
  neemDataset(keuze);
} catch (e) { datasets = []; neemDataset(0); }

element("koersdata").onchange = () => {
  koersData = element("koersdata").checked;
  if (datasets.length) { datasets[datasetKeuze].koers = koersData; bewaarDatasets(); }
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

// Een kolom in de tabel met onttrekkingen: al tijdens het typen verwerken, zodat er meteen een kolom bij komt.
element("in").addEventListener("input", gebeurtenis => {
  const { stappen, i, k } = gebeurtenis.target.dataset;
  if (!stappen) return;
  const lijst = onttrekStappen[stappen];
  lijst[+i][k] = k === "jaar" ? +gebeurtenis.target.value || "" : gebeurtenis.target.value;
  if (+i === lijst.length - 1) vulStappenAan(lijst); // weghalen gebeurt pas als je het veld verlaat (zie wijzig)
  werkStappenBij(stappen);
});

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

element("aflossingen").onchange = gebeurtenis => {
  const { i, k } = gebeurtenis.target.dataset;
  if (i === undefined) return;
  aflossingen[+i][k] = k === "jaar" ? +gebeurtenis.target.value : gebeurtenis.target.value;
};

element("aflossingen").onclick = gebeurtenis => {
  const weg = gebeurtenis.target.dataset.weg;
  if (weg === undefined) return;
  aflossingen.splice(+weg, 1);
  tekenAflossingen();
  wijzig();
};

element("aflossingToevoegen").onclick = () => {
  aflossingen.push({ jaar: STARTJAAR, bedrag: "", uit: "" });
  tekenAflossingen();
  wijzig();
};

element("exportpng").onclick = () => exporteerPng("grafiek", "waardeontwikkeling.png");

element("exportpng2").onclick = () => exporteerPng("grafiek2", "waardeontwikkeling-scenario.png");

element("exportvt").onclick = () => exporteerTabelPng(element("vt"), "vergelijking.png");
element("exportvm").onclick = () => exporteerTabelPng(element("vm"), "vergelijking-mediane-simulatie.png");

document.addEventListener("click", gebeurtenis => {
  const knop = gebeurtenis.target.closest("[data-staafgroep]");
  if (knop) exporteerStaafGroep(element(knop.dataset.staafgroep), knop.dataset.bestand);
});

maakRedditKnoppen(["vt", "vm", "tot", "mcBelasting", "mcVermogen", "mcTotalen"]);

element("exportjarencompact").onclick = () => exporteerJarenCompact(element("jaren"), "resultaten-per-jaar-compact.png");

// Sommige browsers leggen de schuifbalk over de inhoud heen, dus over de onderste regel van een brede tabel. Zo'n tabel krijgt er een strook onder.
// Neemt de schuifbalk zelf al ruimte in (het vak is dan hoger dan de inhoud plus de randen), dan is dat niet nodig.
{
  const kijker = new ResizeObserver(maten => new Set(maten.map(({ target }) => target.closest(".w"))).forEach(vak => {
    vak.classList.toggle("schuifstrook", vak.scrollWidth > vak.clientWidth + 1 && vak.offsetHeight - vak.clientHeight < 5);
  }));
  document.querySelectorAll(".w > table").forEach(tabel => { kijker.observe(tabel); kijker.observe(tabel.parentElement); });
}

// Verandert de ruimte bij Vergelijken (ander venster, of een blok gaat open), dan worden de kolommen opnieuw verdeeld.
// Schuif je een van de tabellen opzij, dan schuiven de andere mee, zodat de kolommen onder elkaar blijven.
{
  let vorige = "";
  const tabellen = ["vi", "vt", "vm"].map(element), blokken = tabellen.map(tabel => tabel.closest("details, fieldset"));
  const kijker = new ResizeObserver(() => {
    const maat = [...blokken.map(blok => blok.offsetWidth), ...tabellen.map(tabel => tabel.offsetWidth > 0)].join(" ");
    if (maat !== vorige) { vorige = maat; lijnTabellenUit(); }
  });
  blokken.forEach(blok => kijker.observe(blok));
  const vakken = tabellen.map(tabel => tabel.parentElement);
  vakken.forEach(vak => vak.addEventListener("scroll", () => vakken.forEach(ander => { if (ander !== vak) ander.scrollLeft = vak.scrollLeft; })));
}

// De tabel met totalen is alleen in te klappen als hij niet samen met de invoer op het scherm past.
window.addEventListener("resize", controleerTotalen);
{
  const kijker = new ResizeObserver(() => requestAnimationFrame(controleerTotalen));
  ["uitgebreideinvoer", "totalenvak"].forEach(id => { if (element(id)) kijker.observe(element(id)); });
  // Verandert de tabel van hoogte of breedte, dan vullen de grafiek en de boxplot hun blok opnieuw.
  let vorige = "";
  new ResizeObserver(() => {
    const maat = `${element("grafiek2").clientWidth}x${vulHoogte("grafiek2")}`;
    if (maat === vorige) return;
    vorige = maat;
    if (vulHoogte("grafiek2")) hertekenScenario();
  }).observe(element("waardevak"));
}

// PNG-knop bij de totalen, voor de Reddit-knop (die staat in dezelfde rij onder de tabel).
{
  const rij = element("tot").parentElement.nextElementSibling;
  const knop = document.createElement("button");
  knop.type = "button"; knop.id = "exporttotalen"; knop.textContent = "Exporteer als PNG";
  knop.onclick = () => exporteerTabelPng(element("tot"), "totalen-getoonde-reeks.png");
  if (rij && rij.classList.contains("exportrij")) rij.prepend(knop, " ");
}
element("exporttabel").onclick = () => metAlleJaren(element("jaren"), () => exporteerTabelPng(element("jaren"), "resultaten-per-jaar.png"));

element("eenmaligToevoegen").onclick = () => {
  eenmaligen.push({ jaar: STARTJAAR, bedrag: "", herbeleg: 0 });
  tekenEenmalige();
  wijzig();
};

try {
  const bewaard = JSON.parse(localStorage.getItem(REEKSOPSLAG));
  if (bewaard) {
    zaad = bewaard.zaad || 1;
    simulatieZaad = bewaard.simulatieZaad || 1;
    element("bron").value = bewaard.bron || (bewaard.vast ?? String(bewaard.reeks) === "0" ? "data-gemiddeld" : "historisch");
    if (bewaard.vastRend) element("vastRend").value = bewaard.vastRend;
    bronHandmatig = !!bewaard.bronHandmatig;
    verdelingBewerkt = !!bewaard.verdelingBewerkt;
    if (verdelingBewerkt) ["mu", "sigma", "nu"].forEach(id => { element(id).value = bewaard[id]; });
    if (bewaard.sims) element("sims").value = Math.min(4000, bewaard.sims); // bij het openen nooit meer dan 4.000, zodat het laden snel blijft
    if (bewaard.blok) element("blok").value = bewaard.blok;
  }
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
  while (tabbladen.some(t => t.naam === `Scenario ${nummer}`)) nummer++;
  tabbladen.push({ naam: `Scenario ${nummer}`, waarden: {}, inVergelijking: true, id: Math.max(-1, ...tabbladen.map(t => t.id ?? -1)) + 1 });
  bewaar();
  kies(tabbladen.length - 1);
};

try { tabbladen = JSON.parse(localStorage.getItem(OPSLAG)); } catch (e) { tabbladen = null; }

if (!Array.isArray(tabbladen) || !tabbladen.length) {
  // Eerste opstart: drie voorbeeldtabbladen met € 50.000 vermogen, € 10.000 spaargeld en € 100 inleg per maand.
  const voorbeeld = { ...leesVelden(), V0: 50000, S0: 10000, Km: 100 };
  const begin = +voorbeeld.startjaar || STARTJAAR;
  tabbladen = [
    { naam: "50k 100pm", waarden: { ...voorbeeld }, inVergelijking: true },
    { naam: "50k 100pm vast %", waarden: { ...voorbeeld, gemmu: 1 }, inVergelijking: true },
    // Derde voorbeeld: 20 jaar lang € 100 per maand inleggen, daarna € 500 per maand onttrekken.
    { naam: "50k 100pm onttrekking", waarden: { ...voorbeeld, ks: begin, ke: begin + 19, Wm: 500, wms: begin + 20 }, inVergelijking: true },
  ];
  zetWeergave("eenvoudig"); // de voorbeelden beginnen in Simpel, ook als er nog een oude keuze voor Uitgebreid is bewaard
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

element("naarData").onclick = () => kies(tabbladen.length + 3);
element("bannerSluiten").onclick = () => { zetBannerGesloten(true); toonBanner(); controleerTotalen(); }; // er is meer ruimte: misschien passen alle totalen nu

kies(0);

laadBijOpenen();

element("maxBereken").onclick = berekenMaxOnttrekking;
element("vMaxBereken").onclick = berekenMaxOnttrekkingVergelijking;

// Hoogte van de vaste paginakop, zodat tabelkoppen er net onder blijven plakken.
{
  const kop = document.querySelector(".vastekop");
  const zet = () => document.documentElement.style.setProperty("--kophoogte", kop.offsetHeight - 1 + "px");
  zet();
  if (window.ResizeObserver) new ResizeObserver(zet).observe(kop); else window.addEventListener("resize", zet);
}
