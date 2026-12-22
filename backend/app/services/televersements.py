"""Envoi des photos par morceaux, avec reprise après une coupure de réseau
(Docs/uml/06-sequence-reprise-envoi.puml). Protocole proche de tus :
HEAD donne le décalage à reprendre, PATCH ajoute un morceau à ce décalage."""

import hashlib
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models as m
from app.enums import StatutDossier, StatutTeleversement
from app.erreurs import ErreurMetier
from app.services.dossiers import charger
from app.services.photos import ImageInvalide, nettoyer_image
from app.services.stockage import stockage


class DecalageIncorrect(ErreurMetier):
    def __init__(self, attendu: int) -> None:
        super().__init__("Le décalage ne correspond pas aux octets déjà reçus", 409, "DECALAGE")
        self.attendu = attendu


async def televersement_verrouille(session: AsyncSession, photo_id: uuid.UUID) -> m.Televersement:
    """Verrouille la ligne : deux envois simultanés du même morceau ne peuvent pas se mélanger."""
    t = await session.scalar(
        select(m.Televersement)
        .where(m.Televersement.photo_id == photo_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if t is None:
        raise ErreurMetier("Envoi introuvable", 404, "INTROUVABLE")
    return t


async def noter_reprise(session: AsyncSession, photo_id: uuid.UUID) -> m.Televersement:
    """Appelé par HEAD : le téléphone se resynchronise, c'est une nouvelle tentative."""
    t = await televersement_verrouille(session, photo_id)
    if t.statut != StatutTeleversement.TERMINE and t.octets_envoyes > 0:
        t.tentatives += 1
        t.statut = StatutTeleversement.INTERROMPU
    await session.commit()
    return t


async def ajouter_morceau(
    session: AsyncSession, photo: m.Photo, decalage: int, donnees: bytes
) -> tuple[m.Televersement, bool]:
    """Renvoie le téléversement et True si l'analyse du dossier peut commencer."""
    t = await televersement_verrouille(session, photo.id)
    if t.statut == StatutTeleversement.TERMINE:
        raise ErreurMetier("Cette photo a déjà été reçue", 409, "DEJA_RECUE")
    if decalage != t.octets_envoyes:
        await session.rollback()
        raise DecalageIncorrect(t.octets_envoyes)
    if decalage + len(donnees) > t.taille_totale:
        await session.rollback()
        raise ErreurMetier("Le morceau dépasse la taille annoncée", 413, "TROP_LONG")

    if donnees:
        await stockage().ecrire_morceau(photo.id, decalage, donnees)
        t.octets_envoyes += len(donnees)
        t.statut = StatutTeleversement.EN_COURS
        t.date_maj = datetime.now(timezone.utc)

    if t.octets_envoyes < t.taille_totale:
        await session.commit()
        return t, False
    return t, await _terminer(session, photo, t)


async def _recommencer(session: AsyncSession, photo: m.Photo, t: m.Televersement) -> None:
    await stockage().effacer_morceaux(photo.id)
    t.octets_envoyes = 0
    t.statut = StatutTeleversement.EN_FILE
    await session.commit()


async def _terminer(session: AsyncSession, photo: m.Photo, t: m.Televersement) -> bool:
    st = stockage()
    donnees = await st.assembler(photo.id)
    if hashlib.sha256(donnees).hexdigest() != photo.empreinte_sha256:
        await _recommencer(session, photo, t)
        raise ErreurMetier("La photo reçue est abîmée : renvoyez-la depuis le début", 422, "EMPREINTE")
    try:
        propre, mime = nettoyer_image(donnees)
    except ImageInvalide as exc:
        await _recommencer(session, photo, t)
        raise ErreurMetier(str(exc), 422, "IMAGE_INVALIDE") from exc

    await st.ecrire(photo.cle_stockage, propre)
    await st.effacer_morceaux(photo.id)
    photo.taille_octets = len(propre)
    photo.type_mime = mime
    t.statut = StatutTeleversement.TERMINE
    t.date_fin = datetime.now(timezone.utc)
    await session.flush()

    d = await charger(session, photo.dossier_id)
    assert d is not None
    pret = d.statut == StatutDossier.EN_ATTENTE_ENVOI and all(
        p.televersement is None or p.televersement.statut == StatutTeleversement.TERMINE for p in d.photos
    )
    if pret:
        d.statut = StatutDossier.EN_ANALYSE
    await session.commit()
    return pret
