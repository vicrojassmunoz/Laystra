# tools/visual — ver la UI sin Mac

No hay Simulator de iOS, así que la UI se revisa en la **vista web de Expo** con un navegador Chromium en modo headless. Esto sirve para layout, color, tipografía y modo claro/oscuro. **No es la verdad del iPhone** (fuentes, cabecera nativa, safe areas, hápticos y animaciones del sistema difieren) y **no detecta errores solo nativos**.

## Preparación

```
cd tools/visual && npm install            # solo playwright-core, sin descargar navegador
# En otra terminal:
cd backend && uv run uvicorn app.main:app --host 0.0.0.0        # backend en :8000
cd mobile && npx expo start --web                                # web en :8081
```

El navegador se lanza con el ejecutable de **Helium** (`C:\Users\victo\AppData\Local\imput\Helium\Application\chrome.exe`, ruta fija en `HELIUM` dentro de cada script — cámbiala si usas otro Chromium) con un perfil temporal, sin tocar tu ventana ni tus sesiones.

## Scripts

| Script | Uso |
|---|---|
| `capturas.mjs` | `node capturas.mjs <home\|todas> [nombre]` — archivo con fecha en `capturas/AAAA-MM-DD-<nombre>/{claro,oscuro}/` (1170×2532, fuera de git). Úsalo al terminar de rediseñar cada pantalla |
| `shoot-all.mjs` | `node shoot-all.mjs <carpeta> <light\|dark>` — recorre Home, Hoy, Sesión, Agua, Historial, Rutinas, Progreso, Perfil, Objetivos, Análisis y Semana y guarda PNG (390×844 @2x) |
| `shoot-screen.mjs` | `node shoot-screen.mjs <carpeta> <light\|dark> <historial\|rutinas\|progreso\|analisis\|semana\|objetivos\|picker>` — flujos concretos (tarjeta abierta, edición, hoja…) |
| `check-motion.mjs` | Comprueba en el DOM la escala al pulsar (0.97), la transición de las barras y que no haya errores de consola |

## La página web (`web/`)

Las capturas de la web salen de la app real con una base de datos inventada: nunca de la tuya.

```
cd backend && uv run python ../tools/visual/demo.py <ruta>/demo.db      # la ruta no puede existir
LAYSTRA_DB_PATH=<ruta>/demo.db uv run uvicorn app.main:app --port 8010  # en backend/
EXPO_PUBLIC_API_URL=http://localhost:8010 npx expo start --web --port 8082   # en mobile/
cd tools/visual && node web.mjs [nombre]      # capturas/web/{claro,oscuro}/
uv run --no-project --with pillow --with fonttools --with brotli python tools/visual/web_imagenes.py   # desde la raíz
node tools/visual/web-revisar.mjs <carpeta>   # comprueba la página y crea compartir.jpg
```

Las cifras de los músculos están escritas a mano en `index.html`: si cambian las capturas, cópialas de Análisis.

## Cuidado

- El `goBack` del navegador no vuelve atrás en la app: usa la flecha (`getByLabel(/back/i)`).
- La pieza de Pasos no sale en la web, porque no hay permiso de pasos: solo se ve en el iPhone.

- Los scripts hacen clic en la app real: **no pulsan Guardar/Borrar**, pero revisa antes de añadir flujos que escriban. Para probar escrituras sin tocar la base de datos, intercepta las peticiones con `page.route(...)` (responder `/today` y los `POST` en el navegador).
- Las comprobaciones de "tacto" (hápticos, fluidez) hay que hacerlas en el iPhone con un build de release.
