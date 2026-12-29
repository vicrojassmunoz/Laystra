// Capturas de la página web, con la app real y datos inventados: node web.mjs [texto del nombre]
// Antes: demo.py, un backend en :8010 con esa base y Expo web en :8082 (ver README).
// Guarda en capturas/web/{claro,oscuro}/ a 1170x2532. El guardado de un entreno se simula.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HELIUM = "C:/Users/victo/AppData/Local/imput/Helium/Application/chrome.exe";
const WEB = process.env.WEB ?? "http://localhost:8082";
const only = process.argv[2] ?? "";
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../capturas/web");

const text = (t) => (p) => p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
const label = (t) => (p) => p.getByLabel(t).first().click();
const field = (p, which) =>
  p.getByRole("textbox", { name: which === "kg" ? /^Peso, / : /^Repeticiones, / });
const reps = (i, v) => (p) => field(p, "reps").nth(i).fill(String(v));
const shift = (min) => (p) => p.evaluate((ms) => (window.__shift = ms), min * 60_000);
const down = (y) => async (p) => {
  await p.mouse.move(195, 600);
  await p.mouse.wheel(0, y);
};
const blur = (p) => p.evaluate(() => document.activeElement?.blur());
const start = text("Empezar sesión");
// Apunta el entreno entero, con el remo por encima del último día.
const train = async (p) => {
  const n = await field(p, "reps").count();
  for (let i = 0; i < 4; i++) await field(p, "kg").nth(i).fill("67,5");
  for (let i = 0; i < n; i++) {
    if (i === n - 1) await p.evaluate(() => (window.__shift = 54 * 60_000));
    await field(p, "reps").nth(i).fill(String([9, 9, 8, 8, 10, 10, 9, 9, 15, 15, 14, 12, 12, 11][i] ?? 10));
  }
};

const SHOTS = {
  inicio: [],
  "inicio-abajo": [down(3000)],
  sesion: [start, reps(0, 9), text("Bien"), shift(2), reps(1, 9), blur],
  cierre: [start, train, text("Guardar")],
  progreso: [text("Progreso")],
  ejercicio: [text("Progreso"), label(/^Press banca, /)],
  historial: [text("Historial")],
  escudos: [text("Historial"), down(620)],
  analisis: [text("Análisis")],
  carrera: [text("Análisis"), down(3000)],
  rutinas: [text("Rutinas")],
  agua: [text("Agua")],
  habitos: [text("Hábitos")],
  eventos: [text("Carrera de 10 km")],
};

const jobs = Object.entries(SHOTS)
  .filter(([n]) => n.includes(only))
  .flatMap(([n, steps]) => ["claro", "oscuro"].map((mode) => [n, steps, mode]));
const browser = await chromium.launch({ headless: true, executablePath: HELIUM });
let failed = 0;

async function shoot([n, steps, mode]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    colorScheme: mode === "claro" ? "light" : "dark",
  });
  const page = await context.newPage();
  try {
    await context.route((u) => u.port === "8010", (route) => {
      const req = route.request();
      if (["GET", "OPTIONS"].includes(req.method())) return route.continue();
      if (req.method() !== "POST" || new URL(req.url()).pathname !== "/workouts") return route.abort();
      const body = req.postDataJSON();
      const sets = body.sets.map((s, i) => ({ ...s, id: 90000 + i, workout_id: 9999 }));
      return route.fulfill({ status: 201, json: { ...body, id: 9999, sets }, headers: { "access-control-allow-origin": "*" } });
    });
    page.on("pageerror", (e) => console.log("ERROR DE PÁGINA", mode, n, e.message.split("\n")[0]));
    page.on("dialog", (d) => d.accept());
    await page.addInitScript(() => {
      const now = Date.now;
      window.__shift = 0;
      Date.now = () => now() + window.__shift;
    });
    page.setDefaultTimeout(12000);
    await page.goto(WEB, { waitUntil: "networkidle", timeout: 90000 });
    await page.getByText("Rutinas", { exact: true }).waitFor();
    for (const step of steps) {
      await step(page);
      await page.waitForTimeout(900);
    }
    await page.waitForTimeout(600);
    fs.mkdirSync(path.join(out, mode), { recursive: true });
    await page.screenshot({ path: path.join(out, mode, `${n}.png`) });
  } catch (error) {
    failed += 1;
    console.log("FALLO", mode, n, error.message.split("\n")[0]);
  }
  await context.close();
}

await Promise.all([0, 1, 2, 3].map(async () => {
  while (jobs.length) await shoot(jobs.shift());
}));
await browser.close();
console.log(failed ? `${failed} con fallo` : "Todo bien", "->", path.resolve(out));
process.exitCode = failed ? 1 : 0;
