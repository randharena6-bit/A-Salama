"""Dossiers du patient : envoi d'une demande, suivi, messages, rendez-vous."""

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy import select

from app import models as m
from app import permissions as P
from app import presentation
from app.deps import PatientCourant, Session, UtilisateurCourant, exiger
from app.erreurs import ErreurMetier
from app.schemas import dossiers as sd
from app.services import dossiers as service

routeur = APIRouter(
    prefix="/dossiers", tags=["Dossiers du patient"], dependencies=[Depends(exiger(P.DOSSIER_LIRE_LES_SIENS))]
)


async def dossier_du_patient(session: Session, dossier_id: uuid.UUID, patient: PatientCourant) -> m.Dossier:
    d = await service.charger(session, dossier_id)
    if d is None or d.patient_id != patient.utilisateur_id:
        raise ErreurMetier("Dossier introuvable", 404, "INTROUVABLE")
    return d


@routeur.post(
    "",
    response_model=sd.DossierPatient,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.DOSSIER_CREER))],
)
async def envoyer_demande(donnees: sd.DossierCreation, patient: PatientCourant, session: Session) -> sd.DossierPatient:
    """Envoie les réponses, la description et les informations des photos.

    - Signe grave déclaré : la consigne d'urgence est renvoyée tout de suite.
    - Sinon : chaque photo est ensuite envoyée par morceaux sur l'URL de son téléversement ;
      l'orientation arrive après l'analyse (statut ORIENTE ou EN_RELECTURE).
    """
    d = await service.creer(session, patient, donnees)
    return presentation.dossier_patient(d)


@routeur.get("", response_model=list[sd.DossierPatient])
async def mes_dossiers(patient: PatientCourant, session: Session) -> list[sd.DossierPatient]:
    dossiers = await session.scalars(
        select(m.Dossier)
        .where(m.Dossier.patient_id == patient.utilisateur_id)
        .order_by(m.Dossier.date_creation.desc())
    )
    return [presentation.dossier_patient(d) for d in dossiers]


@routeur.get("/{dossier_id}", response_model=sd.DossierPatient)
async def mon_dossier(dossier_id: uuid.UUID, patient: PatientCourant, session: Session) -> sd.DossierPatient:
    return presentation.dossier_patient(await dossier_du_patient(session, dossier_id, patient))


@routeur.get("/{dossier_id}/messages", response_model=list[sd.Message])
async def messages(
    dossier_id: uuid.UUID, patient: PatientCourant, u: UtilisateurCourant, session: Session
) -> list[sd.Message]:
    d = await dossier_du_patient(session, dossier_id, patient)
    await service.marquer_lus(session, d, u)
    return [presentation.message(x) for x in d.messages]


@routeur.post(
    "/{dossier_id}/messages",
    response_model=sd.Message,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.MESSAGE_ENVOYER))],
)
async def ecrire(
    dossier_id: uuid.UUID, donnees: sd.MessageEntree, patient: PatientCourant, u: UtilisateurCourant, session: Session
) -> sd.Message:
    d = await dossier_du_patient(session, dossier_id, patient)
    return presentation.message(await service.ajouter_message(session, d, u, donnees.contenu))


@routeur.post(
    "/{dossier_id}/rendez-vous",
    response_model=sd.RendezVous,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.RENDEZ_VOUS_DEMANDER))],
)
async def demander_rendez_vous(
    dossier_id: uuid.UUID, donnees: sd.RendezVousEntree, patient: PatientCourant, session: Session
) -> sd.RendezVous:
    d = await dossier_du_patient(session, dossier_id, patient)
    if any(r.statut in ("OUVERTE", "EN_COURS") for r in d.rendez_vous):
        raise ErreurMetier("Une demande de rendez-vous est déjà en cours", 409, "RDV_EN_COURS")
    rdv = m.DemandeRendezVous(type=donnees.type, moment=donnees.moment, creneau_souhaite=donnees.creneau_souhaite)
    d.rendez_vous.append(rdv)
    await session.commit()
    return presentation.rendez_vous(rdv, d)
