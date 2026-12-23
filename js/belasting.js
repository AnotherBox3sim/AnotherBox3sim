/* Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE. */
/* ============================================================
   Kleuren (CSS-variabelen)
   ============================================================ */

:root {
  color-scheme: light;
  --bg: #f3f6f8;
  --vlak: #fff;
  --tekst: #15262e;
  --zacht: #5a6b75;
  --lijn: #dbe3e8;
  --zebra: #f8fafb;
  --nieuw: #0a6c8f;
  --nieuw-zacht: #e7f2f7;
  --sel: #dcedf4;
  --op-accent: #fff;
  --goed: #1a7f37;
  --slecht: #c62828;
  --schaduw:
    0 1px 2px rgba(15, 35, 45, 0.06), 0 4px 14px rgba(15, 35, 45, 0.05);
}
* {
  box-sizing: border-box;
}
/* ============================================================
   Basis en koppen
   ============================================================ */

/* Altijd ruimte voor de schuifbalk, zodat de pagina niet opzij springt als je van tabblad wisselt. */
html {
  overflow-y: scroll;
  scrollbar-gutter: stable;
}
body {
  margin: 0 auto;
  max-width: 1440px;
  padding: 28px 20px 48px;
  background: var(--bg);
  color: var(--tekst);
  font:
    15px/1.55 Inter,
    system-ui,
    -apple-system,
    "Segoe UI",
    Roboto,
    sans-serif;
}
header.kop {
  margin-bottom: 6px;
}
h1 {
  font:
    700 30px/1.15 Charter,
    "Iowan Old Style",
    Georgia,
    serif;
  margin: 0;
  letter-spacing: -0.01em;
}
.ondertitel {
  margin: 6px 0 0;
  color: var(--zacht);
  font-size: 15px;
}
h2 {
  font:
    650 18px/1.3 Inter,
    system-ui,
    sans-serif;
  margin: 40px 0 12px;
  display: flex;
  align-items: center;
  gap: 10px;
}
h2::before {
  content: "";
  width: 4px;
  height: 1.15em;
  background: var(--nieuw);
  border-radius: 2px;
}
h2 + p,
details.vouw > summary + p {
  color: var(--zacht);
  font-size: 14px;
  margin-top: -4px;
}
/* ============================================================
   Kaartblokken met de titel in de bovenrand
   ============================================================ */

.vouw {
  margin: 18px 0 0;
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-radius: 12px;
  padding: 10px 18px 14px;
  box-shadow: var(--schaduw);
}
details.vouw > summary,
details.aannames > summary,
.kaartkop {
  cursor: pointer;
  font:
    700 12px/1.3 Inter,
    system-ui,
    sans-serif;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--nieuw);
  padding: 6px 0;
}
.kaartkop {
  cursor: default;
  margin: 6px 0 8px;
}
details.vouw > summary .trek,
.kaartrij .trek {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 500;
}
details.vouw > summary::marker,
details.aannames > summary::marker {
  color: var(--nieuw);
}
details.vouw[open] > summary {
  margin-bottom: 8px;
}
/* Titel van een kaartblok staat in de bovenrand, net als de legend van de invoergroepen.
   De bovenrand wordt getekend als een rij: hoekstuk, titel, doorlopende lijn, (knop), hoekstuk. */
body .vouw,
body details.aannames {
  position: relative;
  margin: 34px 0 0;
  padding-top: 14px;
  border-top: 0;
  border-radius: 0 0 12px 12px;
  box-shadow: 0 8px 10px -8px rgba(15, 35, 45, 0.14);
}
details.vouw > summary,
details.aannames > summary,
.vouw > .kaartrij {
  position: absolute;
  top: -22px;
  left: -1px;
  right: -1px;
  height: 20px;
  margin: 0;
  padding: 0 0 3px;
  box-sizing: content-box;
  list-style: none;
  display: flex;
  align-items: center;
  background: linear-gradient(var(--vlak), var(--vlak)) 18px 11px /
    calc(100% - 30px) 13px no-repeat;
}
details.vouw > summary::-webkit-details-marker,
details.aannames > summary::-webkit-details-marker {
  display: none;
}
details.vouw > summary::before,
details.aannames > summary::before,
.vouw > .kaartrij::before,
details.vouw > summary::after,
details.aannames > summary::after,
.vouw > .kaartrij::after {
  content: "";
  flex: none;
  width: 12px;
  height: 12px;
  margin-top: 10px;
  align-self: flex-start;
  border-top: 1px solid var(--lijn);
  box-sizing: border-box;
  background: var(--vlak);
}
details.vouw > summary::before,
details.aannames > summary::before,
.vouw > .kaartrij::before {
  width: 18px;
  border-left: 1px solid var(--lijn);
  border-top-left-radius: 12px;
  margin-left: 0;
}
details.vouw > summary::after,
details.aannames > summary::after,
.vouw > .kaartrij::after {
  border-right: 1px solid var(--lijn);
  border-top-right-radius: 12px;
}
.rand {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 0;
  cursor: pointer;
  font:
    700 12px/20px Inter,
    system-ui,
    sans-serif;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--nieuw);
  white-space: nowrap;
}
.rand::after {
  content: "";
  flex: 1;
  min-width: 12px;
  border-top: 1px solid var(--lijn);
  margin-left: 8px;
  align-self: center;
}
.rand::before {
  content: "\25B8";
}
details[open] > summary > .rand::before {
  content: "\25BE";
}
h3.rand {
  cursor: default;
  margin: 0;
}
h3.rand::before {
  content: none;
}
.vouw > summary .trek,
.vouw > .kaartrij > .trek {
  margin: 0 8px;
  float: none;
  flex: none;
}
.vouw > .kaartrij {
  display: flex;
  gap: 0;
  padding: 0 0 3px;
  box-sizing: content-box;
  background: linear-gradient(var(--vlak), var(--vlak)) 18px 11px /
    calc(100% - 30px) 13px no-repeat;
}

.kaartrij {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  flex-wrap: wrap;
}
/* ============================================================
   Losse onderdelen van kaarten en de slotrij van de tabel
   ============================================================ */

[hidden] {
  display: none !important;
}
#jaren tr.slotkop th {
  font-size: 12px;
  font-weight: 600;
  text-align: right;
  vertical-align: bottom;
  padding: 8px 6px;
  border-top: 2px solid var(--lijn);
  background: var(--nieuw-zacht);
  color: var(--tekst-zacht, inherit);
}
#jaren tr.slotkop th:first-child {
  text-align: left;
}
#jaren tr.slot td {
  font-weight: 700;
  border-top: 2px solid var(--lijn);
  background: var(--nieuw-zacht);
  cursor: default;
}
#jaren tr.slot td:first-child {
  white-space: nowrap;
}
.trek-groot {
  font-size: 14px;
  padding: 6px 14px;
}
.trek {
  float: right;
  font-size: 13px;
  padding: 4px 12px;
  margin-left: 12px;
}
.kaartrij .trek {
  float: none;
}
.kaartrij > h2 + .trek {
  align-self: flex-end;
  margin-bottom: 10px;
}

details.tabelvouw > summary,
details#kolomkeuze > summary {
  cursor: pointer;
  font:
    700 12px/1.3 Inter,
    system-ui,
    sans-serif;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--nieuw);
  padding: 6px 0;
}
details.tabelvouw > summary {
  margin-top: 8px;
}
details.tabelvouw[open] > summary {
  margin-bottom: 6px;
}
.vouw .w {
  border: 0;
  box-shadow: none;
  background: transparent;
  border-radius: 0;
}
.vouw .grafieken .w {
  border: 1px solid var(--lijn);
  background: var(--vlak);
  border-radius: 12px;
}
.vouw table {
  border: 1px solid var(--lijn);
  border-radius: 10px;
  border-collapse: separate;
  border-spacing: 0;
  overflow: hidden;
}
#vt td:first-child,
#vi td:first-child {
  white-space: normal;
  min-width: 260px;
}
p {
  margin: 0.6em 0;
}
code {
  background: var(--nieuw-zacht);
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 0.9em;
}

/* ============================================================
   Tabbladen
   ============================================================ */

#hoofdtabs {
  border-bottom: 1px solid var(--lijn);
  margin: 20px 0 12px;
  flex: none;
}
#hoofdtabs button {
  font-size: 15px;
}
.tabrij {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--nieuw-zacht);
  border-radius: 12px;
  padding: 8px 10px 0;
  margin: 0 0 20px;
}
.tabrij[hidden] {
  display: none;
}
.tabrij nav button.aan {
  background: var(--vlak);
}
#plus {
  font-size: 20px;
  line-height: 1;
  width: 36px;
  height: 36px;
  padding: 0;
  margin: 0 0 6px;
  border-radius: 10px;
  font-weight: 600;
  color: var(--nieuw);
  flex: none;
}
#kopieer {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  margin: 0 0 6px 6px;
  border-radius: 10px;
  color: var(--nieuw);
  flex: none;
}
#kopieer:hover {
  background: var(--nieuw);
  color: var(--op-accent);
}
#plus:hover {
  background: var(--nieuw);
  color: var(--op-accent);
}
nav {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  margin: 0;
  padding-bottom: 0;
  flex: 1;
}
nav .kruis {
  display: inline-block;
  margin-left: 6px;
  margin-right: -6px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 16px;
  line-height: 1.2;
  color: var(--zacht);
  vertical-align: -1px;
}
nav .kruis:hover {
  background: var(--slecht);
  color: #fff;
}
nav .kruis.bevestig {
  font-size: 12px;
  font-weight: 600;
  background: var(--slecht);
  color: #fff;
  padding: 2px 8px;
  vertical-align: 1px;
}
nav input {
  font: inherit;
  font-weight: 600;
  padding: 8px 10px;
  margin: 0 4px 4px;
  width: 12em;
}
nav button {
  margin: 0;
  background: transparent;
  border: 0;
  border-bottom: 3px solid transparent;
  border-radius: 8px 8px 0 0;
  padding: 10px 16px;
  font-weight: 600;
  color: var(--zacht);
  white-space: nowrap;
}
nav button:hover {
  color: var(--tekst);
  background: var(--sel);
}
nav button.aan {
  color: var(--nieuw);
  border-bottom-color: var(--nieuw);
  background: var(--vlak);
}
nav button[draggable="true"] {
  cursor: grab;
}
nav .pijl {
  display: inline-block;
  font-size: 10px;
  padding: 3px 6px;
  margin: 0 2px;
  border-radius: 5px;
  color: var(--zacht);
  vertical-align: 1px;
}
nav .pijl[data-r="-1"] {
  margin-left: -6px;
}
nav .pijl[data-r="1"] {
  margin-left: 4px; /* ook als dit de eerste pijl is (eerste tabblad): ruimte tussen tekst en driehoekje */
}
nav .pijl:last-child {
  margin-right: -6px;
}
nav .pijl:hover {
  background: var(--nieuw);
  color: var(--op-accent);
}

/* ============================================================
   Knoppen en invoervelden
   ============================================================ */

button {
  font: inherit;
  font-weight: 500;
  padding: 7px 14px;
  margin: 0;
  border: 1px solid var(--lijn);
  border-radius: 8px;
  background: var(--vlak);
  color: inherit;
  cursor: pointer;
  transition:
    background 0.12s,
    border-color 0.12s;
}
button:hover {
  background: var(--sel);
  border-color: var(--nieuw);
}
button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
button:disabled:hover {
  background: var(--vlak);
  border-color: var(--lijn);
}
button.primair {
  background: var(--nieuw);
  border-color: var(--nieuw);
  color: var(--op-accent);
}
button.primair:hover {
  filter: brightness(1.08);
  background: var(--nieuw);
}
button.gevaar {
  color: var(--slecht);
}
button.gevaar:hover {
  border-color: var(--slecht);
  background: var(--vlak);
}
input,
select,
textarea {
  font: inherit;
  padding: 7px 10px;
  border: 1px solid var(--lijn);
  border-radius: 8px;
  background: var(--vlak);
  color: inherit;
}
input:focus,
select:focus,
textarea:focus,
button:focus-visible,
summary:focus-visible {
  outline: 2px solid var(--nieuw);
  outline-offset: 1px;
}
input[type="checkbox"] {
  width: 17px;
  height: 17px;
  padding: 0;
  accent-color: var(--nieuw);
}
label {
  display: flex;
  flex-direction: column;
  justify-content: end;
  font-size: 12.5px;
  color: var(--zacht);
  gap: 4px;
  font-weight: 500;
}
label:has(> input[type="checkbox"]) {
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
  gap: 8px;
  text-align: left;
  color: var(--tekst);
  font-size: 14px;
}
#naam {
  min-width: 240px;
}
.werkbalk {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 20px;
  align-items: end;
  justify-content: space-between;
  margin: 0 0 16px;
}
.knoppen {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.velden {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px 16px;
}

/* ============================================================
   Panelen en invoergroepen
   ============================================================ */

#rendementen .velden {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
}
#rendementen p {
  font-size: 14px;
}
#rendementen .uitleg,
#trekstatus {
  color: var(--zacht);
}
fieldset.groep {
  border: 1px solid var(--lijn);
  border-radius: 12px;
  margin: 0 0 16px;
  padding: 8px 18px 18px;
  background: var(--vlak);
  box-shadow: var(--schaduw);
}
fieldset.groep legend {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--nieuw);
  padding: 0 8px;
}
fieldset.groep h4 {
  font-size: 14px;
}
.subgroepen {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 18px 32px;
}
.sub h4 {
  margin: 14px 0 10px;
  padding-bottom: 5px;
  border-bottom: 1px solid var(--lijn);
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.02em;
  color: var(--tekst);
}
.velden.stapel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stapel input:not([type="checkbox"]) {
  width: 100%;
}
.sub .uitleg {
  margin: 0 0 4px;
  font-size: 13px;
  color: var(--zacht);
}
.eenrij {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
  padding: 12px;
  border: 1px solid var(--lijn);
  border-radius: 10px;
  background: var(--zebra);
}
.eenrij input {
  width: 100%;
}
.eenrij button {
  align-self: flex-start;
}
#eenmaligToevoegen {
  margin-top: 12px;
}
#modelmelding:not(:empty) {
  background: var(--nieuw-zacht);
  border: 1px solid var(--lijn);
  border-left: 4px solid var(--nieuw);
  padding: 10px 14px;
  border-radius: 8px;
  margin: 14px 0;
  font-size: 14px;
}
details#kolomkeuze {
  margin: 0 0 10px;
}

/* ============================================================
   Tabblad Aannames
   ============================================================ */

details.aannames.vast > summary {
  pointer-events: none;
  cursor: default;
}
details.aannames.vast > summary > .rand::before {
  content: none;
}
details.aannames.vast > summary::marker,
details.aannames.vast > summary::-webkit-details-marker {
  content: "";
  display: none;
}
details.aannames {
  margin-top: 18px;
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-radius: 12px;
  padding: 10px 18px;
  box-shadow: var(--schaduw);
}

details.aannames li > ul {
  margin: 0.3em 0 0.2em;
}
details.aannames li li {
  margin: 0.25em 0;
}
details.aannames li b {
  color: var(--tekst, inherit);
}
details.aannames li {
  margin: 0.55em 0;
  color: var(--zacht);
  font-size: 14px;
}
/* ============================================================
   Tabblad Vergelijken: stelselkeuze
   ============================================================ */

#tabkeuze p {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
#tabkeuze label {
  flex-direction: row;
  align-items: center;
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-radius: 999px;
  padding: 4px 14px;
  margin: 0 !important;
  color: var(--tekst);
  font-size: 14px;
}

/* ============================================================
   Tabellen
   ============================================================ */

.w {
  overflow-x: auto;
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-radius: 12px;
  box-shadow: var(--schaduw);
}
table {
  border-collapse: collapse;
  width: 100%;
  font-variant-numeric: tabular-nums;
  font-size: 14px;
}
th,
td {
  padding: 8px 12px;
  text-align: right;
  border-bottom: 1px solid var(--lijn);
}
tbody tr:last-child td {
  border-bottom: 0;
}
td {
  white-space: nowrap;
}
th {
  white-space: normal;
  vertical-align: bottom;
  line-height: 1.25;
  font-weight: 600;
  font-size: 12.5px;
  color: var(--zacht);
  background: var(--nieuw-zacht);
}
th:first-child,
td:first-child {
  text-align: left;
}
td:first-child {
  font-weight: 500;
}
tbody tr:nth-child(even) {
  background: var(--zebra);
}
#jaren {
  font-size: 13px;
}
#jaren th,
#jaren td {
  padding: 7px 9px;
}
#jaren th {
  min-width: 5.5em;
  max-width: 8em;
}
#jaren tbody tr {
  cursor: pointer;
}
#jaren tbody tr:hover {
  background: var(--sel);
}
#jaren tbody tr.sel {
  background: var(--sel);
  box-shadow: inset 3px 0 0 var(--nieuw);
}
tr.blok th {
  text-align: left;
  background: var(--nieuw);
  color: var(--op-accent);
  padding: 9px 12px;
  font-size: 13px;
  letter-spacing: 0.02em;
}
tr.blok th:not(:first-child) {
  text-align: right;
}
tr.blok.sub th {
  background: var(--sel);
  color: var(--tekst);
  font-weight: 600;
}
tr.anders td {
  background: #fff1c7;
}
.zacht {
  color: var(--zacht);
  font-size: 12px;
}
td.wijzigbaar {
  cursor: cell;
}
td.wijzigbaar:hover {
  outline: 1px dashed var(--nieuw);
  outline-offset: -2px;
}
td.wijzigbaar input {
  width: 100%;
  min-width: 5em;
  text-align: right;
  padding: 2px 6px;
}
tr.anders td:first-child {
  box-shadow: inset 4px 0 0 #e0a100;
  font-weight: 650;
}
.scheid {
  border-left: 2px solid var(--lijn);
}
.n {
  color: var(--nieuw);
  font-weight: 650;
}
.pos {
  color: var(--goed);
  font-weight: 600;
}
.neg {
  color: var(--slecht);
  font-weight: 600;
}

/* ============================================================
   Grafieken en berekening
   ============================================================ */

.grafieken {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
  margin-top: 16px;
}
.grafieken h3 {
  font-size: 14px;
  margin: 14px 16px 0;
  color: var(--tekst);
}
.staaflegenda {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  padding: 0 16px 12px;
  font-size: 13px;
  color: var(--zacht);
}
.staaflegenda span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.staaflegenda i {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}
#grafiek,
#grafiek2 {
  position: relative;
}
.tip {
  position: absolute;
  pointer-events: none;
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 12.5px;
  box-shadow: 0 6px 20px rgba(15, 35, 45, 0.18);
  white-space: nowrap;
  z-index: 5;
}
.tip > b {
  display: block;
  margin-bottom: 4px;
}
.tip small {
  display: block;
  margin: 0 0 6px 16px;
  color: var(--zacht);
  font-size: 11.5px;
}
.tip small b {
  display: inline;
  margin: 0;
}
.tip span {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tip i {
  width: 10px;
  height: 3px;
  border-radius: 2px;
}
#grafiek,
#grafiek2 {
  padding: 10px 10px 4px;
}
#legenda,
#legenda2 {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 28px;
  margin-top: 10px;
  font-size: 14px;
}
#legenda span,
#legenda2 span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}
#legenda i {
  width: 26px;
  border-top: 3px solid;
}
svg text {
  fill: var(--zacht);
  font-size: 12px;
}
pre {
  background: var(--vlak);
  border: 1px solid var(--lijn);
  border-left: 4px solid var(--nieuw);
  border-radius: 10px;
  padding: 16px 18px;
  white-space: pre-wrap;
  font:
    13px/1.6 ui-monospace,
    SFMono-Regular,
    Menlo,
    Consolas,
    monospace;
  box-shadow: var(--schaduw);
}

@media (max-width: 700px) {
  body {
    padding: 18px 12px 36px;
  }
  h1 {
    font-size: 24px;
  }
  .werkbalk {
    align-items: stretch;
  }
}
/* ============================================================
   Banner: geen historische data geladen
   ============================================================ */

#databanner {
  background: #fdeceb;
  border: 1px solid #e9a7a3;
  border-left: 6px solid #c62828;
  color: #6b1a17;
  border-radius: 10px;
  padding: 12px 16px;
  margin-bottom: 16px;
  font-size: 14px;
}
#databanner b.t {
  display: block;
  font-size: 15.5px;
  color: #8f1d19;
  margin-bottom: 4px;
}
#databanner ol {
  margin: 6px 0 4px;
  padding-left: 22px;
}
#databanner code {
  background: #f9d3d0;
  padding: 1px 5px;
  border-radius: 4px;
}
#databanner a {
  color: #8f1d19;
  font-weight: 600;
}
#databanner button {
  margin-top: 6px;
  background: #fff;
  border-color: #e9a7a3;
  color: #8f1d19;
}

h4.tabelkop {
  margin: 16px 0 6px;
  font-size: 13px;
  font-weight: 650;
  color: var(--tekst);
}

/* Groepen met het invoerveld naast de tekst (zie NAAST_GROEPEN in config.js):
   de tekst staat links, alle velden staan onder elkaar in dezelfde rechterkolom. */
fieldset.groep.naast {
  --veldbreedte: 7rem;
  --veldhoogte: 37px; /* hoogte van een invoerveld: regels met een vinkje zijn even hoog */
}
fieldset.groep.naast .velden.stapel {
  gap: 8px;
}
fieldset.groep.naast .velden.stapel label {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--veldbreedte);
  align-items: center;
  column-gap: 12px;
  min-height: var(--veldhoogte);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--tekst);
}
fieldset.groep.naast .velden.stapel label input:not([type="checkbox"]) {
  width: 100%;
  text-align: right;
}
fieldset.groep.naast .velden.stapel label input[type="checkbox"] {
  order: 2;
  justify-self: start;
  margin: 0;
}

/* Belastingtarieven: ook hier staat de waarde naast de tekst. */

/* Eenmalige inleg: de ingevoerde bedragen staan naast elkaar (maximaal drie), daarna begint een nieuwe rij. */
#inleggen {
  display: grid;
  grid-template-columns: repeat(
    auto-fill,
    minmax(max(220px, calc((100% - 32px) / 3)), 1fr)
  );
  gap: 16px;
  margin-top: 10px;
}
#inleggen .eenrij {
  margin-top: 0;
}
.velden.stapel:empty {
  display: none;
}

#inlegToevoegen {
  margin-top: 14px;
}

/* Vraagtekenicoon met uitleg bij een invoerveld */
.lt {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
button.vraag {
  flex: none;
  width: 18px;
  height: 18px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid var(--nieuw);
  background: var(--nieuw-zacht);
  color: var(--nieuw);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}
button.vraag:hover {
  background: var(--nieuw);
  color: var(--op-accent);
}
.tipvak {
  position: fixed;
  z-index: 50;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--tekst);
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  font-weight: 400;
  box-shadow: 0 6px 20px rgba(15, 35, 45, 0.25);
}

/* Een groep met één enkele subgroep (zoals Kosten) niet over de hele breedte uitrekken. */
fieldset.groep.naast .subgroepen > .sub:only-child {
  max-width: 560px;
}

/* Subgroepen met eigen kolombreedtes (KOLOMBREEDTES in config.js), alleen als er genoeg ruimte is. */
@media (min-width: 1000px) {
  .subgroepen[style*="--kolommen"] {
    grid-template-columns: var(--kolommen);
  }
}

/* Eenmalige onttrekkingen: de kaartjes staan onder elkaar in de rechterkolom. */
#eenmalige {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 10px;
}
#eenmalige .eenrij {
  margin-top: 0;
}
#eenmaligToevoegen {
  margin-top: 14px;
}

/* Het vraagtekenicoon staat direct achter het laatste woord van de tekst, ook als de tekst over meer regels loopt. */
.lt {
  display: block;
}
.lt button.vraag {
  display: inline-block;
  vertical-align: middle;
  margin-left: 6px;
}

/* Kaartjes voor eenmalige inleg en onttrekking: het invoerveld staat rechts naast de tekst. */
.eenrij {
  --veldbreedte: 8.5rem;
  --veldhoogte: 37px;
}
.eenrij label {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--veldbreedte);
  align-items: center;
  column-gap: 12px;
  min-height: var(--veldhoogte);
  font-size: 13.5px;
  color: var(--tekst);
}
.eenrij label input {
  text-align: right;
}

/* Getalvelden overal zonder op- en neerpijltjes. */
input[type="number"] {
  appearance: textfield;
  -moz-appearance: textfield;
}
input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Toelichting onder de titel van een groep belastingtarieven. */
fieldset.groep > .uitleg {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--zacht);
}

/* ===== Maximale onttrekking bij een gewenste slagingskans ===== */
.maxrij {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  margin: 0.5rem 0 0.75rem;
}
.maxrij label {
  flex-direction: row;
  align-items: center;
  justify-content: flex-start;
  gap: 0.5rem;
  font-size: inherit;
}
.maxrij input {
  width: 5rem;
}

/* ===== Kolomkeuze in een raster, vergelijking exporteren, staat opslaan ===== */
#kolomlijst {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px 14px;
  margin: 4px 0 10px;
}
#kolomlijst label {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 5px;
  font-size: 13px;
  line-height: 1.3;
}
@media (max-width: 900px) {
  #kolomlijst {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
.reddittekst {
  width: 100%;
  box-sizing: border-box;
  font:
    12px/1.4 ui-monospace,
    Menlo,
    Consolas,
    monospace;
  margin-bottom: 10px;
}
.bestandskeuze {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
#jaren tr.puntjes td {
  text-align: center;
  font-size: 22px;
  line-height: 1;
  padding: 2px 0;
  color: var(--zacht);
}

#jaren tr.beginrij td {
  font-style: italic;
  color: var(--zacht);
  cursor: default;
}

/* Deze tabbladen zijn net zo breed als de andere, met twee of drie onderdelen naast elkaar. */
#tv,
#data,
#rendementen,
#staatTab {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 20px;
  align-items: start;
}
@media (max-width: 900px) {
  #tv,
  #data,
  #rendementen,
  #staatTab {
    grid-template-columns: minmax(0, 1fr);
  }
}
#rendementen > p,
#data > p {
  grid-column: 1 / -1;
}
#tv > fieldset,
#data > fieldset,
#rendementen > fieldset {
  min-width: 0;
  margin-top: 0;
}
/* Belastingtarieven: 2029 en VAB onder elkaar naast het huidige stelsel, daaronder de twee box 1-groepen. */
@media (min-width: 901px) {
  #tv > fieldset:nth-child(1) {
    grid-column: 1;
    grid-row: 1;
  }
  #tv > fieldset:nth-child(3) {
    grid-column: 1;
    grid-row: 2;
  }
  #tv > fieldset:nth-child(2) {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  #tv > fieldset:nth-child(4) {
    grid-column: 1;
    grid-row: 3;
  }
  #tv > fieldset:nth-child(5) {
    grid-column: 2;
    grid-row: 3;
  }
}
#staatTab > details {
  min-width: 0;
  margin-top: 24px;
}
#tarief fieldset.groep.naast {
  --veldbreedte: 6.5rem;
}
/* Tekst en invoerveld dicht bij elkaar: de tekst krijgt een vaste, smallere kolom. */
#tarief fieldset.groep.naast .velden.stapel label {
  grid-template-columns: minmax(0, 1fr) var(--veldbreedte);
  column-gap: 10px;
}

footer.disclaimer {
  margin: 40px auto 0;
  max-width: 900px;
  padding: 12px 16px;
  border: 1px solid var(--lijn);
  border-radius: 10px;
  background: var(--paneel, #fff);
  color: var(--tekst-zacht, #5b6b73);
  font-size: 13px;
  text-align: center;
}
details.disclaimerblok {
  border-left: 4px solid #b3261e;
  padding-left: 14px;
}
details.disclaimerblok p {
  margin: 8px 0;
}

label.vink {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-weight: 500;
}

.vgtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.vgtab {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  cursor: grab;
}
.vgtab label {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  gap: 4px;
  margin: 0;
}
.vgtab .pijl {
  cursor: pointer;
  font-size: 11px;
  color: var(--zacht);
  padding: 2px 3px;
}
.vgtab .pijl:hover {
  color: var(--nieuw);
}

/* Weergave van de scenario-tabbladen: simpel of uitgebreid. */
.weergaverij {
  display: flex;
  gap: 0;
  margin: -8px 0 18px;
}
.weergaverij[hidden] {
  display: none;
}
.weergaverij button {
  border-radius: 0;
}
.weergaverij button:first-child {
  border-radius: 8px 0 0 8px;
}
.weergaverij button:last-child {
  border-radius: 0 8px 8px 0;
  margin-left: -1px;
}
.weergaverij button.aan {
  background: var(--nieuw);
  border-color: var(--nieuw);
  color: #fff;
}
body.eenvoudig [data-uitgebreid],
body.eenvoudig #in > fieldset.groep:not(#eenvoudig) {
  display: none;
}

/* Simpele weergave: de grafiek links en het staafdiagram met het eindvermogen rechts, elk met een eigen kop. */
body.eenvoudig #sim {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 0 20px;
  align-items: start;
}
body.eenvoudig #sim > * {
  grid-column: 1 / -1;
}
body.eenvoudig #sim > #waardevak {
  grid-column: 1;
}
body.eenvoudig #sim > #spreidingvak {
  grid-column: 2;
}
body.eenvoudig #mcgrafieken > .w:first-child,
body.eenvoudig #mcgrafieken h3 {
  display: none;
}
@media (max-width: 900px) {
  body.eenvoudig #sim > #waardevak,
  body.eenvoudig #sim > #spreidingvak {
    grid-column: 1 / -1;
  }
}

/* Simpele weergave: de waardeontwikkeling blijft altijd open (geen pijltje, niet in te klappen). */
body.eenvoudig #waardevak > summary {
  cursor: default;
}
body.eenvoudig #waardevak > summary > .rand::before {
  content: none;
}

body.eenvoudig #sim > #waardevak,
body.eenvoudig #sim > #spreidingvak {
  align-self: stretch; /* beide blokken even hoog */
}

.alleen-eenvoudig {
  display: none;
}
body.eenvoudig .alleen-eenvoudig {
  display: block;
}

/* Alle "Trek nieuwe …"-knoppen hebben dezelfde vormgeving, ook buiten een blokkop. */
.trek {
  font:
    500 13px/1.3 Inter,
    system-ui,
    sans-serif;
  color: var(--nieuw);
  text-transform: none;
  letter-spacing: 0;
}

/* Simpele weergave: de cijfers bij de grafiek en het staafdiagram zijn iets groter. */
body.eenvoudig #sim .w svg text {
  font-size: 13px;
}

/* Kop met knop (Spreiding): geen regelafbreking, zodat titel, lijn en knop op dezelfde hoogte staan als bij de andere blokken. */
.vouw > .kaartrij {
  flex-wrap: nowrap;
}

/* Berekening van het aangeklikte jaar: een rij onder het jaar in de tabel. */
#jaren tr.berekeningsrij td {
  text-align: left;
  white-space: normal;
  background: var(--nieuw-zacht);
  padding: 10px 14px;
}
#jaren tr.berekeningsrij pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 12.5px;
  user-select: text;
  cursor: text;
}

/* Titel en hoofdtabs blijven bovenaan staan bij het scrollen. */
.vastekop {
  position: sticky;
  top: 0;
  z-index: 60;
  background: var(--bg);
  margin: -10px -20px 0;
  padding: 10px 20px 0;
}
.vastekop #hoofdtabs {
  margin-bottom: 0;
}
/* Historische data en Rendementen: de blokken naast elkaar zijn even hoog. */
#data,
#rendementen {
  align-items: stretch;
}
#data > fieldset,
#rendementen > fieldset {
  margin-bottom: 16px;
}
/* Invoerblokken kunnen worden ingeklapt door op de titel te klikken. */
#in > fieldset.groep legend {
  cursor: pointer;
  user-select: none;
}
#in > fieldset.groep legend::before {
  content: "▾ ";
}
#in > fieldset.groep.dicht legend::before {
  content: "▸ ";
}
#in > fieldset.groep.dicht > :not(legend) {
  display: none;
}
#in > fieldset.groep.dicht {
  padding-bottom: 4px;
}
.sub h5.subkop {
  margin: 18px 0 10px;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--lijn);
  font-size: 12.5px;
  font-weight: 650;
  color: var(--zacht);
}

/* De rij met scenario-tabbladen staat in de vaste kop en blijft dus ook bij het scrollen zichtbaar. */
.vastekop .tabrij {
  margin: 8px 0 10px;
}

/* Ruimte onder de vaste kop (voor alle tabbladen) en tussen de scenario-tabs en de weergaveknoppen. */
.vastekop {
  padding-bottom: 14px;
}
.vastekop .tabrij {
  margin: 8px 0 0;
}
.weergaverij {
  margin: 0 0 18px;
}

.vastekop {
  padding-bottom: 24px;
}
.weergaverij {
  margin: -14px 0 18px;
}

/* Scenario's: de weergaveknoppen staan met wat ruimte onder de tabs. Andere tabbladen: meer ruimte onder het menu. */
.vastekop {
  padding-bottom: 0;
}
.vastekop:has(#scenariorij[hidden]) {
  padding-bottom: 15px;
}
.vastekop .tabrij {
  margin-bottom: 0;
}
.weergaverij {
  margin: 6px 0 18px;
}

/* Kleinere paginatitel. */
.vastekop h1 {
  font-size: 22px;
}

/* Weergaveknoppen rechts in de balk met de scenario's. */
#scenariorij .weergaverij {
  margin: 0 0 0 auto;
  align-self: center;
  flex: none;
}
.vastekop {
  padding-bottom: 14px;
}

/* Velden die alleen in de uitgebreide weergave staan, ook als een andere regel het label zichtbaar maakt. */
body.eenvoudig label[data-uitgebreid] {
  display: none !important;
}

/* Simpele weergave: inleg en onttrekking per maand in een kleine tabel. */
.inlegtabel {
  width: 100%;
  border-collapse: collapse;
  margin: 4px 0 0;
}
.inlegtabel th,
.inlegtabel td {
  padding: 5px 6px 5px 0;
  text-align: left;
  font-size: 13px;
  font-weight: 500;
  vertical-align: middle;
}
.inlegtabel thead th {
  color: var(--zacht);
  font-size: 12px;
  font-weight: 600;
}
.inlegtabel tbody th {
  color: var(--tekst);
  font-size: 14px;
  white-space: normal;
}
.inlegtabel td input[type="number"] {
  width: 100%;
  min-width: 70px;
  text-align: right;
}
.inlegtabel th,
.inlegtabel td,
.inlegtabel thead th,
.inlegtabel tbody th {
  background: transparent;
  border: 0;
  position: static;
}
.inlegtabel thead th {
  padding-bottom: 2px;
}
.inlegtabel tbody th {
  width: 40%;
  line-height: 1.25;
}
.inlegtabel tr,
.inlegtabel tbody tr:nth-child(even) {
  background: transparent;
}

.inlegtabel td.jaarcel {
  width: 86px;
}
.inlegtabel td.jaarcel input {
  min-width: 0;
  padding-left: 8px;
  padding-right: 8px;
}
.inlegtabel td input::placeholder {
  color: var(--zacht);
  opacity: 0.75;
}
.inlegtabel tbody th {
  width: auto;
}

/* Rijen van de inlegtabel even hoog en op dezelfde hoogte als de velden in de blokken ernaast. */
.inlegtabel {
  border-collapse: separate;
  border-spacing: 0;
  margin: 0;
}
.inlegtabel th,
.inlegtabel td {
  height: 45px;
  padding: 3.5px 6px 3.5px 0;
}
.inlegtabel tbody th {
  white-space: nowrap;
  font-size: 13.5px;
}
.inlegtabel td:not(.jaarcel) input {
  min-width: 0;
}
.inlegtabel td.jaarcel {
  width: 78px;
}
.inlegtabel {
  margin-top: -4px;
}

.inlegtabel td.bedragcel {
  width: 104px;
}
.inlegtabel td.jaarcel {
  width: 64px;
}
.inlegtabel td.jaarcel input {
  padding-left: 6px;
  padding-right: 6px;
}

/* Totalen van de getoonde reeks: het blok blijft even breed, de tabel erin is smaller zodat tekst en getallen dicht bij elkaar staan. */
#tot {
  width: auto;
  min-width: 0;
}
#tot th,
#tot td {
  padding-right: 18px;
}
#tot {
  margin-left: auto;
  margin-right: auto;
}

/* Bedragvelden in de inlegtabel even breed als de velden in de blokken ernaast (112px). */
.inlegtabel td.bedragcel {
  width: 118px;
}
.inlegtabel td.bedragcel input {
  width: 112px;
  min-width: 112px;
  max-width: 112px;
}
.inlegtabel td:not(.jaarcel):has(input:not([type="checkbox"])) {
  width: 118px;
}
.inlegtabel td:not(.jaarcel) input:not([type="checkbox"]) {
  width: 112px;
  min-width: 112px;
  max-width: 112px;
}
.inlegtabel td.jaarcel {
  min-width: 64px;
}
.inlegtabel td.jaarcel input {
  min-width: 58px;
}
