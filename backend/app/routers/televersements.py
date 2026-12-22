"""Envoi des photos par morceaux avec reprise.

    HEAD  /api/televersements/{photo_id}  -> en-têtes Upload-Offset et Upload-Length
    PATCH /api/televersements/{photo_id}  -> en-tête Upload-Offset, corps = octets du morceau

Quand le dernier morceau arrive, le serveur vérifie l'empreinte SHA-256, retire les
métadonnées, chiffre l'image, puis lance l'analyse si toutes les photos sont reçues.
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request, Response, status
from fastapi.responses import JSONResponse
from starlette.requests import ClientDisconnect

from app import models as m
from app import permissions as P
from app.config import parametres
from app.deps import PatientCourant, Session, exiger
from app.erreurs import ErreurMetier
from app.services import dossiers, televersements

routeur = APIRouter(
    prefix="/televersements", tags=["Envoi des photos"], dependencies=[Depends(exiger(P.DOSSIER_CREER))]
)

TYPES_ACCEPTES = {"application/offset+octet-stream", "application/octet-stream"}


async def photo_du_patient(session: Session, photo_id: uuid.UUID, patient: PatientCourant) -> m.Photo:
    photo = await session.get(m.Photo, photo_id)
    if photo is not None:
        d = await session.get(m.Dossier, photo.dossier_id)
        if d is not None and d.patient_id == patient.utilisateur_id and photo.televersement is not None:
            return photo
    raise ErreurMetier("Envoi introuvable", 404, "INTROUVABLE")


def _entetes(t: m.Televersement) -> dict[str, str]:
    return {
        "Upload-Offset": str(t.octets_envoyes),
        "Upload-Length": str(t.taille_totale),
        "Upload-Status": t.statut,
        "Cache-Control": "no-store",
    }


@routeur.head("/{photo_id}")
async def etat(photo_id: uuid.UUID, patient: PatientCourant, session: Session) -> Response:
    photo = await photo_du_patient(session, photo_id, patient)
    t = await televersements.noter_reprise(session, photo.id)
    return Response(status_code=status.HTTP_200_OK, headers=_entetes(t))


@routeur.patch("/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def envoyer_morceau(
    photo_id: uuid.UUID,
    request: Request,
    taches: BackgroundTasks,
    patient: PatientCourant,
    session: Session,
    upload_offset: Annotated[int, Header(ge=0)],
    content_type: Annotated[str, Header()] = "application/offset+octet-stream",
) -> Response:
    if content_type.split(";")[0].strip() not in TYPES_ACCEPTES:
        raise ErreurMetier("Type de contenu attendu : application/offset+octet-stream", 415)
    photo = await photo_du_patient(session, photo_id, patient)

    limite = parametres().taille_max_morceau
    morceau = bytearray()
    try:
        async for partie in request.stream():
            morceau.extend(partie)
            if len(morceau) > limite:
                raise ErreurMetier(f"Morceau trop gros ({limite} octets au maximum)", 413, "MORCEAU_TROP_GROS")
    except ClientDisconnect:
        # Morceau incomplet : il est ignoré, le téléphone reprendra au dernier décalage connu.
        return Response(status_code=status.HTTP_400_BAD_REQUEST)

    try:
        t, pret = await televersements.ajouter_morceau(session, photo, upload_offset, bytes(morceau))
    except televersements.DecalageIncorrect as exc:
        return JSONResponse(
            {"detail": exc.message, "code": exc.code},
            status_code=exc.statut,
            headers={"Upload-Offset": str(exc.attendu)},
        )
    if pret:
        taches.add_task(dossiers.analyser_et_orienter, photo.dossier_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT, headers=_entetes(t))
