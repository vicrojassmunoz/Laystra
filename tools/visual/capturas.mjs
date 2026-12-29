// Archivo de capturas con fecha: node capturas.mjs <home|todas|texto del nombre> [nombre]
// Guarda en capturas/AAAA-MM-DD-<nombre>/{claro,oscuro}/ a 1170x2532 (tamaño iPhone).
// ANCHO=320 prueba otro ancho de pantalla.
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
const daysAgo = (n) => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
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

// Los campos de una serie se buscan por su etiqueta: su texto gris es la sugerencia.
const FIELDS = { kg: /^Peso, /, reps: /^Repeticiones, / };
const field = (p, which) => p.getByRole("textbox", { name: FIELDS[which] });
const fill = (which, values) => async (p) => {
  for (const [i, v] of values.entries()) await field(p, which).nth(i).fill(v);
};
const down = (y) => async (p) => {
  await p.mouse.move(195, 600);
  await p.mouse.wheel(0, y);
};
// Rellena una sesión entera como si durase 52 minutos y la completa.
const train = async (p) => {
  const weights = field(p, "kg");
  for (let i = 0; i < (await weights.count()); i++) await weights.nth(i).fill("20");
  const reps = field(p, "reps");
  const n = await reps.count();
  for (let i = 0; i < n; i++) {
    if (i === n - 1) await p.evaluate(() => (window.__shift = 52 * 60_000));
    await reps.nth(i).fill(String(12 - (i % 3)));
  }
};
const previous = {
  "/workouts": [{ ...trained(dayOfWeek(-7), pull, 80), sets: workouts[0].sets.slice(0, 14) }, ...workouts],
};
const history = {
  "/workouts": [trained(today, push, 91), ...week, ...workouts],
};
// Tres meses entrenando lunes, martes, jueves y viernes, con los pesos subiendo.
const steady = Array.from({ length: 80 }, (_, n) => n)
  .filter((n) => [0, 1, 3, 4].includes((((weekday - n) % 7) + 7) % 7) && n % 11 !== 5)
  .map((n) => ({
    ...trained(daysAgo(n), n % 2 ? pull : push, 200 + n),
    duration_seconds: 3400 + n * 7,
    sets: workouts[0].sets.map((s, i) => ({ ...s, is_warmup: i === 5, reps: s.reps - ((n + i) % 4), weight: s.unit === "bw" ? s.weight : s.weight - Math.floor((n + 1) / 14) * 0.5 })),
  }));
const exercises = await get("/exercises");
// Un ejercicio de cada músculo, para ver el buscador completo.
const allMuscles = [{ ...workouts[0], sets: [...new Map(exercises.map((e) => [e.muscle_group_primary, e])).values()].map((e, i) => ({ ...workouts[0].sets[0], id: i, exercise_id: e.id, unit: "kg", weight: 20, is_warmup: false, is_drop: false })) }];
const curl = exercises.find((e) => e.name === "Curl martillo");
// Un entreno libre de empuje con dropsets: [ejercicio, peso, reps, ¿bajada?].
const freeSets = [
  ["Press banca", 60, 10], ["Press banca", 60, 9],
  ["Press inclinado unilateral", 40, 8], ["Press inclinado unilateral", 25, 8, true], ["Press inclinado unilateral", 14, 8, true],
  ["Press inclinado unilateral", 40, 7], ["Press inclinado unilateral", 25, 5, true], ["Press inclinado unilateral", 14, 6, true],
  ["Elevaciones laterales", 12, 12], ["Elevaciones laterales", 12, 11],
  ["Triceps sobre cabeza", 20, 12], ["Triceps sobre cabeza", 20, 10],
].map(([name, weight, reps, is_drop = false], i) => ({
  id: i + 1, workout_id: 92, exercise_id: exercises.find((e) => e.name === name).id,
  weight, reps, order: i, unit: "kg", superset_group: null, rest_seconds: null, is_warmup: false, is_drop,
}));
const free = {
  "/workouts": [{ id: 92, date: today, routine_id: null, notes: null, duration_seconds: 3120, sets: freeSets }, ...week, ...workouts],
};
const lastWeek = {
  "/workouts": [{ ...free["/workouts"][0], date: daysAgo(7), sets: freeSets.map((s) => ({ ...s, effort: s.is_drop ? null : 4 })) }],
};
const nth = (which, i, v) => (p) => field(p, which).nth(i).fill(v);
const firstText = (t) => (p) => p.getByText(t, { exact: true }).first().click();
const dropset = [
  label("Empezar entreno libre"), text("Press inclinado unilateral"), text("Elevaciones laterales"), text("Listo (2)"),
  text("Sin objetivo"), text("Sin objetivo"),
  nth("kg", 0, "40"), nth("reps", 0, "8"), firstText("Añadir bajada"), nth("kg", 1, "25"), nth("reps", 1, "8"),
  firstText("Añadir bajada"), nth("kg", 2, "14"), nth("reps", 2, "8"), firstText("Añadir serie"), nth("reps", 3, "7"),
];
// La hoja del objetivo: "15, 12, 10 y 8".
const goal = (i, v) => (p) => p.getByLabel(`Reps que buscas en la serie ${i}`).fill(v);
const goalReps = [label("4 series"), goal(1, "15"), goal(2, "12"), goal(3, "10"), goal(4, "8")];
const busyMonths = {
  "/workouts": [...steady, { ...steady[0], id: 199, routine_id: null }],
  [`/exercises/${curl.id}/progress`]: {
    exercise_id: curl.id,
    exercise_name: curl.name,
    points: steady
      .map((w) => {
        const sets = w.sets.filter((s) => s.exercise_id === curl.id);
        return { date: w.date, workout_id: w.id, unit: "kg", best_weight: Math.max(...sets.map((s) => s.weight)), total_reps: sets.reduce((n, s) => n + s.reps, 0) };
      })
      .reverse(),
  },
};
const summary = await get(`/analytics/summary?date=${today}`);
const analytics = {
  "/analytics/summary": {
    ...summary,
    week_tonnage: 13740,
    weekly_tonnage: [9200, 10100, 0, 11800, 12100, 10900, 12600, 13740].map((tonnage, i) => ({
      start: daysAgo((7 - i) * 7 + 6),
      end: daysAgo((7 - i) * 7),
      tonnage,
      workouts: i === 2 ? 0 : 2,
    })),
    volume_by_muscle: summary.volume_by_muscle.map((m, i) => ({ ...m, tonnage: [3100, 5200, 1900, 1400, 1100, 0, 0, 0][i] ?? 0 })),
    days_since_trained: summary.days_since_trained.map((m, i) => ({ ...m, days_since_trained: [1, 0, 1, 0, 1, 9, null, null][i] ?? null })),
    recent_prs: [
      { exercise_id: 1, exercise_name: "Dominadas", date: today, weight: 70, unit: "bw", reps: 9, is_weight_pr: false, is_volume_pr: true },
      { exercise_id: 2, exercise_name: "Curl martillo", date: dayOfWeek(0), weight: 14, unit: "kg", reps: 8, is_weight_pr: true, is_volume_pr: true },
    ],
  },
};

// Una semana de agua, con hoy a medias.
const habitsToday = await get(`/habits/today?date=${today}`);
const drinking = {
  "/water": {
    date: today,
    goal_ml: 3000,
    total_ml: 1750,
    entries: [
      { id: 1, date: today, ml: 1000, container_name: "Botella grande" },
      { id: 2, date: today, ml: 750, container_name: null },
    ],
  },
  "/steps": [{ date: today, steps: 5200 }],
  "/water/history": [1750, 3000, 2250, 0, 2750, 3250, 1500].map((total_ml, i) => ({ date: daysAgo(i), total_ml })),
  "/habits/today": habitsToday.map((h) => (h.habit.kind === "water" ? { ...h, progress: 1750, target: 3000 } : h.habit.kind === "steps" ? { ...h, progress: 5200, target: 8000 } : h)),
};
const events = [
  ["Media maratón de Salamanca", 12, null], ["Vuelta al gimnasio con Marta", 40, null], ["Peso corporal", 96, 75],
  ["Revisión del fisio", -3, null], ["Aprender el pino", null, null], ["10 km del barrio", -40, null, true], ["Primera dominada", null, null, true],
].map(([text, inDays, target_value, done = false], i) => ({ id: i + 1, text, target_value, target_date: inDays === null ? null : daysAgo(-inDays), done }));
const HOME = {
  "01-home-sin-plan": [{}, []],
  "02-home-preparado": [planned, []],
  "03-home-en-marcha": [
    {},
    [label(`Empezar ${pull.name}`), (p) => field(p, "reps").first().fill("8"), label(/back/i)],
  ],
  "04-home-hecho": [{ ...planned, "/workouts": [trained(today, push, 91), ...planned["/workouts"]] }, []],
  "05-home-filas": [{}, [(p) => p.getByText("Progreso", { exact: true }).scrollIntoViewIfNeeded()]],
  "05b-home-dia": [planned, [label("jueves, sin entreno")]],
};
// La Home con cada figura elegida a mano, y una semana con varias.
const withFigures = (first, second) => ({
  ...planned,
  "/routines": routines.map((r) => ({ ...r, figure: r.id === push.id ? first : r.id === pull.id ? second : r.figure })),
});
const FIGURES = {
  "30-figura-aquiles": [withFigures("aquiles", "ayax"), []],
  "31-figura-ayax": [withFigures("ayax", "aquiles"), []],
  "32-figura-hermes": [withFigures("hermes", "nike"), []],
  "33-figura-nike": [withFigures("nike", "hermes"), []],
};
const shift = (minutes) => (p) => p.evaluate((ms) => (window.__shift = ms), minutes * 60_000);
const barra = [...dropset.slice(0, 8), firstText("Añadir serie")];
const REST = {
  "06-hoy": [planned, [label(/Abrir el día/)]],
  "07-hoy-hecho": [history, [label(/Abrir el día/), text("Ver ejercicios")]],
  "08-sesion": [{}, [label(`Empezar ${pull.name}`)]],
  "09-sesion-en-marcha": [{}, [label(`Empezar ${pull.name}`), fill("reps", ["9", "8"])]],
  "10-sesion-super-serie": [{}, [label(`Empezar ${pull.name}`), fill("reps", ["9"]), down(520)]],
  "11-sesion-elegir": [{}, [label("Empezar entreno libre")]],
  "11f-elegir-musculo": [{}, [label("Empezar entreno libre"), label(/^Espalda, /)]],
  "11g-elegir-buscar": [{}, [label("Empezar entreno libre"), (p) => p.getByLabel("Buscar ejercicio").fill("curl")]],
  "11h-elegir-final": [{}, [label("Empezar entreno libre"), label(/^Bíceps, /), text("Nuevo ejercicio")]],
  // La barra en sus casos difíciles: nombre largo y más de una hora, descanso acabado, pausa y todo hecho.
  "09c-barra-larga": [{}, [...barra, shift(75), nth("reps", 1, "8")]],
  "09d-barra-acabado": [{}, [...barra, shift(75)]],
  "09e-barra-pausa": [{}, [...barra, shift(75), nth("reps", 1, "8"), label("Pausar sesión")]],
  "09f-barra-hecho": [{}, [...barra, train]],
  "09g-barra-saltado": [{}, [...barra, text("Saltar")]],
  "09b-sesion-descanso": [{}, [label(`Empezar ${pull.name}`), fill("reps", ["9"]), text("Descanso")]],
  "11b-sesion-opciones": [{}, [label(`Empezar ${pull.name}`), label("Opciones de Dominadas")]],
  "11c-sesion-final": [{}, [label(`Empezar ${pull.name}`), fill("reps", ["9", "8"]), down(6000)]],
  "11d-cierre": [previous, [label(`Empezar ${pull.name}`), train, text("Guardar")]],
  "anfora-home": [drinking, [(p) => p.getByText("Agua", { exact: true }).scrollIntoViewIfNeeded()]],
  "anfora-agua": [drinking, [text("Agua")]],
  "anfora-agua-abajo": [drinking, [text("Agua"), down(900)]],
  "anfora-hoy": [{ ...planned, ...drinking }, [label(/Abrir el día/), down(3000)]],
  // En Home los pasos piden podómetro: en la web no salen.
  "pasos-habitos": [drinking, [text("Hábitos")]],
  "pasos-meta": [{ ...drinking, "/steps": [{ date: today, steps: 12480 }], "/habits/today": drinking["/habits/today"].map((h) => (h.habit.kind === "steps" ? { ...h, progress: 12480, done: true } : h)) }, [text("Hábitos")]],
  "pasos-meta-home": [{ ...drinking, "/steps": [{ date: today, steps: 12480 }] }, [down(600)]],
  "pasos-home": [drinking, [down(600)]],
  "descanso-semana": [planned, [label("Planificar la semana")]],
  "descanso-hoy": [{ ...drinking, "/today": { ...todayData, routine_id: null, routine_name: null, exercises: [] } }, [label(/Abrir el día/)]],
  "descanso-hoy-hecho": [{ ...history, ...drinking }, [label(/Abrir el día/), text("Ver ejercicios")]],
  "descanso-home": [planned, []],
  "anfora-habitos": [drinking, [text("Hábitos")]],
  "dropset-sesion": [{}, dropset],
  "dropset-cierre": [{}, [...dropset, nth("kg", 6, "12"), (p) => p.evaluate(() => (window.__shift = 52 * 60_000)), nth("reps", 6, "12"), text("Guardar"), text("Ahora no")]],
  // El esfuerzo guardado viaja: se elige en la primera y se pregunta en la segunda.
  "esfuerzo-sesion": [{}, [...dropset.slice(0, 8), text("Dura"), ...dropset.slice(8)]],
  "esfuerzo-guardado": [
    { "/workouts": [{ ...free["/workouts"][0], sets: freeSets.map((s, i) => ({ ...s, effort: s.is_drop || i === 1 ? null : 1 + (i % 5) })) }] },
    [text("Historial"), text("Editar"), down(-3000)],
  ],
  // La semana pasada hubo un empuje con esfuerzo apuntado: hoy hay sugerencias.
  "sugerencia-inicio": [lastWeek, dropset.slice(0, 6)],
  "sugerencia-siguiente": [lastWeek, [...dropset.slice(0, 6), nth("reps", 0, "7"), text("Al límite"), firstText("Añadir serie")]],
  "sugerencia-otro-peso": [lastWeek, [...dropset.slice(0, 6), nth("kg", 0, "30")]],
  "sugerencia-super-serie": [previous, [label(`Empezar ${pull.name}`), down(520)]],
  "plan-preguntar": [lastWeek, [...dropset.slice(0, 4), ...goalReps]],
  "plan-reps": [lastWeek, [...dropset.slice(0, 4), ...goalReps, text("Listo"), text("Sin objetivo")]],
  "plan-reps-seguir": [lastWeek, [...dropset.slice(0, 4), ...goalReps, text("Listo"), text("Sin objetivo"), nth("reps", 0, "13"), text("Al límite"), down(150)]],
  "plan-dropset": [lastWeek, [...dropset.slice(0, 4), goal(1, "8"), label("2 bajadas"), text("Listo"), text("Sin objetivo")]],
  "plan-dropset-hecho": [lastWeek, [...dropset.slice(0, 4), goal(1, "8"), label("2 bajadas"), text("Listo"), text("Sin objetivo"), nth("reps", 0, "8"), nth("reps", 1, "8"), nth("reps", 2, "7"), down(150)]],
  "plan-anadir": [lastWeek, [...dropset.slice(0, 6), nth("reps", 0, "8"), text("Añadir ejercicio"), text("Triceps sobre cabeza"), goal(1, "12"), goal(2, "10"), text("Listo"), down(6000)]],
  "plan-nuevo": [{}, [...dropset.slice(0, 4), goal(1, "8")]],
  "plan-menu": [lastWeek, [...dropset.slice(0, 4), ...goalReps, text("Listo"), text("Sin objetivo"), label(/^Opciones de Press/)]],
  "sugerencia-objetivo": [{}, [label("Perfil"), (p) => p.getByText("Fuerza", { exact: true }).scrollIntoViewIfNeeded(), text("Hipertrofia"), down(200)]],
  "dropset-home": [free, []],
  "dropset-hoy": [free, [label(/Abrir el día/), text("Ver ejercicios")]],
  "dropset-historial": [free, [text("Historial")]],
  "dropset-historial-series": [free, [text("Historial"), down(700)]],
  "dropset-historial-editar": [free, [text("Historial"), text("Editar"), down(450)]],
  "12-agua": [{}, [text("Agua")]],
  "13-agua-ajustar": [{}, [text("Agua"), text("Ajustar")]],
  "historial-lleno": [busyMonths, [text("Historial")]],
  "historial-dia": [busyMonths, [text("Historial"), label(/^mar 1 dic/)]],
  "historial-mes": [busyMonths, [text("Historial"), label("Mes anterior con entrenos")]],
  "historial-abajo": [busyMonths, [text("Historial"), down(330)]],
  "historial-fondo": [busyMonths, [text("Historial"), label(/^vie 11 dic/), down(3000)]],
  "historial-record": [busyMonths, [text("Historial"), label(/^vie 11 dic/), down(620)]],
  "progreso-toque": [busyMonths, [text("Progreso"), text("Curl martillo"), label(/^mar 15 dic/)]],
  "progreso-abajo": [busyMonths, [text("Progreso"), text("Curl martillo"), down(420)]],
  "progreso-lleno": [busyMonths, [text("Progreso")]],
  "progreso-musculo": [busyMonths, [text("Progreso"), down(330), label(/^Bíceps, /)]],
  "progreso-buscar": [busyMonths, [text("Progreso"), (p) => p.getByLabel("Buscar ejercicio").click(), (p) => p.keyboard.type("remo")]],
  "progreso-buscar-nada": [busyMonths, [text("Progreso"), (p) => p.getByLabel("Buscar ejercicio").click(), (p) => p.keyboard.type("zzzz")]],
  "progreso-volver": [busyMonths, [text("Progreso"), label(/^Bíceps, /), label(/^Curl martillo, /), text("Todos")]],
  "progreso-todos": [{ "/workouts": allMuscles }, [text("Progreso"), down(330)]],
  "progreso-lista": [busyMonths, [text("Progreso"), down(560)]],
  "progreso-pie": [busyMonths, [text("Progreso"), down(6000)]],
  "progreso-sube": [busyMonths, [text("Progreso"), text("Curl martillo")]],
  "14-historial": [history, [text("Historial")]],
  "15-historial-abierto": [history, [text("Historial"), down(500)]],
  "16-historial-editar": [history, [text("Historial"), text("Editar")]],
  "17-rutinas": [{}, [text("Rutinas")]],
  "17b-rutinas-nueva": [{}, [text("Rutinas"), text("Nueva rutina")]],
  "18-rutinas-abierta": [{}, [text("Rutinas"), text(pull.name)]],
  "19-rutinas-editar": [{}, [text("Rutinas"), text(pull.name), text("Editar"), down(3000)]],
  "19b-rutinas-figura": [
    {},
    [text("Rutinas"), text(pull.name), text("Editar"), label("Cástor"), (p) => p.getByText("Figura", { exact: true }).scrollIntoViewIfNeeded()],
  ],
  // Una rutina por figura, para ver el friso entero.
  "17c-rutinas-todas": [{ "/routines": ["heracles", "atenea", "aquiles", "ayax"].map((figure, i) => ({ ...push, id: 50 + i, name: ["Tirón", "Empuje", "Fuerza", "Torso"][i], figure })) }, [text("Rutinas")]],
  "17d-rutinas-todas": [{ "/routines": ["hermes", "nike", "corredor", "castor"].map((figure, i) => ({ ...push, id: 60 + i, name: ["Pierna y cardio", "Competición", "Carrera", "Todo el cuerpo"][i], figure })) }, [text("Rutinas")]],
  "20-progreso": [{}, [text("Progreso")]],
  "21-progreso-ejercicio": [{}, [text("Progreso"), text("Dominadas")]],
  "22-analisis": [analytics, [text("Análisis")]],
  "23-analisis-abajo": [analytics, [text("Análisis"), down(700)]],
  "23b-analisis-final": [analytics, [text("Análisis"), down(3000)]],
  "23c-analisis-musculo": [analytics, [text("Análisis"), text("Espalda")]],
  "24-semana": [planned, [label("Planificar la semana")]],
  "25-semana-elegir": [planned, [label("Planificar la semana"), text("Jueves")]],
  "26-eventos": [{}, [text("Eventos")]],
  "26b-eventos-llenos": [{ "/goals": events }, [text("Media maratón de Salamanca")]],
  "26c-eventos-abajo": [{ "/goals": events }, [text("Media maratón de Salamanca"), down(3000)]],
  "26d-eventos-editar": [{ "/goals": events }, [text("Media maratón de Salamanca"), text("Editar")]],
  "27-eventos-nuevo": [{}, [text("Eventos"), text("Nuevo evento")]],
  "28-habitos": [{}, [text("Hábitos")]],
  "28b-habitos-nuevo": [{}, [text("Hábitos"), text("Nuevo hábito")]],
  "29-perfil": [{}, [label("Perfil")]],
  "30-perfil-abajo": [{}, [label("Perfil"), down(700)]],
  "30b-perfil-medio": [{}, [label("Perfil"), down(1150)]],
  "30c-perfil-final": [{}, [label("Perfil"), down(6000)]],
  "31-perfil-medicion": [{}, [label("Perfil"), text("Nueva medición")]],
};

const all = { ...HOME, ...REST, ...FIGURES };
const shots =
  what === "todas"
    ? all
    : what === "home"
      ? HOME
      : Object.fromEntries(Object.entries(all).filter(([n]) => n.includes(what)));
const jobs = Object.entries(shots).flatMap(([n, s]) => ["claro", "oscuro"].map((mode) => [n, s, mode]));
const browser = await chromium.launch({ headless: true, executablePath: HELIUM });
let failed = 0;

async function shoot([n, [mock, steps], mode]) {
  const context = await browser.newContext({
    viewport: { width: Number(process.env.ANCHO ?? 390), height: 844 },
    deviceScaleFactor: 3,
    colorScheme: mode === "claro" ? "light" : "dark",
  });
  try {
    // Sea cual sea la IP de mobile/.env, todo va al backend de este PC.
    await context.route((u) => u.port === "8000", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      // El guardado de un entreno se simula: no llega al backend.
      if (req.method() === "POST" && url.pathname === "/workouts") {
        const body = req.postDataJSON();
        const sets = body.sets.map((s, i) => ({ ...s, id: i + 1, workout_id: 999 }));
        return route.fulfill({ status: 201, json: { ...body, id: 999, sets }, headers: { "access-control-allow-origin": "*" } });
      }
      if (!["GET", "OPTIONS"].includes(req.method())) return route.abort();
      if (req.method() === "GET" && mock[url.pathname]) {
        return route.fulfill({ json: mock[url.pathname], headers: { "access-control-allow-origin": "*" } });
      }
      const response = await route.fetch({ url: API + url.pathname + url.search }).catch(() => null);
      return (response ? route.fulfill({ response }) : route.abort()).catch(() => {});
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log("ERROR DE PÁGINA", mode, n, e.message.split("\n")[0]));
    page.on("dialog", (d) => d.accept());
    await page.addInitScript(() => {
      const now = Date.now;
      window.__shift = 0;
      Date.now = () => now() + window.__shift;
    });
    page.setDefaultTimeout(15000);
    await page.goto(WEB, { waitUntil: "networkidle", timeout: 60000 });
    await page.getByText("Rutinas", { exact: true }).waitFor();
    for (const step of steps) {
      await step(page);
      await page.waitForTimeout(1300);
    }
    await page.waitForTimeout(500);
    fs.mkdirSync(path.join(out, mode), { recursive: true });
    const overflow = await page.evaluate(
      () => [...document.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && e.getBoundingClientRect().width).length
    );
    if (overflow) console.log("DESBORDA", mode, n, overflow);
    await page.screenshot({ path: path.join(out, mode, `${n}.png`) });
  } catch (error) {
    failed += 1;
    console.log("FALLO", mode, n, error.message.split("\n")[0]);
  }
  await context.close();
}

await Promise.all(
  [0, 1, 2, 3].map(async () => {
    while (jobs.length) await shoot(jobs.shift());
  })
);
await browser.close();
console.log(failed ? `${failed} con fallo` : "Todo bien", "->", path.resolve(out));
process.exitCode = failed ? 1 : 0;
