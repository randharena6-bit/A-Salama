"""Application FastAPI d'A-Salama. Lancement : uv run uvicorn app.main:app --reload"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.config import parametres
from app.db import FabriqueSession, moteur
from app.erreurs import installer_gestionnaires
from app.routers import admin, auth, dossiers, patient, regles, soignant, televersements

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")


@asynccontextmanager
async def cycle_de_vie(_: FastAPI) -> AsyncIterator[None]:
    p = parametres()
    p.dossier_stockage.mkdir(parents=True, exist_ok=True, mode=0o700)
    if p.analyseur == "simulation":
        logging.getLogger("asalama").warning(
            "Analyse IA SIMULÉE : elle ne regarde pas l'image. Ne pas utiliser avec des patients."
        )
    yield
    await moteur.dispose()


def creer_application() -> FastAPI:
    p = parametres()
    production = p.environnement == "production"
    app = FastAPI(
        title="A-Salama API",
        version="0.1.0",
        description=(
            "Orientation médicale par photo : l'application oriente vers les urgences, un dermatologue "
            "ou un généraliste, avec un délai. Elle ne pose pas de diagnostic."
        ),
        lifespan=cycle_de_vie,
        docs_url=None if production else "/api/docs",
        redoc_url=None,
        openapi_url=None if production else "/api/openapi.json",
    )
    if p.cors_origines:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=p.cors_origines,
            allow_credentials=False,
            allow_methods=["GET", "POST", "PATCH", "PUT", "HEAD", "DELETE"],
            allow_headers=["Authorization", "Content-Type", "Upload-Offset"],
            expose_headers=["Upload-Offset", "Upload-Length", "Upload-Status", "ETag"],
        )
    installer_gestionnaires(app)

    api = APIRouter(prefix="/api")

    @api.get("/sante", tags=["Supervision"])
    async def sante() -> dict[str, str]:
        async with FabriqueSession() as session:
            await session.execute(text("SELECT 1"))
        return {"statut": "ok"}

    for r in (
        auth.routeur,
        regles.routeur,
        patient.routeur,
        dossiers.routeur,
        televersements.routeur,
        soignant.routeur,
        admin.annuaire,
        admin.routeur,
    ):
        api.include_router(r)
    app.include_router(api)
    return app


app = creer_application()
