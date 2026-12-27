// Bedient een Firefox zonder venster (WebDriver BiDi), zonder extra bibliotheken. Gebruikt door schermtest.mjs.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wacht = ms => new Promise(klaar => setTimeout(klaar, ms));

export async function startFirefox() {
  const profiel = mkdtempSync(join(tmpdir(), "box3-test-")); // eigen, leeg profiel; wordt altijd weer opgeruimd
  const poort = 9000 + Math.floor(Math.random() * 900);
  const proces = spawn("firefox", ["--headless", "--no-remote", "--profile", profiel, "--remote-debugging-port", String(poort), "about:blank"],
    { env: { ...process.env, HOME: profiel }, stdio: ["ignore", "ignore", "pipe"] });
  process.on("exit", () => {
    try { proces.kill("SIGKILL"); } catch { /* al gestopt */ }
    for (let i = 0; i < 5; i++) try { rmSync(profiel, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); break; } catch { /* nog in gebruik */ }
  });
  ["SIGTERM", "SIGINT"].forEach(signaal => process.on(signaal, () => process.exit(1)));
  await new Promise((ok, mis) => {
    let uitvoer = "";
    proces.on("error", mis);
    proces.stderr.on("data", stuk => { uitvoer += stuk; if (/WebDriver BiDi listening/.test(uitvoer)) ok(); });
    setTimeout(() => mis(new Error("Firefox start niet: " + uitvoer)), 40000);
  });

  const lijn = new WebSocket(`ws://127.0.0.1:${poort}/session`);
  await new Promise((ok, mis) => { lijn.onopen = ok; lijn.onerror = () => mis(new Error("Geen verbinding met Firefox")); });
  let nummer = 0;
  const open = new Map(), fouten = [];
  lijn.onmessage = bericht => {
    const d = JSON.parse(bericht.data);
    if (d.id) { const [ok, mis] = open.get(d.id); open.delete(d.id); if (d.type === "error") mis(new Error(`${d.error}: ${d.message}`)); else ok(d.result); }
    else if (d.method === "log.entryAdded" && d.params.level === "error") fouten.push(d.params.text);
  };
  const opdracht = (method, params = {}) => new Promise((ok, mis) => { open.set(++nummer, [ok, mis]); lijn.send(JSON.stringify({ id: nummer, method, params })); });
  await opdracht("session.new", { capabilities: {} });
  await opdracht("session.subscribe", { events: ["log.entryAdded"] });
  const context = (await opdracht("browsingContext.getTree")).contexts[0].context;

  const js = async code => { // code is de inhoud van een (async) functie; de uitkomst moet als JSON te schrijven zijn
    const r = await opdracht("script.evaluate", { expression: `(async()=>JSON.stringify(await (async()=>{${code}})()))()`, target: { context }, awaitPromise: true });
    if (r.type === "exception") throw new Error(r.exceptionDetails.text);
    return r.result.value === undefined ? undefined : JSON.parse(r.result.value);
  };
  return {
    fouten, js,
    maat: async (width, height) => { await opdracht("browsingContext.setViewport", { context, viewport: { width, height } }); await wacht(400); },
    ga: url => opdracht("browsingContext.navigate", { context, url, wait: "complete" }),
    klaar: async () => { // wacht tot de simulaties zijn doorgerekend
      for (let i = 0; i < 240; i++) { await wacht(250); if (await js(`return !document.querySelector(".simbezig:not([hidden])")`)) return; }
      throw new Error("De simulaties zijn na een minuut nog niet klaar");
    },
    foto: async (bestand, helePagina = true) => {
      const r = await opdracht("browsingContext.captureScreenshot", { context, origin: helePagina ? "document" : "viewport" });
      writeFileSync(bestand, Buffer.from(r.data, "base64"));
    },
  };
}
