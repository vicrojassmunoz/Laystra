# Laystra

[![CI](https://github.com/vicrojassmunoz/Laystra/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vicrojassmunoz/Laystra/actions/workflows/ci.yml)

App personal de progreso físico para iPhone: rutinas por día, entrenos que se registran en pocos toques y progreso visible con las semanas. Junta en una vista diaria el entreno, el agua, los pasos, los hábitos y el peso corporal. El backend se autoaloja: los datos son tuyos.

| Inicio | Sesión | Progreso | Análisis |
|---|---|---|---|
| <img src="docs/assets/home.png" alt="Pantalla de inicio con la semana y el resumen del día" width="200"> | <img src="docs/assets/sesion.png" alt="Sesión de entreno con cronómetro y series" width="200"> | <img src="docs/assets/progreso.png" alt="Progreso de press banca por sesión" width="200"> | <img src="docs/assets/analisis.png" alt="Volumen semanal y récords" width="200"> |

<sub>Capturas de la vista web de desarrollo, con datos inventados.</sub>

## Qué hace

- **Entreno:** rutinas y calendario semanal, super-series, sesión con cronómetro y aviso de descanso, unidades kg, lb o peso corporal, y entrenos sin conexión que se suben después.
- **Progreso:** gráfica por ejercicio, récords de peso y de volumen, tonelaje semanal y músculos sin entrenar.
- **Día a día:** agua, pasos, hábitos con recordatorio, eventos con cuenta atrás, peso corporal y lesiones que avisan al elegir ejercicios.
- **Datos:** historial editable y exportación a CSV.

## Stack

| Parte | Tecnología |
|---|---|
| `backend/` | FastAPI, SQLAlchemy, SQLite, uv; Docker Compose tras Cloudflare Tunnel |
| `mobile/` | Expo SDK 58, React Native, TypeScript; builds y actualizaciones con EAS |

La app habla con el backend por HTTP (`X-API-Key` en producción) y guarda una copia local para seguir funcionando sin conexión. Las cuentas son por invitación y cada uno ve solo lo suyo.

## Ejecutarlo en local

Hace falta [uv](https://docs.astral.sh/uv/), Node 24 y Expo Go (SDK 58) en el iPhone.

```bash
# Backend
cd backend
uv sync
uv run uvicorn app.main:app --reload --host 0.0.0.0

# App, en otra terminal
cd mobile
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL = IP de tu PC en la red local, puerto 8000
npx expo start
```

El iPhone llega al backend por la IP de la red local, no por `localhost`.

## Comprobaciones

```bash
cd backend && uv run pytest -q
cd mobile && npm run typecheck && npm test
```

## Documentación

- [Arquitectura del backend](backend/docs/ARCHITECTURE.md)
- [Arquitectura de la app](mobile/docs/ARCHITECTURE.md)

## Licencia

Todos los derechos reservados: puedes leer el código, pero no usarlo, copiarlo ni distribuirlo sin permiso. Ver [LICENSE](LICENSE).
