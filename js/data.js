// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Historische data laden (chart.csv, upload of plakken) en de bannermelding.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// Zoekt een maand in het datumveld: "12-1969", "1969-12", "1969-12-31" of "31-12-1969". Geeft jaar * 12 + maand terug.
function leesMaand(veld) {
  let m = veld.match(/(\d{4})[-\/.](\d{1,2})/);
  if (m) return +m[1] * 12 + +m[2];
  m = veld.match(/(\d{1,2})[-\/.](\d{4})/);
  return m ? +m[2] * 12 + +m[1] : null;
}

// Leest regels met een datum en/of getal en geeft maandrendementen als decimalen terug.
function leesMaandData(tekst) {
  let rijen = [];
  tekst.split(/\r?\n/).forEach(regel => {
    if (!regel.trim()) return;
    const scheiding = regel.includes(";") ? ";" : regel.includes("\t") ? "\t" : ",";
    const velden = regel.split(scheiding);
    for (let i = velden.length - 1; i >= 0; i--) {
      let veld = velden[i].trim().replace(/["%\s]/g, "");
      if (scheiding !== ",") veld = veld.replace(",", ".");
      const getal = Number(veld);
      if (veld !== "" && Number.isFinite(getal)) {
        const datum = i > 0 ? leesMaand(velden[0]) : null;
        rijen.push({ datum, getal });
        break;
      }
    }
  });
  if (rijen.length < MINIMUM_MAANDEN + 1) throw new Error(`Te weinig getallen gevonden (${rijen.length}); minimaal ${MINIMUM_MAANDEN + 1} nodig.`);

  // Staat de nieuwste maand bovenaan, draai de reeks dan om.
  const eerste = rijen[0].datum, laatste = rijen[rijen.length - 1].datum;
  let omgedraaid = false;
  if (eerste !== null && laatste !== null && eerste > laatste) { rijen = rijen.reverse(); omgedraaid = true; }
  // Controle op ontbrekende of dubbele maanden.
  const afwijkend = rijen.slice(1).filter((r, i) => r.datum !== null && rijen[i].datum !== null && r.datum - rijen[i].datum !== 1).length;
  const waarschuwing = [omgedraaid ? "Datums stonden aflopend; reeks is omgedraaid." : "",
    afwijkend ? `Let op: op ${afwijkend} plekken is de stap tussen twee regels niet precies één maand.` : ""].filter(Boolean).join(" ");

  // Lijkt het echt op maandkoersen? Elke regel een maand, en (bijna) altijd precies één maand verder. Nodig om bestanden ongevraagd te laden.
  const maandelijks = rijen.every(r => r.datum !== null) && afwijkend <= rijen.length * 0.05;
  const waarden = rijen.map(r => r.getal);
  if (waarden.some(w => w <= 0)) {
    // Maandrendementen: boven 1 in absolute waarde betekent procenten.
    const procenten = Math.max(...waarden.map(Math.abs)) > 1;
    return { waarschuwing, maandelijks, soort: procenten ? "maandrendementen in procenten" : "maandrendementen als decimalen", rendementen: waarden.map(w => (procenten ? w / 100 : w)) };
  }
  // Alleen positieve getallen: indexstanden, dus maand-op-maand verandering.
  return { waarschuwing, maandelijks, soort: "indexstanden", rendementen: waarden.slice(1).map((w, i) => w / waarden[i] - 1) };
}

// De melding is weg te klikken en blijft dan weg, ook na herladen. Is er data geladen, dan vervalt die keuze:
// verdwijnt de data later weer, dan verschijnt de melding opnieuw.
let bannerGesloten = false;
try { bannerGesloten = localStorage.getItem(BANNEROPSLAG) === "1"; } catch (e) { /* alleen in geheugen */ }

function zetBannerGesloten(gesloten) {
  bannerGesloten = gesloten;
  try { if (gesloten) localStorage.setItem(BANNEROPSLAG, "1"); else localStorage.removeItem(BANNEROPSLAG); } catch (e) { /* alleen in geheugen */ }
}

function toonBanner() {
  if (heeftData() && bannerGesloten) zetBannerGesloten(false);
  const b = element("databanner"); if (b) b.hidden = heeftData() || bannerGesloten;
  if (!bronHandmatig) {
    const gewenst = heeftData() ? "historisch" : "student";
    const sel = element("bron");
    if (sel.value !== gewenst && ["historisch", "student"].includes(sel.value)) { sel.value = gewenst; try { toonBronvelden(); } catch (e) {} }
  }
}

// Datasets: elk { naam, bron, koers, rendementen }. bron is "upload" (geüpload of geplakt) of "bestand" (uit een map);
// koers = de data zijn koersen na dividenduitkering. De gekozen dataset staat in maanden en koersData, waar de rest mee rekent.

// Leest wat er is bewaard, ook uit oudere versies met één dataset (een lijst getallen, of { bron, rendementen } met de koerskeuze apart).
function leesDatasets(bewaard, koersOud) {
  const lijst = Array.isArray(bewaard) ? [{ naam: "Eigen data", bron: "upload", koers: koersOud, rendementen: bewaard }]
    : Array.isArray(bewaard?.datasets) ? bewaard.datasets
    : bewaard?.rendementen ? [{ naam: bewaard.bron === "upload" ? "Eigen data" : bewaard.bron, bron: bewaard.bron === "upload" ? "upload" : "bestand", koers: koersOud, rendementen: bewaard.rendementen }] : [];
  const goed = lijst.filter(d => Array.isArray(d?.rendementen) && d.rendementen.length && d.rendementen.every(Number.isFinite))
    .map(d => ({ naam: String(d.naam || "Eigen data"), bron: d.bron === "bestand" ? "bestand" : "upload", koers: !!d.koers, rendementen: d.rendementen }));
  return { lijst: goed, keuze: goed[bewaard?.actief] ? bewaard.actief : 0 };
}

function bewaarDatasets() {
  try {
    if (datasets.length) localStorage.setItem(MAANDOPSLAG, JSON.stringify({ actief: datasetKeuze, datasets })); else localStorage.removeItem(MAANDOPSLAG);
    localStorage.removeItem(KOERSOPSLAG); // die keuze staat nu per dataset
  } catch (e) { /* alleen in geheugen */ }
}

// Zet de gekozen dataset klaar om mee te rekenen.
function neemDataset(keuze) {
  datasetKeuze = datasets[keuze] ? keuze : 0;
  maanden = datasets[datasetKeuze]?.rendementen || [];
  koersData = datasets[datasetKeuze]?.koers || false;
  koersCache = { sleutel: "", lijst: [] };
  element("koersdata").checked = koersData;
}

function kiesDataset(keuze) {
  neemDataset(keuze);
  if (!verdelingBewerkt) vulVerdelingUitData();
  toonVerdelingInfo();
  bewaarDatasets();
  toonDataStatus();
}

// Voegt een dataset toe of vervangt die met dezelfde naam en herkomst. Geeft de plaats in de lijst terug en of hij nieuw is.
function bewaarDataset(naam, bron, { rendementen }) {
  const plaats = datasets.findIndex(d => d.naam === naam && d.bron === bron);
  if (plaats >= 0) { datasets[plaats].rendementen = rendementen; return { plaats, nieuw: false }; }
  // Zonder datasets telt het vinkje dat er al staat; daarna begint elke nieuwe dataset zonder.
  datasets.push({ naam, bron, koers: !datasets.length && element("koersdata").checked, rendementen });
  return { plaats: datasets.length - 1, nieuw: true };
}

const herkomst = d => (d.bron === "bestand" ? "uit een map" : "zelf geüpload of geplakt");

function toonDatasets() {
  element("datasets").innerHTML = datasets.map((d, i) =>
    `<div class="dataset"><label class="vink"><input type="radio" name="dataset" value="${i}"${i === datasetKeuze ? " checked" : ""}> ` +
    `<span><b>${veilig(d.naam)}</b> <span class="zacht">${d.rendementen.length} maanden, ${herkomst(d)}</span></span></label>` +
    `<button type="button" class="wegkruis" data-wis="${i}" title="Dataset verwijderen" aria-label="${veilig(d.naam)} verwijderen">×</button></div>`).join("");
  element("datasets").querySelectorAll("input").forEach(knop => {
    knop.onchange = () => { kiesDataset(+knop.value); element("datasets").querySelector("input:checked").focus(); };
  });
  element("datasets").querySelectorAll("[data-wis]").forEach(knop => { knop.onclick = () => vraagWissen(datasets[+knop.dataset.wis]); });
  element("wisdata").disabled = !datasets.length;
  toonCsvLijst();
}

// Verwijderen vraagt altijd eerst om bevestiging. teWissen = een dataset, "alles" of null.
let teWissen = null;
function vraagWissen(wat) {
  teWissen = wat;
  element("wisvraag").hidden = !wat;
  if (!wat) return;
  const lijst = wat === "alles" ? datasets : [wat];
  const watWeg = wat === "alles" ? `alle koersdata wilt verwijderen (${datasets.length === 1 ? "1 dataset" : datasets.length + " datasets"})` : `"${wat.naam}" wilt verwijderen`;
  element("wistekst").textContent = `Weet je zeker dat je ${watWeg}?` +
    (lijst.some(d => d.bron === "bestand") ? " De bestanden in de map blijven gewoon staan." : "");
  element("wisJa").textContent = wat === "alles" ? "Ja, alles verwijderen" : "Ja, verwijderen";
  element("wisNee").focus();
}

function wisDatasets() {
  const weg = teWissen === "alles" ? [...datasets] : [teWissen];
  vraagWissen(null);
  verwijderDatasets(weg);
}

function verwijderDatasets(weg) {
  const gekozen = datasets[datasetKeuze];
  weg.filter(d => d.bron === "bestand").forEach(d => onthoudCsv(d.naam, false)); // anders zijn ze bij de volgende keer openen terug
  datasets = datasets.filter(d => !weg.includes(d));
  kiesDataset(Math.max(0, datasets.indexOf(gekozen)));
}

function toonDataStatus() {
  toonBanner();
  toonDatasets();
  if (teWissen) vraagWissen(null); // de lijst is veranderd: een openstaande vraag vervalt
  const status = element("datastatus");
  const melding = autoMelding && !heeftData() ? `<p>${veilig(autoMelding)}</p>` : "";
  if (!maanden.length) { status.innerHTML = `<p>Nog geen data geladen.</p>${melding}`; return; }
  const n = maanden.length;
  const gemiddelde = maanden.reduce((s, r) => s + r, 0) / n;
  const afwijking = Math.sqrt(maanden.reduce((s, r) => s + (r - gemiddelde) ** 2, 0) / (n - 1));
  const jaarlijks = maanden.reduce((v, r) => v * (1 + r), 1) ** (12 / n) - 1;
  const dividend = huidigDividend();
  const metDividend = koersData ? maandenVoor(dividend).reduce((v, r) => v * (1 + r), 1) ** (12 / n) - 1 : 0;
  const koersUitleg = koersData ? `<p><b>Koersen na dividenduitkering:</b> bij het rekenen wordt het dividend van het scenario erbij opgeteld (nu ${dividend}% per jaar), `
    + `zodat het totaalrendement ${procent(metDividend)} per jaar is (samengesteld).${dividend > 0 ? "" : " Het dividend staat op 0%: er wordt dus niets bij opgeteld."}</p>` : "";
  status.innerHTML = `<p>In gebruik: <b>${veilig(datasets[datasetKeuze].naam)}</b>, ${n} maanden (circa ${(n / 12).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} jaar).</p>
    <p>Gemiddeld rendement per jaar (samengesteld): ${procent(jaarlijks)}. Standaardafwijking per jaar: ${procent(afwijking * Math.sqrt(12))}.
    Beste maand: ${procent(Math.max(...maanden))}, slechtste maand: ${procent(Math.min(...maanden))}.</p>
    ${koersUitleg}<p>Controleer deze cijfers met de bron. Lijken ze niet te kloppen (bijvoorbeeld dagcijfers in plaats van maandcijfers), laad dan de juiste data.</p>${melding}`;
}

// De gekozen bestandsnamen uit de instellingen: een lijst, of null als er niets is gekozen en de standaardnamen gelden.
const splitsNamen = tekst => [...new Set(tekst.split(",").map(naam => naam.trim()).filter(Boolean))];
function eigenCsvNamen() {
  try { const namen = JSON.parse(localStorage.getItem(CSVNAAMOPSLAG)); return typeof namen === "string" && splitsNamen(namen).length ? splitsNamen(namen) : null; } catch (e) { return null; }
}

function zetCsvNamen(namen) {
  try { if (namen) localStorage.setItem(CSVNAAMOPSLAG, JSON.stringify(namen.join(", "))); else localStorage.removeItem(CSVNAAMOPSLAG); } catch (e) { return "De namen konden niet in de browser worden bewaard."; }
  toonCsvNaam();
  return "";
}

// De .csv-bestanden in de map van de tool: { naam, bestand }. bestand is er alleen als de gebruiker de map zelf heeft aangewezen;
// anders komt de lijst van de webserver en wordt het bestand daar opgehaald.
let gevondenCsv = [];

const uitMap = naam => datasets.find(d => d.bron === "bestand" && d.naam === naam);

function toonCsvNaam() {
  const eigen = eigenCsvNamen();
  element("csvnaam").value = (eigen || []).join(", ");
  document.querySelectorAll("code.csvnaam").forEach(c => { c.textContent = eigen?.join(", ") || CSV_NAMEN[0]; });
}

// Aangevinkt = geladen. Een klik laadt het bestand meteen, nog een klik haalt het weer weg.
function toonCsvLijst() {
  element("csvgevonden").innerHTML = gevondenCsv.map((c, i) =>
    `<label class="vink"><input type="checkbox" value="${i}"${uitMap(c.naam) ? " checked" : ""}> ${veilig(c.naam)}</label>`).join("");
  element("csvgevonden").querySelectorAll("input").forEach(vink => { vink.onchange = () => klikCsv(gevondenCsv[+vink.value], vink.checked); });
}

const TE_GROOT = `${MAX_CSV_GROOTTE / 1024} KiB of groter`;
async function haalCsvOp(naam, maximum = Infinity) {
  const antwoord = await fetch(encodeURIComponent(naam), { cache: "no-store" });
  if (!antwoord.ok) throw new Error(antwoord.status === 404 ? "niet gevonden" : "status " + antwoord.status);
  if (+antwoord.headers.get("content-length") >= maximum) { antwoord.body?.cancel(); throw new Error(TE_GROOT); }
  const inhoud = await antwoord.blob();
  if (inhoud.size >= maximum) throw new Error(TE_GROOT);
  return inhoud.text();
}

async function klikCsv(csv, aan) {
  const status = element("csvstatus"), { naam, bestand } = csv;
  if (aan) {
    status.textContent = "Bezig met laden…";
    try {
      const gelezen = leesMaandData(await (bestand ? bestand.text() : haalCsvOp(naam)));
      autoMelding = "";
      onthoudCsv(naam, true);
      kiesDataset(bewaarDataset(naam, "bestand", gelezen).plaats);
      status.textContent = `${naam} is geladen en in gebruik.`;
    } catch (fout) {
      toonCsvLijst();
      status.textContent = `${naam} is niet geladen: ${fout.message}`;
    }
  } else if (uitMap(naam)) {
    verwijderDatasets([uitMap(naam)]);
    status.textContent = `${naam} is weggehaald.`;
  }
  element("csvgevonden").querySelector(`input[value="${gevondenCsv.indexOf(csv)}"]`)?.focus();
}

// Bestanden die de gebruiker heeft weggehaald, laadt de tool bij het openen niet opnieuw.
function weggehaaldeCsv() {
  try { const namen = JSON.parse(localStorage.getItem(CSVWEGOPSLAG)); return Array.isArray(namen) ? namen : []; } catch (e) { return []; }
}

function onthoudCsv(naam, aan) {
  const weg = weggehaaldeCsv().filter(n => n !== naam);
  if (!aan) weg.push(naam);
  try { if (weg.length) localStorage.setItem(CSVWEGOPSLAG, JSON.stringify(weg)); else localStorage.removeItem(CSVWEGOPSLAG); } catch (e) { /* alleen in geheugen */ }
}

// Laadt alle gevonden bestanden zonder dat de gebruiker ze hoeft aan te klikken, als het er niet te veel zijn,
// ze niet te groot zijn en er maandkoersen in staan. Geeft terug of er data uit de map is.
async function laadGevondenCsv() {
  const status = element("csvstatus");
  if (!gevondenCsv.length) return false;
  if (gevondenCsv.length > MAX_CSV_AANTAL) {
    status.textContent = `Er staan ${gevondenCsv.length} CSV-bestanden in de map. Bij meer dan ${MAX_CSV_AANTAL} laadt de tool ze niet vanzelf; klik zelf aan welke je wilt gebruiken.`;
    return false;
  }
  const weg = gevondenCsv.some(c => c.bestand) ? [] : weggehaaldeCsv(); // wie zelf een map kiest, wil alles zien
  const uitkomsten = await Promise.all(gevondenCsv.filter(c => !weg.includes(c.naam)).map(async ({ naam, bestand }) => {
    try {
      if (bestand && bestand.size >= MAX_CSV_GROOTTE) throw new Error(TE_GROOT);
      const gelezen = leesMaandData(await (bestand ? bestand.text() : haalCsvOp(naam, MAX_CSV_GROOTTE)));
      return gelezen.maandelijks ? { naam, gelezen } : { naam, fout: "geen koersen per maand" };
    } catch (fout) { return { naam, fout: fout.message.startsWith("Te weinig") ? "geen koersdata" : fout.message }; }
  }));
  const goed = uitkomsten.filter(u => u.gelezen), mis = uitkomsten.filter(u => u.fout);
  status.textContent = (goed.length ? `Vanzelf geladen: ${goed.map(u => u.naam).join(", ")}.` : "") + (mis.length ? ` Overgeslagen: ${mis.map(u => `${u.naam} (${u.fout})`).join(", ")}.` : "");
  if (!goed.length) return false;
  const leeg = !datasets.length;
  goed.forEach(u => bewaarDataset(u.naam, "bestand", u.gelezen));
  autoMelding = "";
  // De gekozen dataset blijft in gebruik. Was er nog geen, dan chart.csv, of anders het eerste bestand.
  kiesDataset(leeg ? Math.max(0, datasets.findIndex(d => CSV_NAMEN.includes(d.naam))) : datasetKeuze);
  kies(actief);
  return true;
}

// Bij het openen: eerst alles uit de map; lukt dat niet, dan de ingevulde namen of chart.csv.
async function laadBijOpenen() {
  await zoekCsvBestanden();
  if (!await laadGevondenCsv() || eigenCsvNamen()) await laadCsvBestanden();
}

// De gebruiker wijst de map zelf aan. Dat werkt altijd, ook zonder webserver; er wordt niets verstuurd.
function leesCsvMap(bestanden) {
  gevondenCsv = [...bestanden].filter(f => /\.csv$/i.test(f.name) && f.webkitRelativePath.split("/").length <= 2) // niet uit submappen
    .map(f => ({ naam: f.name, bestand: f })).sort((a, b) => a.naam.localeCompare(b.naam, "nl"));
  element("csvzoekstatus").textContent = gevondenCsv.length ? "CSV-bestanden in de gekozen map. Klik op een bestand om het te laden of weg te halen:" : "Er staan geen CSV-bestanden in de gekozen map.";
  element("csvstatus").textContent = "";
  toonCsvLijst();
  return laadGevondenCsv();
}

// Bewaart de ingetypte namen; een leeg veld betekent: de standaard. Geeft een foutmelding terug, of "".
function bewaarCsvNaam(tekst) {
  if (/[\\/]/.test(tekst)) return "Vul alleen de namen van de bestanden in, zonder map. De bestanden moeten in dezelfde map staan als de tool.";
  const namen = splitsNamen(tekst);
  return zetCsvNamen(namen.length ? namen : null);
}

// Zoekt .csv-bestanden in de map van de tool. Een browser kan zelf geen map bekijken; dit werkt alleen
// als de webserver een lijst van de map geeft (zoals die van Python, zolang er geen index.html in de map staat).
async function zoekCsvBestanden() {
  const uitleg = element("csvzoekstatus"), zelf = "Kies een map om de CSV-bestanden daaruit te laden.";
  if (gevondenCsv.some(c => c.bestand)) return; // de gebruiker heeft al een map aangewezen
  gevondenCsv = [];
  if (location.protocol === "file:") {
    uitleg.textContent = zelf;
    return toonCsvLijst();
  }
  try {
    const map = new URL("./", location.href);
    const antwoord = await fetch(map, { cache: "no-store" });
    if (antwoord.ok) {
      const pagina = new DOMParser().parseFromString(await antwoord.text(), "text/html");
      const namen = [...pagina.querySelectorAll("a[href]")].map(link => {
        try {
          const adres = new URL(link.getAttribute("href"), map);
          return adres.origin === map.origin && adres.pathname.startsWith(map.pathname) ? decodeURIComponent(adres.pathname.slice(map.pathname.length)) : "";
        } catch (e) { return ""; }
      });
      gevondenCsv = [...new Set(namen.filter(naam => /^[^\\/]+\.csv$/i.test(naam)))].sort((a, b) => a.localeCompare(b, "nl")).map(naam => ({ naam }));
    }
  } catch (e) { /* geen lijst van de map: dan wijst de gebruiker de map zelf aan */ }
  uitleg.textContent = gevondenCsv.length ? "CSV-bestanden in de map van de tool. Klik op een bestand om het te laden of weg te halen:"
    : zelf;
  toonCsvLijst();
}

// Laadt de databestanden uit de map van de tool. Bij het openen blijft de gekozen dataset in gebruik;
// na een klik op de knop (gevraagd) wordt de eerste nieuwe dataset gekozen.
async function laadCsvBestanden(gevraagd = false) {
  const weg = gevraagd ? [] : weggehaaldeCsv();
  const eigen = eigenCsvNamen(), namen = (eigen || CSV_NAMEN).filter(naam => !weg.includes(naam));
  if (!namen.length) { toonDataStatus(); return { geladen: [], fouten: [] }; } // alles weggehaald
  const geladen = [], fouten = [];
  for (const naam of namen) {
    try {
      geladen.push({ naam, gelezen: leesMaandData(await haalCsvOp(naam)) });
      if (!eigen) break; // de standaardnamen zijn alternatieven: één is genoeg
    } catch (fout) { fouten.push(`${naam}: ${fout.message}`); }
  }
  if (geladen.length) {
    const leeg = !datasets.length;
    const plaatsen = geladen.map(g => bewaarDataset(g.naam, "bestand", g.gelezen));
    const nieuw = plaatsen.find(p => p.nieuw);
    autoMelding = "";
    if (gevraagd) geladen.forEach(g => onthoudCsv(g.naam, true));
    kiesDataset(nieuw && (leeg || gevraagd) ? nieuw.plaats : datasetKeuze);
    kies(actief);
  } else {
    autoMelding = location.protocol === "file:"
      ? `${namen[0]} is niet vanzelf geladen, omdat je de tool rechtstreeks vanaf je schijf hebt geopend. Kies een bestand of een map bij Eigen data.`
      : `Er is geen databestand geladen uit de map van de tool (${fouten.join("; ")}).`;
    if (!datasets.length) { toonDataStatus(); kies(actief); }
  }
  return { geladen: geladen.map(g => g.naam), fouten: eigen ? fouten : [] };
}

// Knop "Laad bestanden": bewaart eerst de namen en meldt daarna onder het veld wat er is geladen.
async function laadIngevuldeBestanden() {
  const status = element("naamstatus");
  const getypt = element("csvnaam").value;
  const fout = bewaarCsvNaam(getypt);
  if (fout) { status.textContent = fout; return; }
  status.textContent = "Bezig met laden…";
  await zoekCsvBestanden(); // er kan intussen een bestand bij zijn gekomen
  const { geladen, fouten } = await laadCsvBestanden(true);
  status.textContent = geladen.length ? `Geladen: ${geladen.join(", ")}.${fouten.length ? ` Niet gelukt: ${fouten.join("; ")}.` : ""}`
    : autoMelding + (heeftData() ? " De data die al geladen was, blijft in gebruik." : "");
}

// Voegt geüploade of geplakte teksten toe als datasets en kiest de eerste die is gelukt. teksten: [{ naam, tekst }]
function laadTeksten(teksten, naamveld, statusvak) {
  let eerste = null;
  const meldingen = teksten.map(({ naam, tekst }) => {
    try {
      const gelezen = leesMaandData(tekst), { soort, waarschuwing } = gelezen;
      const { plaats } = bewaarDataset(naam, "upload", gelezen);
      eerste = eerste ?? plaats;
      return `<p><b>${veilig(naam)}</b> is geladen, herkend als ${soort}. ${waarschuwing}</p>`;
    } catch (fout) { return `<p><b>${veilig(naam)}</b> is niet geladen: ${veilig(fout.message)}</p>`; }
  });
  if (eerste !== null) { kiesDataset(eerste); element(naamveld).value = ""; } // anders vervangt de volgende dataset ongemerkt deze
  element(statusvak).innerHTML = meldingen.join("");
}
