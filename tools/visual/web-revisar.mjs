// Revisa web/ en varios anchos y modos: node web-revisar.mjs <carpeta>. También crea compartir.jpg (vista previa del enlace).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const HELIUM = "C:/Users/victo/AppData/Local/imput/Helium/Application/chrome.exe";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../web/public");
const out = process.argv[2];
if (!out) throw new Error("Falta la carpeta de salida");
fs.mkdirSync(out, { recursive: true });
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  let file = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (file.endsWith(path.sep)) file += "index.html";
  if (!file.startsWith(root) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "text/plain" }).end(fs.readFileSync(file));
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const url = `http://127.0.0.1:${server.address().port}/laystra/`;
const browser = await chromium.launch({ headless: true, executablePath: HELIUM });
let bad = 0;
const fail = (...m) => { bad += 1; console.log("MAL", ...m); };

async function review(width, mode) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: mode === "claro" ? "light" : "dark" });
  page.on("pageerror", (e) => fail(width, mode, e.message));
  page.on("response", (r) => r.status() >= 400 && !r.url().includes("favicon.ico") && fail(width, mode, r.status(), r.url()));
  await page.goto(url, { waitUntil: "networkidle" });
  // Carga lo diferido y comprueba que nada se sale ni falta.
  await page.evaluate(async () => {
    document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
    await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
    await document.fonts.ready;
  });
  const info = await page.evaluate(() => ({
    wide: document.documentElement.scrollWidth - innerWidth,
    spill: [...document.querySelectorAll("body *")].filter((e) => !e.closest(".tira, .par") && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className || e.tagName),
    broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src),
    blocks: document.querySelectorAll("main > section").length === 6 && [...document.querySelectorAll(".par")].every((p) => p.children.length === 2 && p.querySelectorAll(".captura").length === 2),
    theme: document.documentElement.dataset.tema,
    fonts: ["900 20px Piazzolla", "500 20px Sofia", "700 20px Sofia"].filter((f) => !document.fonts.check(f)),
  }));
  if (!info.blocks || info.wide > 0 || info.spill.length || info.broken.length || info.fonts.length || info.theme !== mode) fail(width, mode, JSON.stringify(info));
  await page.screenshot({ path: path.join(out, `${width}-${mode}.png`), fullPage: true });
  // Los dos controles.
  const back = page.getByRole("button", { name: /^Espalda/ });
  const piece = page.locator('.pieza[data-musculo="espalda"]');
  await back.click();
  if (!(await piece.getAttribute("class")).includes("elegido")) fail("músculo no se enciende");
  await page.waitForTimeout(300);
  await page.locator(".analisis").screenshot({ path: path.join(out, `${width}-${mode}-musculo.png`) });
  await back.click();
  if ((await piece.getAttribute("class")).includes("elegido")) fail("músculo no se apaga");
  const other = mode === "claro" ? "Oscuro" : "Claro";
  await page.getByRole("button", { name: other, exact: true }).click();
  if (!(await page.locator(`.alzada .en-${other.toLowerCase()}`).isVisible())) fail("no cambia de modo");
  await page.close();
}

async function card() {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(url);
  await page.setContent(`<base href="${url}"><link rel="stylesheet" href="estilo.css"><style>
    body{width:1200px;height:630px;overflow:hidden;background:var(--oro);color:var(--tinta);position:relative}
    h1{position:absolute;left:64px;top:96px;font-size:150px}p{position:absolute;left:70px;top:268px;font-size:36px;line-height:1.3;width:440px}
    img{position:absolute;right:0;bottom:84px;width:640px;right:-40px}.cenefa{position:absolute;left:0;right:0;bottom:0}</style>
    <img src="figuras/escena-atenea.webp"><h1>Laystra</h1><p>Mi app para entrenar</p><div class="cenefa palmetas"></div>`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, "laystra/compartir.jpg"), type: "jpeg", quality: 88 });
  await page.close();
}

await card();
await Promise.all([[1440, "oscuro"], [1440, "claro"], [900, "oscuro"], [390, "claro"], [390, "oscuro"], [320, "claro"]].map((a) => review(...a)));
await browser.close();
server.close();
console.log(bad ? `${bad} problemas` : "Todo bien");
process.exitCode = bad ? 1 : 0;
