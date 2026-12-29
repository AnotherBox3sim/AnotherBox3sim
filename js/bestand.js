// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Gegevens van de tool opslaan in een bestand en weer laden: tabbladen, tarieven, rendementen, historische data en weergave-keuzes.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

const STAAT_SLEUTELS = [OPSLAG, TARIEFOPSLAG, REEKSOPSLAG, MAANDOPSLAG, KOERSOPSLAG, KOLOMOPSLAG, STELSELOPSLAG, CSVNAAMOPSLAG, DOELOPSLAG];
const STAAT_NAMEN = {
  [OPSLAG]: "scenario's", [TARIEFOPSLAG]: "belastingtarieven", [REEKSOPSLAG]: "rendementen en simulaties",
  [MAANDOPSLAG]: "historische data", [KOERSOPSLAG]: "koersen na dividenduitkering", [KOLOMOPSLAG]: "kolomkeuze", [STELSELOPSLAG]: "stelselkeuze",
  [CSVNAAMOPSLAG]: "namen van de databestanden", [DOELOPSLAG]: "doelbedrag",
};
const HISTORIE_SLEUTELS = [MAANDOPSLAG, KOERSOPSLAG]; // de historische data en de keuze die daarbij hoort
let ingelezenStaat = null;

function huidigeStaat(metHistorie = true) {
  const gegevens = {};
  STAAT_SLEUTELS.filter(sleutel => metHistorie || !HISTORIE_SLEUTELS.includes(sleutel)).forEach(sleutel => {
    try {
      const tekst = localStorage.getItem(sleutel);
      if (tekst !== null) gegevens[sleutel] = JSON.parse(tekst);
    } catch (e) { /* onleesbare waarde overslaan */ }
  });
  return { programma: "box3-rekentool", versie: 1, opgeslagen: new Date().toISOString(), gegevens };
}

function downloadStaat(metHistorie) {
  bewaar(); // de laatste wijzigingen van het open tabblad zitten dan zeker in het bestand
  const datum = new Date().toISOString().slice(0, 10);
  downloadBlob(new Blob([JSON.stringify(huidigeStaat(metHistorie), null, 1)], { type: "application/json" }), `box3-gegevens-${metHistorie ? "" : "zonder-historische-data-"}${datum}.json`);
  element("staatStatus").textContent = metHistorie ? "Alle gegevens gedownload." : "Gegevens gedownload, zonder historische data.";
}

// Leest het bestand en controleert het; toegepast wordt pas na een klik op "Gegevens toepassen".
function leesStaatBestand(bestand) {
  const status = element("staatStatus"), toepassen = element("staatToepassen");
  ingelezenStaat = null; toepassen.hidden = true;
  if (!bestand) return;
  const lezer = new FileReader();
  lezer.onload = () => {
    try {
      const staat = JSON.parse(lezer.result);
      if (!staat || staat.programma !== "box3-rekentool" || typeof staat.gegevens !== "object") throw new Error("Dit is geen bestand met opgeslagen gegevens van deze tool.");
      const tabs = staat.gegevens[OPSLAG];
      if (tabs !== undefined && (!Array.isArray(tabs) || !tabs.length || tabs.some(t => !t || typeof t.naam !== "string" || typeof t.waarden !== "object"))) throw new Error("De scenario's in het bestand zijn onleesbaar.");
      const gegevens = Object.fromEntries(Object.entries(staat.gegevens).filter(([sleutel]) => STAAT_SLEUTELS.includes(sleutel)));
      if (!Object.keys(gegevens).length) throw new Error("Het bestand bevat geen gegevens om te laden.");
      // Zonder historische data in het bestand blijft de data staan die nu in de browser is geladen.
      const houdtHistorie = !(MAANDOPSLAG in gegevens) && localStorage.getItem(MAANDOPSLAG) !== null;
      if (houdtHistorie) HISTORIE_SLEUTELS.forEach(sleutel => delete gegevens[sleutel]);
      if (!Object.keys(gegevens).length) throw new Error("Het bestand bevat geen gegevens om te laden.");
      ingelezenStaat = gegevens;
      const delen = Object.keys(gegevens).map(s => STAAT_NAMEN[s] + (s === OPSLAG ? ` (${gegevens[s].length})` : ""));
      const datum = staat.opgeslagen ? new Date(staat.opgeslagen).toLocaleString("nl-NL") : "onbekende datum";
      status.textContent = `Bestand van ${datum} met: ${delen.join(", ")}. Klik op "Gegevens toepassen" om je huidige gegevens te vervangen.`
        + `${houdtHistorie ? " Er zit geen historische data in het bestand; de data die je nu hebt geladen, blijft staan." : ""}`;
      toepassen.hidden = false;
    } catch (fout) {
      status.textContent = fout.message.startsWith("Dit is") || fout.message.startsWith("De ") || fout.message.startsWith("Het ") ? fout.message : "Het bestand is geen geldig JSON-bestand.";
    }
  };
  lezer.readAsText(bestand);
}

function pasStaatToe() {
  if (!ingelezenStaat) return;
  try {
    const blijft = MAANDOPSLAG in ingelezenStaat ? [] : HISTORIE_SLEUTELS;
    STAAT_SLEUTELS.filter(sleutel => !blijft.includes(sleutel)).forEach(sleutel => localStorage.removeItem(sleutel));
    Object.entries(ingelezenStaat).forEach(([sleutel, waarde]) => localStorage.setItem(sleutel, JSON.stringify(waarde)));
  } catch (e) {
    element("staatStatus").textContent = "De gegevens konden niet in de browser worden opgeslagen.";
    return;
  }
  location.reload(); // alles wordt opnieuw opgebouwd uit de opgeslagen gegevens
}

// Alles wat deze tool in localStorage bewaart, begint met "box3-"; gegevens van andere pagina's (bij file:// soms gedeeld) blijven staan.
const eigenSleutels = () => Object.keys(localStorage).filter(sleutel => sleutel.startsWith("box3-"));

// Verwijderen gaat in twee stappen: de eerste klik vraagt om bevestiging, de tweede verwijdert en start de tool opnieuw.
let staatWissenBevestigen = false;
function vraagStaatWissen(vragen) {
  staatWissenBevestigen = vragen;
  element("staatWissen").textContent = vragen ? "Ja, alles verwijderen" : "Gegevens verwijderen";
  element("staatWissenAnnuleren").hidden = !vragen;
  element("staatWisStatus").textContent = vragen ? "Weet je het zeker? Dit is niet terug te draaien." : "";
}

function wisStaat() {
  if (!staatWissenBevestigen) return vraagStaatWissen(true);
  try {
    eigenSleutels().forEach(sleutel => localStorage.removeItem(sleutel));
  } catch (e) {
    vraagStaatWissen(false);
    element("staatWisStatus").textContent = "De gegevens konden niet worden verwijderd.";
    return;
  }
  location.reload(); // de tool start opnieuw met de standaardwaarden
}

element("staatWissen").onclick = wisStaat;
element("staatWissenAnnuleren").onclick = () => vraagStaatWissen(false);
element("staatDownload").onclick = () => downloadStaat(true);
element("staatDownloadZonder").onclick = () => downloadStaat(false);
element("staatBestand").onchange = gebeurtenis => leesStaatBestand(gebeurtenis.target.files[0]);
element("staatToepassen").onclick = pasStaatToe;
