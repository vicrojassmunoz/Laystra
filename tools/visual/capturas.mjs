// Archivo de capturas con fecha: node capturas.mjs <home|todas> [nombre]
// Guarda en capturas/AAAA-MM-DD-<nombre>/{claro,oscuro}/ a 1170x2532 (tamaño iPhone).
// No escribe en la base de datos: aborta todo lo que no sea lectura.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HELIUM = "C:/Users/victo/AppData/Local/imput/Helium/Application/chrome.exe";
const WEB = "http://localhost:8081";
const API = "http://127.0.0.1:8000";
const [what = "home", name = what] = process.argv.slice(2);

const now = new Date();
const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const today = iso(now);
const weekday = (now.getDay() + 6) % 7;
const dayOfWeek = (day) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - weekday + day));
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../capturas", `${today}-${name}`);

const get = async (p) => (await fetch(API + p)).json();
const [todayData, schedule, workouts, routines] = await Promise.all(
  [`/today?date=${today}`, "/schedule", "/workouts", "/routines"].map(get)
);
const push = routines.find((r) => /push/i.test(r.name)) ?? routines[0];
const pull = routines.find((r) => /pull/i.test(r.name)) ?? routines[0];

// Situaciones de ejemplo, simuladas solo en el navegador con tus rutinas.
const trained = (date, routine, id) => ({ ...workouts[0], date, routine_id: routine.id, id });
const week = weekday > 0 ? [trained(dayOfWeek(0), pull, 90)] : [];
const planned = {
  "/today": {
    ...todayData,
    routine_id: push.id,
    routine_name: push.name,
    exercises: push.exercises.map((e) => ({ ...e, exercise_name: "Ejercicio", unit: "kg" })),
  },
  "/schedule": schedule.map((e) => ({
    ...e,
    routine_id: e.day === weekday ? push.id : e.day === 4 ? pull.id : null,
  })),
  "/workouts": [...week, ...workouts],
};
const text = (t) => (p) => p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
const label = (t) => (p) => p.getByLabel(t).first().click();

const HOME = {
  "01-home-sin-plan": [{}, []],
  "02-home-preparado": [planned, []],
  "03-home-en-marcha": [
    {},
    [label(`Empezar ${pull.name}`), (p) => p.getByPlaceholder("reps").first().fill("8"), label(/back/i)],
  ],
  "04-home-hecho": [{ ...planned, "/workouts": [trained(today, push, 91), ...planned["/workouts"]] }, []],
  "05-home-filas": [{}, [(p) => p.getByText("Rutinas", { exact: true }).scrollIntoViewIfNeeded()]],
};
const REST = {
  "06-hoy": [{}, [text(/Ver el día|^\d+ entrenos?$/)]],
  "07-sesion": [{}, [label(`Empezar ${pull.name}`)]],
  "08-agua": [{}, [text("Agua")]],
  "09-historial": [{}, [text("Historial")]],
  "10-rutinas": [{}, [text("Rutinas")]],
  "11-progreso": [{}, [text("Progreso")]],
  "12-analisis": [{}, [text("Análisis")]],
  "13-semana": [{}, [label("Tu semana")]],
  "14-eventos": [{}, [text("Eventos")]],
  "15-habitos": [{}, [text("Hábitos")]],
  "16-perfil": [{}, [text("Perfil")]],
};

const shots = what === "todas" ? { ...HOME, ...REST } : HOME;
const jobs = Object.entries(shots).flatMap(([n, s]) => ["claro", "oscuro"].map((mode) => [n, s, mode]));
const browser = await chromium.launch({ headless: true, executablePath: HELIUM });
let failed = 0;

async function shoot([n, [mock, steps], mode]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    colorScheme: mode === "claro" ? "light" : "dark",
  });
  try {
    // Sea cual sea la IP de mobile/.env, todo va al backend de este PC.
    await context.route((u) => u.port === "8000", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (!["GET", "OPTIONS"].includes(req.method())) return route.abort();
      if (req.method() === "GET" && mock[url.pathname]) {
        return route.fulfill({ json: mock[url.pathname], headers: { "access-control-allow-origin": "*" } });
      }
      const response = await route.fetch({ url: API + url.pathname + url.search }).catch(() => null);
      return (response ? route.fulfill({ response }) : route.abort()).catch(() => {});
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(WEB, { waitUntil: "networkidle", timeout: 60000 });
    await page.getByText("Rutinas", { exact: true }).waitFor();
    for (const step of steps) {
      await step(page);
      await page.waitForTimeout(1300);
    }
    await page.waitForTimeout(500);
    fs.mkdirSync(path.join(out, mode), { recursive: true });
    await page.screenshot({ path: path.join(out, mode, `${n}.png`) });
  } catch (error) {
    failed += 1;
    console.log("FALLO", mode, n, error.message.split("\n")[0]);
  }
  await context.close();
}

await Promise.all(
  [0, 1, 2].map(async () => {
    while (jobs.length) await shoot(jobs.shift());
  })
);
await browser.close();
console.log(failed ? `${failed} con fallo` : "Todo bien", "->", path.resolve(out));
process.exitCode = failed ? 1 : 0;
