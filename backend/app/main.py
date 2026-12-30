import os
import secrets
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.db import SessionLocal, init_db
from app.routers import (
    analytics,
    app_build,
    body_metrics,
    exercises,
    goals,
    gyms,
    habits,
    health,
    injuries,
    routines,
    schedule,
    steps,
    today,
    water,
    workouts,
)
from app.seed import seed_if_empty
from app.services.habits import ensure_builtin_habits


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
    init_db()
    db = SessionLocal()
    try:
        seed_if_empty(db)
        ensure_builtin_habits(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Laystra API", lifespan=lifespan)

@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    # Sin "input": un Infinity rechazado no es serializable a JSON (daría 500) y
    # un texto enorme se devolvería entero.
    detail = [{"loc": e["loc"], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return JSONResponse({"detail": detail}, status_code=422)


@app.exception_handler(OverflowError)
async def overflow_error(request: Request, exc: OverflowError):
    # Ids fuera del rango de SQLite o fechas que se salen del calendario.
    return JSONResponse({"detail": "Value out of range"}, status_code=422)


@app.middleware("http")
async def require_api_key(request: Request, call_next):
    """Exige X-API-Key en todo salvo /health cuando LAYSTRA_API_KEY está definida.

    Sin la variable (desarrollo local) no se exige; docker-compose.yml no arranca
    sin ella, así que producción no puede quedar abierta por olvido.
    """
    api_key = os.environ.get("LAYSTRA_API_KEY")
    if api_key and request.url.path != "/health":
        sent = request.headers.get("x-api-key", "")
        if not secrets.compare_digest(sent.encode(), api_key.encode()):
            return JSONResponse({"detail": "Invalid or missing API key"}, status_code=401)
    return await call_next(request)


# Registrado después del anterior para quedar por fuera: así responde los
# preflight y añade las cabeceras CORS también a los 401.
app.add_middleware(
    CORSMiddleware,
    # La app nativa no usa CORS; solo la vista previa web en local o en la LAN.
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(app_build.router)
app.include_router(exercises.router)
app.include_router(routines.router)
app.include_router(schedule.router)
app.include_router(today.router)
app.include_router(workouts.router)
app.include_router(body_metrics.router)
app.include_router(goals.router)
app.include_router(gyms.router)
app.include_router(analytics.router)
app.include_router(water.router)
app.include_router(injuries.router)
app.include_router(habits.router)
app.include_router(steps.router)
