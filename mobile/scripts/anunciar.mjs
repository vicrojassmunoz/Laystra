// npm run anunciar — dice al backend de producción cuál es el último build de iOS
// terminado, para que la app lo ofrezca en Perfil > Buscar actualizaciones.
// Lo escribe en el volumen de Docker: el id del build no pasa por el repo público.
import { execFileSync, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const mobile = fileURLToPath(new URL("..", import.meta.url));
const backend = fileURLToPath(new URL("../../backend", import.meta.url));

const out = execSync(
  "npx eas-cli build:list --platform ios --build-profile preview --status finished --limit 1 --json --non-interactive",
  { cwd: mobile, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
);
const [build] = JSON.parse(out);
if (!build) throw new Error("No hay ningún build terminado.");

execFileSync(
  "docker",
  ["compose", "exec", "-T", "backend", "sh", "-c", "cat > /data/app-build.tmp && mv /data/app-build.tmp /data/app-build.json"],
  { cwd: backend, input: JSON.stringify({ version: build.appVersion, build_id: build.id }), stdio: ["pipe", "inherit", "inherit"] }
);
console.log(`Anunciada la ${build.appVersion}.`);
