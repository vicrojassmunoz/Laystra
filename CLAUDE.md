# Laystra

App personal de progreso físico para iPhone (un usuario, sin Mac).
Responsable senior en Python/FastAPI y nuevo en React Native: explica brevemente lo de RN.

## Stack y comandos
- `backend/` (FastAPI, SQLAlchemy, SQLite, uv): `uv sync` · `uv run uvicorn app.main:app --reload --host 0.0.0.0`
- `mobile/` (Expo SDK 58, TypeScript): `npm install` · `npx expo start` (`--web` solo para diseño)
- `web/`: página estática de presentación (`vicrojas.com/laystra`, Cloudflare). Solo en `dev`; se publica con `npx wrangler@4 deploy` desde `web/`.
- El iPhone llega al backend por la IP LAN (`mobile/.env` → `EXPO_PUBLIC_API_URL`), no por `localhost`.

## Verificación
Las mismas comprobaciones que el CI:
- En `backend/`: `uv sync --locked` · `uv run pytest -q`
- En `mobile/`: `npm run typecheck` · `npm test` (antes, `npm ci` si cambian dependencias)

## Arquitectura
- `backend/app`: `routers/`, `schemas/`, `services/`, `models.py`, `db.py` (migración ALTER idempotente).
- `mobile/src`: `screens/`, `api/`, `types/`, `session/`, `components/ui/`, `theme/`, `motion/`, `utils/`.
- El backend define el contrato; los tipos del móvil se copian a mano: cambia ambos lados.
- Sincronizados a mano: grupos musculares (`muscle_taxonomy.py` ↔ `utils/exercisePicker.ts`), unidades (`units.py` ↔ `utils/weightUnit.ts`), figuras (`schemas/routine.py` ↔ `utils/figure.ts`), super-series (`services/superset.py` ↔ `utils/superset.ts`).
- Un `PUT /workouts/{id}` sin `notes` las borra: reenvíalas siempre.
- Si cambian endpoints o estructura, actualiza el `ARCHITECTURE.md` de esa parte.

## Reglas
- Antes de tocar la interfaz, lee `DESIGN.md` entero: es obligatorio.
- Se trabaja en `dev`. A `main` nunca con merge; desde `main`:
  `git checkout dev -- backend mobile .gitignore .github README.md LICENSE docs/assets` (un directorio nuevo de código hay que añadirlo; el README solo puede enlazar a lo que está en esta lista).
- Hay datos reales en producción: avisa antes de cualquier cambio de esquema.
- No subas el SDK sin confirmar el Expo Go del iPhone (`mobile/AGENTS.md`).
- Avisa ANTES de escribir algo que obligue a salir de Expo Go.
- La web no detecta errores nativos: tras tocar algo nativo o animaciones, pide probar en Expo Go.
- `expo-notifications` sigue con `enableRemoteNotifications: false` o falla el build.
- El JS se publica con EAS Update (`npm run actualizar -- --message "…"`, desde `main`). Si cambia algo nativo (librerías, permisos, SDK), sube `version` en `mobile/app.json` y haz build.
- iOS solo vía EAS. URLs y claves, en variables de entorno o EAS.
- No implementes nada de `docs/ROADMAP.md` sin que se pida.

## Documentos
- `docs/HANDOFF.md`: estado y despliegue; léelo antes de planificar.
- `PRODUCT.md` y `DESIGN.md`: producto y sistema visual.
- `backend/docs/ARCHITECTURE.md` y `mobile/docs/ARCHITECTURE.md`: detalle técnico.
- `tools/visual/README.md`: ver la UI sin Mac.
- `tools/figuras/README.md`: generar figuras e icono.
