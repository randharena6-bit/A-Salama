"""Espace soignant : file triée par urgence, revue des dossiers, messages, rendez-vous.
Chaque consultation et chaque modification d'un dossier est journalisée."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy import select

from app import models as m
from app import permissions as P
from app import presentation
from app.deps import Session, UtilisateurCourant, adresse_ip, exiger, soignant_courant
from app.enums import ActionJournal, StatutDemande
from app.erreurs import ErreurMetier
from app.schemas import dossiers as sd
from app.services import dossiers as service
from app.services.journal import tracer
from app.services.stockage import stockage

routeur = APIRouter(
    prefix="/soignant",
    tags=["Espace soignant"],
    dependencies=[Depends(exiger(P.DOSSIER_LIRE_ASSIGNES)), Depends(soignant_courant)],
)


@routeur.get("/dossiers", response_model=list[sd.ElementFile])
async def file(
    u: UtilisateurCourant,
    session: Session,
    tous: Annotated[bool, Query(description="Inclure les dossiers déjà revus et clos")] = False,
    limite: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[sd.ElementFile]:
    """Dossiers visibles par ce soignant, du plus urgent au moins urgent."""
    return [presentation.element_file(d) for d in await service.file_soignant(session, u, tous, limite)]


@routeur.get("/dossiers/{dossier_id}", response_model=sd.DossierSoignant)
async def dossier(dossier_id: uuid.UUID, u: UtilisateurCourant, request: Request, session: Session) -> sd.DossierSoignant:
    d = await service.dossier_soignant(session, dossier_id, u)
    tracer(session, u.id, ActionJournal.CONSULTATION, d.id, adresse_ip(request))
    await session.commit()
    return presentation.dossier_soignant(d)


@routeur.get("/photos/{photo_id}", response_class=Response)
async def photo(photo_id: uuid.UUID, u: UtilisateurCourant, request: Request, session: Session) -> Response:
    """Image déchiffrée, jamais mise en cache."""
    p = await session.get(m.Photo, photo_id)
    if p is None or (p.televersement is not None and p.televersement.statut != "TERMINE"):
        raise ErreurMetier("Photo introuvable", 404, "INTROUVABLE")
    d = await service.dossier_soignant(session, p.dossier_id, u)
    donnees = await stockage().lire(p.cle_stockage)
    tracer(session, u.id, ActionJournal.CONSULTATION, d.id, adresse_ip(request), "photo")
    await session.commit()
    return Response(donnees, media_type=p.type_mime, headers={"Cache-Control": "no-store, private"})


@routeur.post("/dossiers/{dossier_id}/revues", response_model=sd.DossierSoignant)
async def reviser(
    dossier_id: uuid.UUID, donnees: sd.RevueEntree, u: UtilisateurCourant, request: Request, session: Session
) -> sd.DossierSoignant:
    """Relecture (dossier EN_RELECTURE) ou confirmation par le médecin (dossier ORIENTE).
    Une correction exige un motif et la nouvelle orientation."""
    d = await service.dossier_soignant(session, dossier_id, u)
    return presentation.dossier_soignant(await service.reviser(session, d, u, donnees, adresse_ip(request)))


@routeur.post("/dossiers/{dossier_id}/cloture", response_model=sd.DossierSoignant)
async def cloturer(dossier_id: uuid.UUID, u: UtilisateurCourant, request: Request, session: Session) -> sd.DossierSoignant:
    d = await service.dossier_soignant(session, dossier_id, u)
    return presentation.dossier_soignant(await service.cloturer(session, d, u, adresse_ip(request)))


@routeur.get("/dossiers/{dossier_id}/messages", response_model=list[sd.Message])
async def messages(dossier_id: uuid.UUID, u: UtilisateurCourant, session: Session) -> list[sd.Message]:
    d = await service.dossier_soignant(session, dossier_id, u)
    await service.marquer_lus(session, d, u)
    return [presentation.message(x) for x in d.messages]


@routeur.post(
    "/dossiers/{dossier_id}/messages",
    response_model=sd.Message,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.MESSAGE_ENVOYER))],
)
async def ecrire(
    dossier_id: uuid.UUID, donnees: sd.MessageEntree, u: UtilisateurCourant, request: Request, session: Session
) -> sd.Message:
    d = await service.dossier_soignant(session, dossier_id, u)
    tracer(session, u.id, ActionJournal.MODIFICATION, d.id, adresse_ip(request), "message")
    return presentation.message(await service.ajouter_message(session, d, u, donnees.contenu))


@routeur.get(
    "/rendez-vous", response_model=list[sd.RendezVous], dependencies=[Depends(exiger(P.RENDEZ_VOUS_TRAITER))]
)
async def rendez_vous(
    u: UtilisateurCourant,
    session: Session,
    ouverts: Annotated[bool, Query(description="Seulement les demandes ouvertes ou en cours")] = True,
) -> list[sd.RendezVous]:
    requete = select(m.DemandeRendezVous).order_by(m.DemandeRendezVous.date_demande)
    if ouverts:
        requete = requete.where(m.DemandeRendezVous.statut.in_([StatutDemande.OUVERTE, StatutDemande.EN_COURS]))
    resultat = []
    for r in await session.scalars(requete):
        d = await session.get(m.Dossier, r.dossier_id)
        if d is not None and (service.visible_pour(d, u) or r.medecin_id == u.id):
            resultat.append(presentation.rendez_vous(r, d))
    return resultat


@routeur.patch(
    "/rendez-vous/{rdv_id}", response_model=sd.RendezVous, dependencies=[Depends(exiger(P.RENDEZ_VOUS_TRAITER))]
)
async def traiter_rendez_vous(
    rdv_id: uuid.UUID, donnees: sd.RendezVousModification, u: UtilisateurCourant, request: Request, session: Session
) -> sd.RendezVous:
    r = await session.get(m.DemandeRendezVous, rdv_id)
    if r is None:
        raise ErreurMetier("Demande introuvable", 404, "INTROUVABLE")
    d = await service.dossier_soignant(session, r.dossier_id, u)
    if donnees.medecin_id is not None:
        if await session.get(m.Medecin, donnees.medecin_id) is None:
            raise ErreurMetier("Médecin inconnu", 422)
        r.medecin_id = donnees.medecin_id
    if donnees.statut is not None:
        r.statut = donnees.statut
    tracer(session, u.id, ActionJournal.MODIFICATION, d.id, adresse_ip(request), "rendez-vous")
    await session.commit()
    return presentation.rendez_vous(r, d)
