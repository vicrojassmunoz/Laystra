from pydantic import BaseModel, Field

EAS_PROJECT_ID = "fd97440d-bcf4-4ab7-bb62-7d916b0e0d54"


class AppBuild(BaseModel):
    """Último build de iOS anunciado (lo escribe `npm run anunciar` en mobile/)."""

    version: str = Field(pattern=r"^\d+\.\d+\.\d+$")
    build_id: str = Field(pattern=r"^[0-9a-f-]{36}$")


class AppBuildResponse(BaseModel):
    version: str
    manifest_url: str
