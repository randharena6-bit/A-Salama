"""Jeu de règles d'alerte actif, téléchargé par le téléphone pour fonctionner sans réseau."""

from fastapi import APIRouter, Response

from app import presentation
from app.deps import Session
from app.schemas.dossiers import JeuRegles
from app.services import regles

routeur = APIRouter(prefix="/regles", tags=["Règles d'alerte"])


@routeur.get("", response_model=JeuRegles)
async def jeu_actif(session: Session, response: Response) -> JeuRegles:
    jeu = await regles.jeu_actif(session)
    response.headers["ETag"] = f'"{jeu.version}"'
    return presentation.jeu_regles(jeu, await regles.questions(session))
