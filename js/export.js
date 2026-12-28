// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Exporteren als PNG: grafieken en de tabel per jaar.
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

// Laat een blob als bestand downloaden.
function downloadBlob(blob, bestandsnaam) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = bestandsnaam;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}

// Tekent een tabel (zoals hij op het scherm staat) op een canvas.
// Er is geen bibliotheek nodig: cellen worden afzonderlijk getekend met de afmetingen en kleuren van de pagina.
function tabelCanvas(tabel, schaal = 2) {
  const vak = tabel.getBoundingClientRect();
  // Loopt de tabel door voorbij de laatste kolom (bij Vergelijken), dan blijft dat lege stuk weg.
  const rechts = Math.max(...[...tabel.rows].filter(rij => rij.cells.length && rij.offsetHeight).map(rij => rij.cells[rij.cells.length - 1].getBoundingClientRect().right));
  const kader = { left: vak.left, top: vak.top, height: vak.height, width: vak.right - rechts > 3 ? rechts - vak.left : vak.width };
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(kader.width) * schaal;
  canvas.height = Math.ceil(kader.height) * schaal;
  const c = canvas.getContext("2d");
  c.scale(schaal, schaal);
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, kader.width, kader.height);
  const doorzichtig = kleur => !kleur || kleur === "transparent" || /rgba\(.*,\s*0\)$/.test(kleur);
  [...tabel.rows].forEach(rij => {
    const rijStijl = getComputedStyle(rij), rijVak = rij.getBoundingClientRect();
    if (!rijVak.height || rij.classList.contains("berekeningsrij")) return; // verborgen rij (bijvoorbeeld bij de compacte export); de berekening staat niet in de export
    if (!doorzichtig(rijStijl.backgroundColor)) { c.fillStyle = rijStijl.backgroundColor; c.fillRect(rijVak.left - kader.left, rijVak.top - kader.top, rijVak.width, rijVak.height); }
    [...rij.cells].forEach(cel => {
    const vak = cel.getBoundingClientRect(), stijl = getComputedStyle(cel);
    const x = vak.left - kader.left, y = vak.top - kader.top;
    if (!doorzichtig(stijl.backgroundColor)) { c.fillStyle = stijl.backgroundColor; c.fillRect(x, y, vak.width, vak.height); }
    const onder = parseFloat(stijl.borderBottomWidth) > 0 && !doorzichtig(stijl.borderBottomColor);
    if (onder) { c.fillStyle = stijl.borderBottomColor; c.fillRect(x, y + vak.height - 1, vak.width, 1); }
    const links = parseFloat(stijl.borderLeftWidth) > 0 && !doorzichtig(stijl.borderLeftColor);
    if (links) { c.fillStyle = stijl.borderLeftColor; c.fillRect(x, y, 1, vak.height); }
    // Tekst: woorden afbreken op de breedte van de cel, zoals de browser doet.
    const padL = parseFloat(stijl.paddingLeft), padR = parseFloat(stijl.paddingRight);
    const beschikbaar = vak.width - padL - padR;
    c.font = `${stijl.fontStyle} ${stijl.fontWeight} ${stijl.fontSize} ${stijl.fontFamily}`;
    c.fillStyle = stijl.color; c.textBaseline = "alphabetic";
    const regels = [];
    String(cel.innerText).split("\n").forEach(alinea => {
      let regel = "";
      alinea.split(/\s+/).filter(Boolean).forEach(woord => {
        const proef = regel ? regel + " " + woord : woord;
        if (regel && c.measureText(proef).width > beschikbaar + 0.5) { regels.push(regel); regel = woord; } else regel = proef;
      });
      regels.push(regel);
    });
    const regelH = parseFloat(stijl.lineHeight) || parseFloat(stijl.fontSize) * 1.35;
    const blokH = regels.length * regelH;
    let ty = y + (vak.height - blokH) / 2 + regelH * 0.5 + parseFloat(stijl.fontSize) * 0.35;
    const uitlijning = stijl.textAlign;
    regels.forEach(regel => {
      const w = c.measureText(regel).width;
      const tx = uitlijning === "right" || uitlijning === "end" ? x + vak.width - padR - w
        : uitlijning === "center" ? x + (vak.width - w) / 2 : x + padL;
      c.fillText(regel, tx, ty);
      ty += regelH;
    });
    });
  });
  return canvas;
}

function exporteerTabelPng(tabel, bestandsnaam) {
  if (!tabel || !tabel.rows.length) return;
  tabelCanvas(tabel).toBlob(blob => downloadBlob(blob, bestandsnaam), "image/png");
}

// De tabel per jaar volledig exporteren, ook als de middelste jaren op het scherm zijn ingeklapt. Zonder de regel om uit te klappen.
function metAlleJaren(tabel, teken) {
  const ingeklapt = tabel.classList.contains("ingeklapt");
  tabel.classList.remove("ingeklapt");
  tabel.classList.add("export");
  try { teken(); } finally { // de tabel op het scherm weer zoals hij was
    tabel.classList.toggle("ingeklapt", ingeklapt);
    tabel.classList.remove("export");
  }
}

// Compacte versie van de tabel met resultaten per jaar: de eerste en laatste vijf jaren plus de slotrij;
// wat ertussen zit wordt vervangen door een rij met drie verticale puntjes.
function exporteerJarenCompact(tabel, bestandsnaam) {
  if (!tabel || !tabel.rows.length) return;
  const jaren = [...tabel.tBodies[0].querySelectorAll("tr[data-rij]")];
  const weg = jaren.length > 10 ? jaren.slice(5, -5) : [];
  let puntjes = null;
  if (weg.length) {
    puntjes = tabel.tBodies[0].insertRow(weg[0].rowIndex - 1);
    puntjes.className = "puntjes";
    const cel = puntjes.insertCell();
    cel.colSpan = tabel.rows[0].cells.length; cel.textContent = "⋮";
    weg.forEach(r => { r.style.display = "none"; });
  }
  try {
    metAlleJaren(tabel, () => exporteerTabelPng(tabel, bestandsnaam));
  } finally { // de tabel op het scherm weer zoals hij was
    weg.forEach(r => { r.style.display = ""; });
    if (puntjes) puntjes.remove();
  }
}

// ---------- Reddit-tabel ----------
// Markdown-tabel van een HTML-tabel. Reddit kent geen samengevoegde cellen: de tekst staat in de eerste cel, de rest blijft leeg.
function tabelAlsReddit(tabel) {
  const rijen = [...tabel.rows].map(rij => {
    const cellen = [];
    [...rij.cells].forEach(cel => {
      const tekst = String(cel.innerText).replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
      cellen.push(tekst);
      for (let k = 1; k < (cel.colSpan || 1); k++) cellen.push("");
    });
    return cellen;
  });
  if (tabel.dataset.exporttitel && rijen[0] && !rijen[0][0]) rijen[0][0] = tabel.dataset.exporttitel; // titel in de lege eerste cel van de kopregel
  const kolommen = Math.max(...rijen.map(r => r.length));
  const regel = r => "|" + Array.from({ length: kolommen }, (_, k) => r[k] ?? "").join("|") + "|";
  const uitlijning = "|" + Array.from({ length: kolommen }, (_, k) => (k === 0 ? ":-" : "-:")).join("|") + "|";
  return [regel(rijen[0]), uitlijning, ...rijen.slice(1).map(regel)].join("\n");
}

// Haalt de kleuren van het thema (CSS-variabelen) op, bijvoorbeeld "--tekst".
const themaKleur = naam => getComputedStyle(document.documentElement).getPropertyValue(naam).trim();

// Maakt van een SVG uit de pagina een zelfstandige afbeelding: CSS-variabelen worden vervangen door hun kleur.
function svgAlsBron(svg) {
  const kloon = svg.cloneNode(true);
  kloon.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const [, , breedte, hoogte] = svg.getAttribute("viewBox").split(" ").map(Number);
  kloon.setAttribute("width", breedte); kloon.setAttribute("height", hoogte);
  kloon.querySelectorAll("[style]").forEach(el => el.setAttribute("style", el.getAttribute("style").replace(/var\((--[a-z-]+)\)/g, (_, naam) => themaKleur(naam))));
  kloon.querySelectorAll("[fill*='var('],[stroke*='var(']").forEach(el => ["fill", "stroke"].forEach(naam => {
    const waarde = el.getAttribute(naam);
    if (waarde && waarde.includes("var(")) el.setAttribute(naam, waarde.replace(/var\((--[a-z-]+)\)/g, (_, v) => themaKleur(v)));
  }));
  const stijl = document.createElementNS("http://www.w3.org/2000/svg", "style");
  stijl.textContent = `text{fill:${themaKleur("--zacht")};font:12px Inter,system-ui,-apple-system,Segoe UI,sans-serif}`;
  kloon.insertBefore(stijl, kloon.firstChild);
  return { bron: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(kloon)), breedte, hoogte };
}

// Exporteert de waardeontwikkelingsgrafiek met legenda als PNG (2× resolutie, witte achtergrond).
function exporteerPng(grafiekId = "grafiek", bestandsnaam = "waardeontwikkeling.png") {
  const legendaItems = legendaPerGrafiek[grafiekId] || [];
  const svg = element(grafiekId).querySelector("svg");
  if (!svg) return;
  const { bron, breedte, hoogte } = svgAlsBron(svg);
  const kleurVan = themaKleur;
  const schaal = 2, fontpx = 13, regelHoogte = 24;
  const afbeelding = new Image();
  afbeelding.onload = () => {
    // Legenda: items op rijen, afgebroken op de breedte van de grafiek.
    const canvas = document.createElement("canvas");
    const meet = canvas.getContext("2d");
    meet.font = `${fontpx}px Inter, system-ui, sans-serif`;
    const rijen = [[]];
    let x = 0;
    legendaItems.forEach(item => {
      const w = 42 + meet.measureText(item.naam).width + 22;
      if (x + w > breedte - 20 && rijen[rijen.length - 1].length) { rijen.push([]); x = 0; }
      rijen[rijen.length - 1].push({ item, x, w });
      x += w;
    });
    canvas.width = breedte * schaal;
    canvas.height = (hoogte + rijen.length * regelHoogte + 14) * schaal;
    const c = canvas.getContext("2d");
    c.scale(schaal, schaal);
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, breedte, canvas.height / schaal);
    c.drawImage(afbeelding, 0, 0, breedte, hoogte);
    c.font = `${fontpx}px Inter, system-ui, sans-serif`;
    c.textBaseline = "middle";
    rijen.forEach((rij, r) => {
      const y = hoogte + 10 + r * regelHoogte + regelHoogte / 2;
      const begin = (breedte - rij.reduce((som, k) => som + k.w, 0)) / 2;
      rij.forEach(({ item, x, w }) => {
        const x0 = begin + x;
        c.strokeStyle = item.kleur; c.lineWidth = 2.6; c.lineCap = "round";
        c.setLineDash(item.streep ? item.streep.split(" ").map(Number) : []);
        c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + 30, y); c.stroke();
        c.setLineDash([]);
        c.fillStyle = kleurVan("--tekst") || "#15262e";
        c.fillText(item.naam, x0 + 38, y);
      });
    });
    canvas.toBlob(blob => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = bestandsnaam;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    }, "image/png");
  };
  afbeelding.src = bron;
}

// Exporteert alle staafdiagrammen van een blok samen als één PNG: onder elkaar, elk met titel, grafiek en legenda.
function exporteerStaafGroep(houder, bestandsnaam) {
  const kaders = [...houder.querySelectorAll(":scope > .w")].filter(k => k.querySelector("svg") && k.getClientRects().length); // verborgen diagrammen (simpele weergave) niet meenemen
  if (!kaders.length) return;
  const laden = kaders.map(kader => new Promise(klaar => {
    const titel = (kader.querySelector("h3")?.textContent || "").trim();
    const items = [...kader.querySelectorAll(".staaflegenda span")].map(span => {
      const vlak = span.querySelector("i");
      return { naam: span.textContent.trim(), kleur: vlak.style.background || vlak.style.backgroundColor, doorzicht: parseFloat(vlak.style.opacity) || 1 };
    });
    const { bron, breedte, hoogte } = svgAlsBron(kader.querySelector("svg"));
    const afbeelding = new Image();
    afbeelding.onload = () => klaar({ titel, items, afbeelding, breedte, hoogte });
    afbeelding.src = bron;
  }));
  Promise.all(laden).then(blokken => {
    const schaal = 3, fontpx = 13, kop = 40, regelHoogte = 24, tussen = 12;
    const breedte = Math.max(...blokken.map(b => b.breedte));
    const meet = document.createElement("canvas").getContext("2d");
    meet.font = `${fontpx}px Inter, system-ui, sans-serif`;
    // Legenda per diagram: items op rijen, afgebroken op de breedte.
    blokken.forEach(blok => {
      const rijen = [[]];
      let x = 0;
      blok.items.forEach(item => {
        const w = 12 + 6 + meet.measureText(item.naam).width + 20;
        if (x + w > breedte - 20 && rijen[rijen.length - 1].length) { rijen.push([]); x = 0; }
        rijen[rijen.length - 1].push({ item, x, w });
        x += w;
      });
      blok.rijen = blok.items.length ? rijen : [];
      blok.totaal = kop + blok.hoogte + (blok.rijen.length ? blok.rijen.length * regelHoogte + 12 : 0) + tussen;
    });
    const canvas = document.createElement("canvas");
    canvas.width = breedte * schaal;
    canvas.height = blokken.reduce((som, b) => som + b.totaal, 0) * schaal;
    const c = canvas.getContext("2d");
    c.scale(schaal, schaal);
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, breedte, canvas.height / schaal);
    let y0 = 0;
    blokken.forEach(blok => {
      c.fillStyle = themaKleur("--tekst") || "#15262e"; c.font = "600 16px Inter, system-ui, sans-serif"; c.textBaseline = "middle";
      c.fillText(blok.titel, 16, y0 + kop / 2 + 2);
      c.drawImage(blok.afbeelding, (breedte - blok.breedte) / 2, y0 + kop, blok.breedte, blok.hoogte);
      c.font = `${fontpx}px Inter, system-ui, sans-serif`;
      blok.rijen.forEach((rij, r) => {
        const y = y0 + kop + blok.hoogte + 6 + r * regelHoogte + regelHoogte / 2;
        const begin = (breedte - rij.reduce((som, k) => som + k.w, 0) + 20) / 2;
        rij.forEach(({ item, x, w }) => {
          c.globalAlpha = item.doorzicht; c.fillStyle = item.kleur;
          c.beginPath(); c.roundRect(begin + x, y - 6, 12, 12, 3); c.fill();
          c.globalAlpha = 1; c.fillStyle = themaKleur("--zacht") || "#5b6b73";
          c.fillText(item.naam, begin + x + 18, y);
        });
      });
      y0 += blok.totaal;
    });
    canvas.toBlob(blob => downloadBlob(blob, bestandsnaam), "image/png");
  });
}

// ---------- Reddit-knoppen bij tabellen ----------
// Zet bij elke genoemde tabel een knop "Kopieer als Reddit-tabel" met een tekstvak dat verdwijnt zodra de tabel verandert.
function maakRedditKnoppen(tabelIds) {
  tabelIds.forEach(id => {
    const tabel = element(id), kader = tabel.parentElement;
    const rij = kader.nextElementSibling?.classList.contains("exportrij") ? kader.nextElementSibling : null;
    const knop = document.createElement("button"), status = document.createElement("span"), vak = document.createElement("textarea");
    knop.type = "button"; knop.textContent = "Kopieer als Reddit-tabel";
    status.className = "zacht"; vak.rows = 8; vak.readOnly = true; vak.hidden = true; vak.className = "reddittekst";
    const opruimen = () => { vak.hidden = true; status.textContent = ""; };
    new MutationObserver(opruimen).observe(tabel, { childList: true, subtree: true });
    knop.onclick = () => {
      if (!tabel.rows.length) { status.textContent = "Er is geen tabel om te kopiëren."; return; }
      const tekst = tabelAlsReddit(tabel);
      vak.value = tekst; vak.hidden = false; vak.select();
      const klaar = () => { status.textContent = "Gekopieerd: plak de tabel in een Reddit-bericht (in de Markdown-editor)."; };
      const terug = () => { try { document.execCommand("copy"); klaar(); } catch (e) { status.textContent = "Kopiëren lukte niet: kopieer de tekst hieronder zelf."; } };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(tekst).then(klaar, terug); else terug();
    };
    if (rij) { rij.append(" ", knop, " ", status); rij.after(vak); }
    else { const p = document.createElement("p"); p.className = "exportrij"; p.append(knop, " ", status); kader.after(p); p.after(vak); }
  });
}
