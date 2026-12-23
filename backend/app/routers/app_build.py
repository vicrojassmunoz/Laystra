import logging

from fastapi import APIRouter
from pydantic import ValidationError

from app.db import DB_PATH
from app.schemas.app_build import EAS_PROJECT_ID, AppBuild, AppBuildResponse

router = APIRouter(tags=["app"])
logger = logging.getLogger(__name__)

# Junto a la base de datos: en Docker, el volumen /data. Así anunciar un build no
# exige desplegar, y su id (con él se descarga la app) no pasa por el repo público.
BUILD_FILE = DB_PATH.parent / "app-build.json"


@router.get("/app-build", response_model=AppBuildResponse | None)
def latest_app_build() -> AppBuildResponse | None:
    try:
        build = AppBuild.model_validate_json(BUILD_FILE.read_bytes())
    except FileNotFoundError:
        return None
    except ValidationError:
        logger.warning("app-build.json is not valid; ignoring it")
        return None
    return AppBuildResponse(
        version=build.version,
        manifest_url=f"https://api.expo.dev/v2/projects/{EAS_PROJECT_ID}/builds/{build.build_id}/manifest.plist",
    )
