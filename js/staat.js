// Copyright (c) 2026 AnotherBox3sim. MIT-licentie, zie het bestand LICENSE.
// Globale toestand van de app (wat de gebruiker nu ziet en invoert).
// Klassieke scripts (geen modules), zodat de tool ook werkt als je het HTML-bestand direct opent (file://).

let aflossingen = [];  // extra aflossingen van het getoonde tabblad: { jaar, bedrag, uit (uit spaargeld: "5000" of "100%") }
let inleggen = [];     // eenmalige inleg van het getoonde tabblad: { jaar, bedrag }

let eenmaligen = [];   // eenmalige onttrekkingen van het getoonde tabblad: { jaar, bedrag (tekst: "50000" of "25%") }

let onttrekStappen = { wmStappen: [], wjStappen: [] }; // onttrekking per maand en per jaar: de kolommen na de eerste, { jaar, bedrag } (zie STAPTABELLEN)

let zaad = 1;          // één zaad voor alle tabbladen; verandert bij "nieuwe rendementen"

let simulatieZaad = 1; // apart zaad voor de extra simulaties; verandert bij "nieuwe set simulaties"

let gekozenRij = -1;    // jaar waarvan de berekening getoond wordt

let invoer, uitkomst;

// Historische maandrendementen (decimalen), geladen via het tabblad "Historische data".
let datasets = []; // alle geladen datasets (zie data.js)
let datasetKeuze = 0; // plaats van de gekozen dataset
let maanden = []; // de maandrendementen van de gekozen dataset
let koersData = false; // true: de data zijn koersen na dividenduitkering; het dividend uit de instellingen wordt erbij opgeteld

let zichtbareKolommen = new Set(JAARKOLOMMEN.filter(k => k.standaard).map(k => k.id));

// Rekenresultaten worden bewaard zolang invoer, tarieven, rendementsreeks, simulatiezaad en data gelijk blijven.
const rekenCache = new Map();

let tabbladen, actief = 0, wisBevestigen = false;

// Klikken kiest een tabblad, twee keer snel klikken laat de naam wijzigen.
let laatsteKlik = { i: -1, tijd: 0 };

let laatsteTabblad = 0; // het laatst geopende simulatietabblad; het + kopieert dit tabblad

let gekozenStelsels = new Set(["2029"]);

let laatsteResultaten = [];

const legendaPerGrafiek = {}; // legenda-items per grafiek, voor de PNG-export

let autoMelding = ""; // uitleg als het databestand niet vanzelf geladen kon worden

let bronHandmatig = false; // true zodra je zelf een rendementsbron kiest; anders volgt de bron of er data is

let verdelingBewerkt = false; // true zodra je zelf een parameter van de verdeling hebt aangepast
