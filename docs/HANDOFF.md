# Handoff — estado de Laystra (2026-12-29)

Documento para arrancar una sesión nueva (humana o de Claude) con todo el contexto. Léelo antes de planificar. Complementa: [PRODUCT.md](../PRODUCT.md) (quién usa la app y por qué), [DESIGN.md](../DESIGN.md) (sistema visual y de movimiento), [ROADMAP.md](ROADMAP.md) (ideas), [CHANGELOG.md](CHANGELOG.md) (qué se entregó y cuándo), `mobile/docs/ARCHITECTURE.md` y `backend/docs/ARCHITECTURE.md` (detalle técnico).

## En una frase

Laystra es una app **personal** de progreso físico para iPhone (rutinas por día → sesión que registras en pocos toques → progreso). En producción está la **v3** (2026-11-07) con el rediseño "La vasija" (2026-12-23): sesión rápida y persistida, descanso con alarma, hábitos, eventos, pasos, lesiones y perfil con foto.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Repo | `github.com/vicrojassmunoz/Laystra`. `dev` = desarrollo (único con `CLAUDE.md`, `docs/`, `PRODUCT.md`, `DESIGN.md`, `tools/`); `main` = solo `backend/`, `mobile/`, `.gitignore`, `.github/`, `README.md`, `LICENSE` y `docs/assets/` |
| Último estado | `main` 66470d3 (2026-12-29: super-series a mitad de entreno, reps buscadas por serie y sugerencias apoyadas en estudios; sin probar en el iPhone), por EAS Update sobre el build 1.3.0 y con el backend desplegado |
| Backend en producción | `https://laystra.vicrojas.com` — Docker Compose en el PC del dueño (FastAPI + SQLite) + Cloudflare Tunnel |
| App instalada | Build EAS `preview` `552b388a` (1.3.0, anunciado el 2026-12-23; sustituye a `92f810ce`, 1.2.0). Los EAS Update nuevos solo llegan a la 1.3.0. Pruebas a medias ([PRUEBAS.md](PRUEBAS.md)) |
| Página de presentación | `web/` → `vicrojas.com/laystra` (Cloudflare, `npx wrangler@4 deploy`). Publicada el 2026-12-29. Capturas con datos inventados: `tools/visual/README.md` |
| Desarrollo diario | backend local (`uv run uvicorn app.main:app --reload --host 0.0.0.0`) + Expo Go (SDK 58) o vista web (`npx expo start --web`) |
| Backups | `backend/scripts/backup_db.ps1` → OneDrive `Laystra-backups/` (último: 2026-12-23; el script rota a los 14 días) |

## v3 (2026-11-07)

Spec en [V3.md](V3.md), resumen en [CHANGELOG.md](CHANGELOG.md). Comprobado el 2026-12-22: 162 tests de backend, 38 del móvil y `typecheck` en verde; producción expone `/injuries`, `/habits` y `/steps`.

## Desde el 2026-12-18

- **Sin conexión:** lecturas en copia local y cola de entrenos (`mobile/src/offline/`); cada entreno lleva `client_id` para no duplicarse.
- **EAS Update** y aviso de versión nueva; Perfil enseña la versión en ejecución.
- **2026-12-22:** revisión del código desde el 2026-11-02 y sus arreglos, selectores unificados, README y licencia. Lista en [CHANGELOG.md](CHANGELOG.md). Un entreno olvidado sin guardar ahora se pregunta en vez de descartarse.

**Publicado el 2026-12-22.** Falta comprobarlo en el iPhone ([PRUEBAS.md](PRUEBAS.md)).

## Descanso (en curso, plan aprobado el 2026-12-22)

1. Live Activity durante toda la sesión, con diseño: publicada y comprobada en el iPhone (el diseño llega por EAS Update, sin build). Añadida después la duración total del descanso en la cabecera.
2. Ajustar el descanso en curso: botones 1:00/1:30/2:00/3:00 contando desde la última serie, aunque ya haya terminado. Duración por defecto global (Perfil). **Publicado, sin probar en el iPhone.**
3. Guardar el descanso real de cada serie, editable en Sesión e Historial: columna nueva opcional `workout_sets.rest_seconds` (cambio de esquema: copia antes). Se mide de apuntar una serie a apuntar la siguiente, sin pausas. **Desplegado y publicado el 2026-12-22, sin probar en el iPhone.** Copia previa: `laystra-2026-12-22-previa.db`.

## Series de calentamiento (2026-12-22)

**Desplegado y publicado el 2026-12-22, sin probar en el iPhone.** Columna nueva `workout_sets.is_warmup`; copia previa: `laystra-2026-12-22-previa-calentamiento.db`. No cuentan para volumen, récords, progreso ni número de series.

## Dropsets y nombre del entreno libre (2026-12-29)

**Desplegado y publicado el 2026-12-29 por EAS Update, sin probar en el iPhone ([PRUEBAS.md](PRUEBAS.md)).** Columna nueva `workout_sets.is_drop`; copia previa: `laystra-2026-12-29-previa-bajadas.db`. Los dropsets apuntados antes como series sueltas se quedan así (decisión del dueño).

## Sugerencias de peso (2026-12-29)

Sin IA: un algoritmo calculado en el móvil, para que funcione sin conexión. Detalle en [mobile/docs/ARCHITECTURE.md](../mobile/docs/ARCHITECTURE.md).

1. **Esfuerzo de cada serie** y 2. **sugerencias con objetivo en Perfil: publicados, sin probar en el iPhone ([PRUEBAS.md](PRUEBAS.md)).** Columna nueva `workout_sets.effort` (1-5, opcional); copia previa: `laystra-2026-12-29-previa-esfuerzo.db`.
   **Objetivo por ejercicio** (series, reps y bajadas al añadirlo o en sus tres puntos): **publicado, sin probar en el iPhone**; solo JS. Guardarlo en la rutina pediría una columna nueva: sin decidir.
   **Ajuste con el entreno del 2026-12-29** (super-series, suelo de lo hecho hoy, reps buscadas): **publicado el 2026-12-29, sin probar en el iPhone ([PRUEBAS.md](PRUEBAS.md))**. Repitiendo ese entreno, el error medio del peso sugerido baja del 14 % al 10-11 % (31 series, las mismas con las que se ajustó). Columnas nuevas `workout_sets.target_reps` y `suggested_weight`: desplegadas; copia previa: `laystra-2026-12-29-previa-objetivo.db`.
3. **Ajustar la fatiga al usuario:** pendiente, con 6-8 semanas de datos (hacia mediados de febrero de 2027). Las constantes de `utils/suggest.ts` se apoyan en estudios desde el 2026-12-29 (`mobile/docs/SUGERENCIAS.md`), pero no están medidas en el usuario. Desde el 2026-12-29, cada serie lleva lo buscado y lo sugerido; las anteriores hay que recalcularlas. Se compara cada sugerencia con lo hecho y con "repite lo del último día"; si no lo mejora, sobra.

## La vasija (2026-12-23)

Rediseño completo en negro y dorado con figuras de cerámica real ([DESIGN.md](../DESIGN.md)), figura elegible por rutina, pantalla de cierre, icono y arranque. Home son piezas que se hunden al pulsar y el icono es el casco del guerrero sobre hueso (1.3.0). Los guiones que generan figuras e icono están en `tools/figuras/`. **Publicado; faltan las pruebas en el iPhone ([PRUEBAS.md](PRUEBAS.md)).** Columna nueva `routines.figure`; copia previa: `laystra-2026-12-23-previa-figura.db`.

## Pantallas con figuras, sin filetes (2026-12-23)

Análisis (atleta y carrera), Agua (ánforas), Hoy, Hábitos, Semana, Progreso (jabalí y rama de laurel) e Historial (calendario y entrenos como vasijas). El descanso es Heracles recostado y los pasos, la bota alada de Hermes (Hábitos y Home). Solo JS e imágenes. **Publicado por EAS Update sin haberlo probado en el iPhone: hay animaciones nuevas y muchas imágenes teñidas ([PRUEBAS.md](PRUEBAS.md)).** Hay diez actualizaciones de la 1.3.0: pantallas, bota, el bloqueo al crear un ejercicio (2026-12-26), los dropsets, las sugerencias, el objetivo por ejercicio, la barra de Sesión en dos franjas los menús con figuras, las super-series a mitad de entreno y las sugerencias apoyadas en estudios (2026-12-29). Para volver a una anterior, elegirla con: `npx eas-cli update:republish --channel preview`. Si falla todo, volver a lo que trae el build: `npx eas-cli update:roll-back-to-embedded --channel preview --runtime-version 1.3.0 --platform ios`, desde `mobile/`.

Siguen con filetes: Sesión (y la edición de Historial, que comparte formulario), el cierre y los formularios.

**Publicado el 2026-12-29 por EAS Update, sin probar en el iPhone:** Progreso (lista por músculos y buscador), el selector de ejercicios con medallones de músculo, y Rutinas, Eventos y Perfil rediseñados. Solo JS e imágenes.

## Hallazgos de la revisión sin arreglar

- **Reenvío tardío de la cola:** puede pisar una edición posterior o recrear un entreno borrado. Evitarlo pide un cambio de esquema.
- **Historial sin conexión** no muestra los entrenos pendientes; un entreno de la cola rechazado con 4xx no se puede corregir ni descartar.
- Tras guardar, cambiar la rutina de hoy vuelve a abrir el formulario como no guardado.
- Si se pierde la respuesta al añadir agua, repetir suma dos veces.

## Lo conseguido (hasta el 2026-11-02)

**Base (anterior a hoy):** MVP completo (rutinas, semana, log de entrenos, progreso), super-series, grupos musculares, unidades kg/lb/PC, v1 (perfil/peso corporal, objetivos, análisis, Home), v2 (backup, CSV, crear ejercicios), backend desplegado en Docker + Tunnel, app instalada vía EAS.

**Hoy, funcionalidad:**
- **Notas ("Sensaciones")** en cada entreno (backend `Workout.notes`, Sesión e Historial).
- **PR por volumen** (💪) además del de peso (🏆), y solo la **mejor serie de la sesión** por ejercicio lleva badge (`utils/pr.ts: computePrFlags`).
- **Hoy = resumen del día** y **Sesión = pantalla de logueo** con cronómetro global, descanso, "siguiente ejercicio" y tips; **píldora flotante** en todas las pantallas; **pausa**; **aviso de inactividad** (notificación local a 1 h sin teclear nada); **Completar** (guarda a medias solo las series hechas y termina). El estado vive en `session/SessionContext` (en memoria).
- **Agua:** recipientes editables, ajuste ¼ ½ ¾ ±50 ml con aviso, objetivo diario, histórico 7 días, CSV (backend `/water`).
- **Perfil** nuevo: peso con variación, alta de medidas, **Apariencia (Sistema/Claro/Oscuro)**, ajustes y exportación CSV.
- **Historial** por meses con tarjetas plegables; **Rutinas** plegables con formulario solo al crear/editar; **Progreso** (lista de ejercicios con datos + gráfico desde 3 sesiones); **Análisis** (volumen, músculos olvidados); **Semana** y **Objetivos** rediseñados; **formulario de ejercicios** en hoja propia con Guardar fijo (antes quedaba fuera de vista).
- **Expo SDK 57 → 58**, vista previa web (`showAlert`, CSV por descarga), `expo-font` añadido, notificaciones **solo locales**.

**Diseño (2026-12-22):** "La vasija", cerámica griega en negro y dorado, en toda la app. Sistema, componentes y movimiento en [DESIGN.md](../DESIGN.md).

## Mapa rápido del código

```
backend/app/{models.py, db.py (migración ALTER idempotente), routers/, schemas/, services/}   162 tests (uv run pytest)
mobile/src/
  theme/        theme.ts (tokens, makeStyles), appearance.ts (Sistema/Claro/Oscuro + AsyncStorage)
  motion/       motion.ts (curvas, transition(), haptic.*)
  session/      SessionContext.tsx (cronómetro, pausa, borrador persistido, descanso con alarma, aviso de inactividad)
  components/   ui/ (Txt, Button, Card/Section, Row, Chip, TextField, ProgressBar, PressableScale, Icon...), SetRow, SupersetBlock, SessionBar/Pill...
  screens/      Home, Hoy, Sesion, Agua, Habitos, Eventos, Perfil(User), Historial, Rutinas, Progreso, Analisis, Semana
  utils/        pr.ts, workoutSummary.ts, shareCsv.ts, alert.ts (showAlert), water.ts...
```

## Cómo trabajar (reglas del proyecto)

- **Commits:** nunca añadir a Claude como co-autor ni trailers. Trabajo en `dev`.
- **Promover a producción** (cuando el dueño dice "ship / pasa a producción"): 1) `git checkout main && git checkout dev -- backend mobile .gitignore .github README.md LICENSE docs/assets && git commit && git push origin main` (**nunca** `git merge dev`); 2) `cd backend && docker compose up -d --build` y verificar `https://laystra.vicrojas.com/health` y endpoints nuevos; 3) si solo cambia JS, `cd mobile && npm run actualizar -- --message "…"` (EAS Update); si cambia algo nativo, subir `version` en `app.json` y `npx eas build --platform ios --profile preview --non-interactive`; cuando termine, `npm run anunciar` para que la app lo ofrezca en Perfil. En ambos casos, desde `main`, y esperar a que termine la subida antes de volver a `dev`. **Antes:** backup (`backup_db.ps1`), `uv run pytest`, `npm run typecheck`, `npm test`, `npx expo-doctor`. El CI (`.github/workflows/ci.yml`) solo verifica: nada se despliega solo.
- **SDK:** `mobile/AGENTS.md` fija SDK 58 = el Expo Go del iPhone. No subir sin comprobar que Expo Go coincide. Leer docs de la versión exacta.
- **Ver la UI sin Mac:** `tools/visual/` (Playwright + Helium sobre la vista web). Ver su README. La web NO es la verdad del iPhone.

## Lecciones y cautelas

- **Errores solo nativos:** la vista web y `expo export` no los detectan (p. ej. la curva `cubic-bezier("…")` de Reanimated funcionaba en web y petaba en iPhone → hay que usar `cubicBezier()`). Tras tocar algo nativo, pedir una comprobación en Expo Go; nunca dar por "verificado" solo con el navegador.
- **Entitlement push:** `expo-notifications` debe seguir con `enableRemoteNotifications: false`; si no, el build ad-hoc falla (el provisioning profile no tiene Push). Comprobar: `npx expo config --type introspect --json` → `ios.entitlements` sin `aps-environment` (en `dev`, desde 1.1.0, lleva el app group de la Live Activity).
- **Actualizar sin build (EAS Update):** desde `main`, `cd mobile && npm run actualizar -- --message "qué cambia"`; en el iPhone, cerrar la app y abrirla (puede hacer falta dos veces). Las variables salen del entorno `preview` de EAS: `mobile/.env` y el bloque `env` de `eas.json` no cuentan. Con `runtimeVersion: appVersion`, todo cambio nativo exige subir `version` en `app.json` y hacer build; si no, la actualización puede romper la app instalada.
- **Capabilities nuevas (HealthKit, etc.)** necesitarán regenerar el provisioning profile (login de Apple, interactivo). Ojo: el build "Retry" de la web de EAS reutiliza el commit viejo.
- **Datos:** producción empezó vacía a propósito (el `laystra.db` local es de pruebas; la migración se descartó el 2026-11-07). El 2026-12-22 tenía 0 entrenos (tres borrados con `DELETE`, al parecer limpieza de pruebas; la copia `laystra-2026-12-21.db` conserva uno), 2 rutinas y 2 hábitos.
- **Entorno:** Node 25 no está en el rango soportado por RN 0.88 (22/24/26+) — funciona, pero conviene Node 24 LTS. `npm audit` marca ~17 vulnerabilidades sin revisar. La IP LAN del PC cambia (`mobile/.env` → `EXPO_PUBLIC_API_URL`); conviene reserva DHCP.

## Deuda técnica / pendientes menores

- **Tests JS** (Jest, `mobile/__tests__/`) solo de utilidades y sesión. Las pantallas no tienen tests.
- `restore_db.ps1` probado el 2026-12-22 contra un volumen desechable (`$env:COMPOSE_PROJECT_NAME='laystra-drill'`), con y sin contenedor previo. Tras un desastre hace falta además `backend/.env` y `docker compose up -d` para el túnel.
- El borrador de sesión se persiste en AsyncStorage y la duración se guarda en el entreno (v3).
- Hápticos, escala de pulsación y modo oscuro en el iPhone: implementados y revisados en web, **pendientes de juicio del dueño en el build real**.
- Android no está soportado (decisión: iPhone primero; la vista web es solo para diseño).

## Siguiente

1. Instalar el build 1.3.0 desde Perfil > Buscar actualizaciones y ver icono, arranque y Home.
2. Terminar las pruebas de [PRUEBAS.md](PRUEBAS.md) en el iPhone.
3. Probar la página de presentación (`vicrojas.com/laystra`) en el iPhone.
4. Decidir qué hacer con los hallazgos sin arreglar.
5. Ideas aparcadas: [ROADMAP.md](ROADMAP.md) y [SKINS.md](SKINS.md) (solo idea).

## Cómo empezar la próxima sesión

1. Pedir a Claude que lea `docs/HANDOFF.md`, `PRODUCT.md`, `DESIGN.md` y `docs/ROADMAP.md`.
2. Decidir el tema (p. ej. "planear #8 + pasos", "migrar mis datos a producción", "robustez: tests y revisión").
3. Para tocar la UI, usar las skills instaladas (`impeccable`, `animate-expo`, `emil-design-eng`) y `tools/visual/` para ver el resultado; recordar pedir comprobación en Expo Go de todo lo nativo.
