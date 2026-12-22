"""Dépendances FastAPI : session, utilisateur connecté, contrôle des permissions."""

import uuid
from collections.abc import Callable, Coroutine
from typing import Annotated, Any

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import session_db
from app.enums import TypeUtilisateur
from app.models import Patient, Soignant, Utilisateur
from app.securite import lire_jeton

Session = Annotated[AsyncSession, Depends(session_db)]

_porteur = HTTPBearer(auto_error=False)


def _non_authentifie(message: str = "Connexion requise") -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, message, headers={"WWW-Authenticate": "Bearer"})


async def utilisateur_courant(
    session: Session,
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(_porteur)],
) -> Utilisateur:
    if identifiants is None:
        raise _non_authentifie()
    try:
        charge = lire_jeton(identifiants.credentials, "acces")
        utilisateur_id = uuid.UUID(charge["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise _non_authentifie("Jeton invalide ou expiré") from None

    utilisateur = await session.get(Utilisateur, utilisateur_id)
    if utilisateur is None or not utilisateur.actif:
        raise _non_authentifie("Compte inconnu ou désactivé")
    # Les soignants et administrateurs doivent s'être connectés avec la double authentification.
    if utilisateur.type != TypeUtilisateur.PATIENT and "otp" not in charge.get("amr", []):
        raise _non_authentifie("Double authentification requise")
    return utilisateur


UtilisateurCourant = Annotated[Utilisateur, Depends(utilisateur_courant)]


def exiger(*permissions: str) -> Callable[..., Coroutine[Any, Any, Utilisateur]]:
    """Dépendance qui refuse l'accès sans toutes les permissions demandées."""

    async def verifier(utilisateur: UtilisateurCourant) -> Utilisateur:
        manquantes = set(permissions) - utilisateur.permissions
        if manquantes:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Vous n'avez pas accès à cette fonction")
        return utilisateur

    return verifier


async def patient_courant(utilisateur: UtilisateurCourant) -> Patient:
    if utilisateur.patient is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Réservé aux patients")
    return utilisateur.patient


async def soignant_courant(utilisateur: UtilisateurCourant) -> Soignant:
    if utilisateur.soignant is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Réservé aux soignants")
    return utilisateur.soignant


PatientCourant = Annotated[Patient, Depends(patient_courant)]
SoignantCourant = Annotated[Soignant, Depends(soignant_courant)]


def adresse_ip(request: Request) -> str | None:
    return request.client.host if request.client else None
