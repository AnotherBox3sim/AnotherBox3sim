// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Instellingen voor rendementen en simulaties, belastingtarieven opslaan, bronkeuze.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

function bewaarTarieven() {
  const waarden = Object.fromEntries(TARIEVEN.map(id => [id, element(id).value]));
  try { localStorage.setItem(TARIEFOPSLAG, JSON.stringify(waarden)); } catch (e) { /* alleen in geheugen */ }
}

function bewaarReeks() {
  try { localStorage.setItem(REEKSOPSLAG, JSON.stringify({ zaad, simulatieZaad, bron: element("bron").value, bronHandmatig, vastRend: element("vastRend").value, mu: element("mu").value, sigma: element("sigma").value, nu: element("nu").value, verdelingBewerkt, sims: element("sims").value, blok: element("blok").value }));
  element("trekstatus").textContent = `Huidige trekking: reeks-set ${zaad}, simulatie-set ${simulatieZaad}.`; } catch (e) { /* alleen in geheugen */ }
}

function toonBronvelden() {
  const bron = element("bron").value;
  element("vastvak").hidden = bron !== "vast";
  element("verdelingsvak").hidden = bron !== "normaal" && bron !== "student";
  element("nuvak").hidden = bron !== "student";
  element("broninfo").textContent = BRONUITLEG[bron];
  toonVerdelingInfo();
  toonVastRendement();
}

function toonVerdelingInfo() {
  const info = element("verdelingInfo");
  if (!heeftData()) { info.textContent = "Laad historische data om de parameters hieruit te laten schatten. Zonder data zijn dit eigen aannames (standaard 8% en 15%, grofweg een wereldwijde aandelenindex)."; return; }
  const f = schatVerdeling();
  const nf = (x, d) => x.toLocaleString("nl-NL", { maximumFractionDigits: d });
  info.textContent = `Uit je data geschat: gemiddeld ${nf(f.mu, 2)}% per jaar (samengesteld), standaardafwijking ${nf(f.sigma, 2)}% per jaar, overtollige kurtosis ${nf(f.kurtosis, 2)} van de maandrendementen (0 = normaal; hoger = zwaardere staarten), ν ≈ ${nf(f.nu, 1)}. `
    + (f.kurtosis > 0.5 ? "De normale verdeling onderschat extreme maanden; Student-t past beter." : "De maandrendementen lijken dicht bij normaal verdeeld.");
}

function vulVerdelingUitData() {
  if (!heeftData()) return;
  const f = schatVerdeling();
  element("mu").value = f.mu.toFixed(2);
  element("sigma").value = f.sigma.toFixed(2);
  element("nu").value = f.nu.toFixed(1);
}
