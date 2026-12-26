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

  const waarden = rijen.map(r => r.getal);
  if (waarden.some(w => w <= 0)) {
    // Maandrendementen: boven 1 in absolute waarde betekent procenten.
    const procenten = Math.max(...waarden.map(Math.abs)) > 1;
    return { waarschuwing, soort: procenten ? "maandrendementen in procenten" : "maandrendementen als decimalen", rendementen: waarden.map(w => (procenten ? w / 100 : w)) };
  }
  // Alleen positieve getallen: indexstanden, dus maand-op-maand verandering.
  return { waarschuwing, soort: "indexstanden", rendementen: waarden.slice(1).map((w, i) => w / waarden[i] - 1) };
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

function toonDataStatus(fout) {
  toonBanner();
  const status = element("datastatus");
  const melding = autoMelding && !heeftData() ? `<p>${veilig(autoMelding)}</p>` : "";
  if (fout) { status.innerHTML = `<p>Fout: ${fout}</p>${melding}`; return; }
  if (!maanden.length) { status.innerHTML = `<p>Nog geen data geladen.</p>${melding}`; return; }
  const n = maanden.length;
  const gemiddelde = maanden.reduce((s, r) => s + r, 0) / n;
  const afwijking = Math.sqrt(maanden.reduce((s, r) => s + (r - gemiddelde) ** 2, 0) / (n - 1));
  const jaarlijks = maanden.reduce((v, r) => v * (1 + r), 1) ** (12 / n) - 1;
  status.innerHTML = `<p><b>${n} maanden</b> (circa ${(n / 12).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} jaar) geladen. Bron: ${bron === "upload" ? "zelf geüpload of geplakt" : veilig(bron)}.</p>
    <p>Gemiddeld rendement per jaar (samengesteld): ${procent(jaarlijks)}. Standaardafwijking per jaar: ${procent(afwijking * Math.sqrt(12))}.
    Beste maand: ${procent(Math.max(...maanden))}, slechtste maand: ${procent(Math.min(...maanden))}.</p>
    ${koersData ? `<p><b>Koersen na dividenduitkering:</b> bij het rekenen wordt het dividend van het scenario erbij opgeteld (nu ${huidigDividend()}% per jaar), zodat het totaalrendement ${procent((maandenVoor(huidigDividend()).reduce((v, r) => v * (1 + r), 1)) ** (12 / n) - 1)} per jaar is (samengesteld).${huidigDividend() > 0 ? "" : " Het dividend staat op 0%: er wordt dus niets bij opgeteld."}</p>` : ""}<p>Controleer deze cijfers met de bron. Lijken ze niet te kloppen (bijvoorbeeld dagcijfers in plaats van maandcijfers), laad dan de juiste data.</p>${melding}`;
}

function zetMaanden(lijst, nieuweBron) {
  maanden = lijst;
  if (!verdelingBewerkt) vulVerdelingUitData();
  toonVerdelingInfo();
  bron = lijst.length ? nieuweBron : "";
  try { localStorage.setItem(MAANDOPSLAG, JSON.stringify({ bron, rendementen: lijst })); } catch (e) { /* alleen in geheugen */ }
  toonDataStatus();
}

// De eigen bestandsnaam uit de instellingen, of "" als die er niet is.
function eigenCsvNaam() {
  try { const naam = JSON.parse(localStorage.getItem(CSVNAAMOPSLAG)); return typeof naam === "string" ? naam : ""; } catch (e) { return ""; }
}

function toonCsvNaam() {
  element("csvnaam").value = eigenCsvNaam();
  document.querySelectorAll("code.csvnaam").forEach(c => { c.textContent = eigenCsvNaam() || CSV_NAMEN[0]; });
}

// Bewaart de ingevulde naam; leeg of de standaardnaam betekent: de standaard. Geeft een foutmelding terug, of "".
function bewaarCsvNaam(tekst) {
  const naam = tekst.trim();
  if (/[\\/]/.test(naam)) return "Vul alleen de naam van het bestand in, zonder map. Het bestand moet in dezelfde map staan als de tool.";
  try { if (naam && naam !== CSV_NAMEN[0]) localStorage.setItem(CSVNAAMOPSLAG, JSON.stringify(naam)); else localStorage.removeItem(CSVNAAMOPSLAG); } catch (e) { return "De naam kon niet in de browser worden bewaard."; }
  toonCsvNaam();
  return "";
}

// Laadt het databestand uit de map van de tool. Geeft terug of dat is gelukt.
async function laadCsvBestand() {
  const namen = eigenCsvNaam() ? [eigenCsvNaam()] : CSV_NAMEN;
  const fouten = [];
  for (const naam of namen) {
    try {
      const antwoord = await fetch(encodeURIComponent(naam), { cache: "no-store" });
      if (!antwoord.ok) throw new Error(antwoord.status === 404 ? "niet gevonden" : "status " + antwoord.status);
      const { rendementen } = leesMaandData(await antwoord.text());
      autoMelding = "";
      zetMaanden(rendementen, naam);
      kies(actief);
      return true;
    } catch (fout) { fouten.push(`${naam}: ${fout.message}`); }
  }
  autoMelding = location.protocol === "file:"
    ? `${namen[0]} is niet vanzelf geladen, omdat je de tool rechtstreeks vanaf je schijf hebt geopend. Upload het bestand, of draai de tool lokaal zoals hieronder staat.`
    : `Er is geen databestand geladen uit de map van de tool (${fouten.join("; ")}).`;
  toonDataStatus();
  kies(actief);
  return false;
}

// Knop "Laad bestand": bewaart eerst de naam en meldt daarna onder het veld of het laden is gelukt.
async function laadIngevuldBestand() {
  const status = element("csvstatus");
  const fout = bewaarCsvNaam(element("csvnaam").value);
  if (fout) { status.textContent = fout; return; }
  status.textContent = "Bezig met laden…";
  const gelukt = await laadCsvBestand();
  status.textContent = gelukt ? `${bron} is geladen.` : autoMelding + (heeftData() ? " De data die al geladen was, blijft in gebruik." : "");
}

function laadTekst(tekst, nieuweBron = "upload") {
  try {
    const { soort, rendementen, waarschuwing } = leesMaandData(tekst);
    zetMaanden(rendementen, nieuweBron);
    element("datastatus").insertAdjacentHTML?.("afterbegin", `<p>Herkend als ${soort}. ${waarschuwing}</p>`);
  } catch (fout) { toonDataStatus(fout.message); }
}
