"""Profil du patient, consentements et droits sur ses données."""

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import select

from app import models as m
from app import permissions as P
from app import presentation
from app.deps import PatientCourant, Session, adresse_ip, exiger
from app.enums import ActionJournal, StatutDemande, TypeConsentement
from app.erreurs import ErreurMetier
from app.schemas import comptes as sc
from app.services.journal import tracer

routeur = APIRouter(
    prefix="/moi", tags=["Patient"], dependencies=[Depends(exiger(P.DOSSIER_LIRE_LES_SIENS))]
)


@routeur.get("", response_model=sc.ProfilPatient)
async def profil(patient: PatientCourant) -> sc.ProfilPatient:
    return presentation.profil_patient(patient)


@routeur.patch("", response_model=sc.ProfilPatient)
async def modifier_profil(
    donnees: sc.ProfilPatientModification, patient: PatientCourant, session: Session
) -> sc.ProfilPatient:
    for champ, valeur in donnees.model_dump(exclude_unset=True).items():
        setattr(patient, champ, valeur)
    await session.commit()
    return presentation.profil_patient(patient)


@routeur.put("/jeton-push", status_code=status.HTTP_204_NO_CONTENT)
async def enregistrer_jeton_push(donnees: sc.JetonPush, patient: PatientCourant, session: Session) -> None:
    patient.jeton_push = donnees.jeton
    await session.commit()


@routeur.put("/consentements/{type_}", response_model=sc.ProfilPatient)
async def decider_consentement(
    type_: TypeConsentement, donnees: sc.ConsentementEntree, patient: PatientCourant, session: Session
) -> sc.ProfilPatient:
    """Enregistre une nouvelle décision ; la précédente est retirée mais gardée dans l'historique.
    Retirer le consentement au service empêche d'envoyer de nouvelles demandes."""
    actuel = patient.consentement_en_vigueur(type_)
    if actuel is not None:
        actuel.date_retrait = datetime.now(timezone.utc)
        await session.flush()  # libère l'index unique « un consentement en vigueur »
    patient.consentements.append(
        m.Consentement(type=type_, accorde=donnees.accorde, version_texte=donnees.version_texte)
    )
    await session.commit()
    return presentation.profil_patient(patient)


@routeur.get("/donnees")
async def exporter_donnees(patient: PatientCourant, request: Request, session: Session) -> dict[str, Any]:
    """Droit d'accès : toutes les données du patient, dans un format lisible."""
    dossiers = await session.scalars(
        select(m.Dossier).where(m.Dossier.patient_id == patient.utilisateur_id).order_by(m.Dossier.date_creation)
    )
    demandes = await session.scalars(
        select(m.DemandeDroits).where(m.DemandeDroits.patient_id == patient.utilisateur_id)
    )
    tracer(session, patient.utilisateur_id, ActionJournal.EXPORT, None, adresse_ip(request), "export patient")
    await session.commit()
    return {
        "profil": presentation.profil_patient(patient).model_dump(mode="json", by_alias=True),
        "dossiers": [presentation.dossier_patient(d).model_dump(mode="json", by_alias=True) for d in dossiers],
        "demandesDroits": [
            sc.DemandeDroits.model_validate(x).model_dump(mode="json", by_alias=True) for x in demandes
        ],
    }


@routeur.get("/demandes-droits", response_model=list[sc.DemandeDroits])
async def mes_demandes(patient: PatientCourant, session: Session) -> list[m.DemandeDroits]:
    return list(
        await session.scalars(
            select(m.DemandeDroits)
            .where(m.DemandeDroits.patient_id == patient.utilisateur_id)
            .order_by(m.DemandeDroits.date_demande.desc())
        )
    )


@routeur.post(
    "/demandes-droits",
    response_model=sc.DemandeDroits,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.DROITS_DEMANDER))],
)
async def demander(donnees: sc.DemandeDroitsEntree, patient: PatientCourant, session: Session) -> m.DemandeDroits:
    deja = await session.scalar(
        select(m.DemandeDroits).where(
            m.DemandeDroits.patient_id == patient.utilisateur_id,
            m.DemandeDroits.type == donnees.type,
            m.DemandeDroits.statut.in_([StatutDemande.OUVERTE, StatutDemande.EN_COURS]),
        )
    )
    if deja is not None:
        raise ErreurMetier("Une demande de ce type est déjà en cours", 409, "DEMANDE_EN_COURS")
    demande = m.DemandeDroits(patient_id=patient.utilisateur_id, type=donnees.type)
    session.add(demande)
    await session.commit()
    return demande
