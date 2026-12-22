"""Parcours du dossier (Docs/uml/08-etats-dossier.puml) : création, analyse,
orientation, revue, messages, clôture."""

import logging
import uuid
from datetime import datetime, timezone

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models as m
from app import permissions as P
from app.config import parametres
from app.db import FabriqueSession
from app.enums import (
    ActionJournal,
    DecisionRevue,
    Destination,
    NiveauUrgence,
    Specialite,
    StatutDossier,
    StatutTeleversement,
    TypeConsentement,
    TypeLesion,
    TypeRevue,
    TypeUtilisateur,
)
from app.erreurs import ErreurMetier
from app.schemas.dossiers import DossierCreation, RevueEntree
from app.services import notifications, regles
from app.services.analyse import analyseur
from app.services.journal import tracer
from app.services.orientation import (
    Description,
    Proposition,
    RegleDeclenchee,
    orientation_urgence,
    orienter,
)
from app.services.stockage import stockage

journal = logging.getLogger("asalama.dossiers")

STATUTS_A_TRAITER = (StatutDossier.EN_RELECTURE, StatutDossier.ORIENTE)
STATUTS_VUS_PAR_SOIGNANTS = (*STATUTS_A_TRAITER, StatutDossier.CONFIRME, StatutDossier.CORRIGE, StatutDossier.CLOS)


def maintenant() -> datetime:
    return datetime.now(timezone.utc)


async def charger(session: AsyncSession, dossier_id: uuid.UUID) -> m.Dossier | None:
    """Recharge le dossier et tout son contenu depuis la base."""
    return await session.scalar(
        select(m.Dossier).where(m.Dossier.id == dossier_id).execution_options(populate_existing=True)
    )


def _orientation(prop: Proposition, regle: m.RegleAlerte | None = None) -> m.Orientation:
    return m.Orientation(
        destination=prop.destination,
        delai=prop.delai,
        niveau=prop.niveau,
        raison=prop.raison,
        source=prop.source,
        regle=regle,
        regle_id=regle.id if regle else None,
    )


# ---------------------------------------------------------------------------
# Création
# ---------------------------------------------------------------------------


async def creer(session: AsyncSession, patient: m.Patient, donnees: DossierCreation) -> m.Dossier:
    p = parametres()
    if not patient.a_consenti(TypeConsentement.UTILISATION_SERVICE):
        raise ErreurMetier("Vous devez accepter les conditions du service", 403, "CONSENTEMENT_REQUIS")
    if patient.age() < 18:
        raise ErreurMetier("Le service est réservé aux adultes", 403, "MINEUR")

    jeu = await regles.jeu_actif(session)
    codes = {q.code for q in await regles.questions(session)}
    inconnues = set(donnees.reponses) - codes
    manquantes = codes - set(donnees.reponses)
    if inconnues:
        raise ErreurMetier(f"Question inconnue : {', '.join(sorted(inconnues))}", 422, "QUESTION_INCONNUE")
    if manquantes:
        raise ErreurMetier(
            f"Réponse manquante : {', '.join(sorted(manquantes))}", 422, "REPONSE_MANQUANTE"
        )

    regle = regles.regle_declenchee(jeu.regles, donnees.reponses)
    desc = donnees.description

    d = m.Dossier(
        patient_id=patient.utilisateur_id,
        patient=patient,
        version_regles=jeu.version,
        date_soumission=maintenant(),
        phototype=patient.phototype,
        zone_corps=donnees.zone,
        type_lesion=desc.type if desc else None,
        anciennete=desc.anciennete if desc else None,
        grain_change=desc.grain_change if desc and desc.type == TypeLesion.GRAIN_DE_BEAUTE else None,
        resiste_traitement=desc.resiste_traitement if desc else None,
        reponses=[m.ReponseAlerte(question_code=c, valeur=v) for c, v in donnees.reponses.items()],
        photos=[],
        orientations=[],
        revues=[],
        messages=[],
        rendez_vous=[],
        analyse=None,
    )

    if regle is not None:
        # Signe grave : consigne d'urgence immédiate, sans attendre la photo ni l'IA.
        prop = orientation_urgence(RegleDeclenchee(regle.id, regle.code, regle.situation))
        d.orientations.append(_orientation(prop, regle))
        d.niveau_urgence = NiveauUrgence.IMMEDIAT
        d.statut = StatutDossier.ORIENTE
    else:
        if donnees.zone is None or desc is None:
            raise ErreurMetier("Indiquez la zone du corps et décrivez le problème", 422, "DESCRIPTION_MANQUANTE")
        if not donnees.photos:
            raise ErreurMetier("Une photo est nécessaire", 422, "PHOTO_MANQUANTE")
        d.statut = StatutDossier.EN_ATTENTE_ENVOI

    if len(donnees.photos) > p.photos_max_par_dossier:
        raise ErreurMetier(f"{p.photos_max_par_dossier} photos au maximum", 422, "TROP_DE_PHOTOS")
    for ph in donnees.photos:
        if ph.taille_octets > p.taille_max_photo:
            raise ErreurMetier("La photo est trop lourde", 413, "PHOTO_TROP_LOURDE")
        c = ph.controle
        d.photos.append(
            m.Photo(
                empreinte_sha256=ph.empreinte_sha256,
                taille_octets=ph.taille_octets,
                type_mime=ph.type_mime,
                date_capture=ph.date_capture,
                metadonnees_supprimees=True,
                controle=m.ControleQualite(
                    nettete=c.nettete,
                    luminosite=c.luminosite,
                    cadrage=c.cadrage,
                    exploitable=c.exploitable,
                    conseil=c.conseil,
                    version_modele=c.version_modele,
                ),
                televersement=m.Televersement(taille_totale=ph.taille_octets),
            )
        )

    session.add(d)
    await session.commit()
    dossier = await charger(session, d.id)
    assert dossier is not None
    return dossier


# ---------------------------------------------------------------------------
# Analyse et orientation (tâche de fond, après l'envoi des photos)
# ---------------------------------------------------------------------------


async def dermatologue_disponible(session: AsyncSession, pays: str) -> bool:
    return bool(await session.scalar(select(func.dermatologue_disponible(pays))))


async def teleexpertise_disponible(session: AsyncSession) -> bool:
    return bool(
        await session.scalar(
            select(
                exists()
                .where(m.Medecin.specialite == Specialite.DERMATOLOGUE)
                .where(m.Medecin.accepte_teleexpertise)
                .where(m.Medecin.disponible)
                .where(m.Utilisateur.id == m.Medecin.soignant_id)
                .where(m.Utilisateur.actif)
            )
        )
    )


async def analyser_et_orienter(dossier_id: uuid.UUID) -> None:
    """Lancée en tâche de fond : ouvre sa propre session."""
    async with FabriqueSession() as session:
        await _analyser_et_orienter(session, dossier_id)


async def _analyser_et_orienter(session: AsyncSession, dossier_id: uuid.UUID) -> None:
    p = parametres()
    d = await charger(session, dossier_id)
    if d is None or d.statut != StatutDossier.EN_ANALYSE:
        return

    photos = [ph for ph in d.photos if ph.televersement is None or ph.televersement.statut == StatutTeleversement.TERMINE]
    description = Description(
        type=d.type_lesion or TypeLesion.AUTRE,
        anciennete=d.anciennete,  # type: ignore[arg-type]
        grain_change=bool(d.grain_change),
        resiste_traitement=bool(d.resiste_traitement),
    )

    resultat = None
    try:
        st = stockage()
        images = [await st.lire(ph.cle_stockage) for ph in photos]
        resultat = await analyseur().analyser(images, d.reponses_dict, description)
    except Exception:
        # Sans analyse, le moteur envoie le dossier en relecture par un soignant.
        journal.exception("Échec de l'analyse du dossier %s", d.code)

    if resultat is not None:
        d.analyse = m.AnalyseIA(
            dossier_id=d.id,
            version_modele=resultat.version_modele,
            incertitude=resultat.incertitude,
            urgence_suspectee=resultat.urgence_suspectee,
            niveau_estime=resultat.niveau_estime,
            scores=[m.ScoreCategorie(categorie=c, probabilite=pr) for c, pr in resultat.scores],
            photos=photos,
        )

    prop = orienter(
        regle=None,  # un signe grave aurait déjà orienté le dossier à sa création
        description=description,
        fievre=bool(d.reponses_dict.get("FIEVRE")),
        photo_exploitable=any(ph.controle is not None and ph.controle.exploitable for ph in photos),
        analyse=resultat,
        dermatologue_disponible=await dermatologue_disponible(session, p.pays),
        teleexpertise_disponible=await teleexpertise_disponible(session),
        seuil_incertitude=p.seuil_incertitude,
    )
    d.orientations.append(_orientation(prop))
    d.niveau_urgence = prop.niveau
    relecture = prop.destination == Destination.RELECTURE_SOIGNANT or (
        p.pilote_supervise and prop.destination != Destination.URGENCES
    )
    d.statut = StatutDossier.EN_RELECTURE if relecture else StatutDossier.ORIENTE
    await session.commit()

    if d.statut == StatutDossier.ORIENTE or prop.destination in (Destination.URGENCES, Destination.RELECTURE_SOIGNANT):
        await notifications.orientation_prete(d.patient, d.code)


# ---------------------------------------------------------------------------
# Espace soignant
# ---------------------------------------------------------------------------

_POIDS_DESTINATION = {
    Destination.URGENCES: 0,
    Destination.RELECTURE_SOIGNANT: 1,
    Destination.DERMATOLOGUE: 2,
    Destination.TELEEXPERTISE: 3,
    Destination.GENERALISTE: 4,
}
_POIDS_DELAI = {"IMMEDIAT": 0, "RAPIDE": 1, "A_FIXER_PAR_EQUIPE": 2, "RENDEZ_VOUS_PROGRAMME": 3, "QUELQUES_JOURS": 4}


def cle_urgence(d: m.Dossier) -> tuple:
    """Du plus urgent au moins urgent (src/domain/tri.ts). La relecture passe tôt, car l'IA a douté."""
    oc = d.orientation_courante
    if oc is None:
        return (9, 9, d.date_creation)
    return (_POIDS_DESTINATION[oc.destination], _POIDS_DELAI[oc.delai], d.date_soumission or d.date_creation)


def visible_pour(d: m.Dossier, u: m.Utilisateur) -> bool:
    """Accès limité aux soignants concernés."""
    perms = u.permissions
    if u.soignant is None or P.DOSSIER_LIRE_ASSIGNES not in perms:
        return False
    if d.statut not in STATUTS_VUS_PAR_SOIGNANTS:
        return False
    if d.statut == StatutDossier.EN_RELECTURE:
        return P.DOSSIER_RELIRE in perms
    if any(o.medecin_id == u.id for o in d.orientations):
        return True
    autorisees = {Destination.URGENCES, Destination.RELECTURE_SOIGNANT}
    med = u.soignant.medecin
    if med is not None and med.specialite == Specialite.DERMATOLOGUE:
        autorisees |= {Destination.DERMATOLOGUE, Destination.TELEEXPERTISE}
    elif med is not None:
        autorisees.add(Destination.GENERALISTE)
    return any(o.destination in autorisees for o in d.orientations)


async def file_soignant(session: AsyncSession, u: m.Utilisateur, tous: bool, limite: int) -> list[m.Dossier]:
    statuts = STATUTS_VUS_PAR_SOIGNANTS if tous else STATUTS_A_TRAITER
    dossiers = await session.scalars(
        select(m.Dossier)
        .where(m.Dossier.statut.in_(statuts))
        .order_by(m.Dossier.niveau_urgence.desc(), m.Dossier.date_soumission)
        .limit(limite * 4)
    )
    return sorted((d for d in dossiers if visible_pour(d, u)), key=cle_urgence)[:limite]


async def dossier_soignant(session: AsyncSession, dossier_id: uuid.UUID, u: m.Utilisateur) -> m.Dossier:
    d = await charger(session, dossier_id)
    if d is None or not visible_pour(d, u):
        raise ErreurMetier("Dossier introuvable", 404, "INTROUVABLE")
    return d


async def reviser(
    session: AsyncSession, d: m.Dossier, auteur: m.Utilisateur, donnees: RevueEntree, ip: str | None
) -> m.Dossier:
    soignant = auteur.soignant
    oc = d.orientation_courante
    assert soignant is not None
    if oc is None:
        raise ErreurMetier("Ce dossier n'a pas encore d'orientation", 409, "SANS_ORIENTATION")

    perms = auteur.permissions
    if d.statut == StatutDossier.EN_RELECTURE:
        if P.DOSSIER_RELIRE not in perms:
            raise ErreurMetier("Vous ne pouvez pas relire ce dossier", 403)
        en_doute = oc.destination == Destination.RELECTURE_SOIGNANT
        if en_doute and donnees.decision == DecisionRevue.CONFIRMEE:
            raise ErreurMetier("Choisissez l'orientation du patient", 422, "DESTINATION_REQUISE")
        type_revue = TypeRevue.RELECTURE_INCERTITUDE if en_doute else TypeRevue.VALIDATION_PILOTE
        nouveau_statut = StatutDossier.ORIENTE
    elif d.statut == StatutDossier.ORIENTE:
        if soignant.medecin is None or P.DOSSIER_CONFIRMER not in perms:
            raise ErreurMetier("Seul un médecin peut confirmer ou corriger l'orientation", 403)
        if donnees.decision == DecisionRevue.CORRIGEE and P.DOSSIER_CORRIGER not in perms:
            raise ErreurMetier("Vous ne pouvez pas corriger l'orientation", 403)
        type_revue = TypeRevue.CONFIRMATION_MEDECIN
        nouveau_statut = (
            StatutDossier.CONFIRME if donnees.decision == DecisionRevue.CONFIRMEE else StatutDossier.CORRIGE
        )
    else:
        raise ErreurMetier("Ce dossier n'attend pas de revue", 409, "STATUT")

    nouvelle: m.Orientation | None = None
    if donnees.decision == DecisionRevue.CORRIGEE:
        c = donnees.correction
        assert c is not None
        if c.medecin_id and await session.get(m.Medecin, c.medecin_id) is None:
            raise ErreurMetier("Médecin inconnu", 422)
        nouvelle = m.Orientation(
            destination=c.destination,
            delai=c.delai,
            niveau=c.niveau,
            raison=c.raison,
            source="SOIGNANT",
            regle=None,
            medecin_id=c.medecin_id,
        )
        d.orientations.append(nouvelle)
        d.niveau_urgence = c.niveau
        await session.flush()  # l'orientation doit exister avant la revue qui la cite

    d.revues.append(
        m.Revue(
            soignant_id=soignant.utilisateur_id,
            soignant=soignant,
            type=type_revue,
            decision=donnees.decision,
            motif=donnees.motif.strip() if donnees.motif else None,
            orientation_id=oc.id,
            orientation_produite_id=nouvelle.id if nouvelle else None,
        )
    )
    d.statut = nouveau_statut
    tracer(session, auteur.id, ActionJournal.MODIFICATION, d.id, ip, f"{type_revue} {donnees.decision}")
    await session.commit()

    if type_revue == TypeRevue.CONFIRMATION_MEDECIN:
        await notifications.dossier_mis_a_jour(d.patient, d.code)
    else:
        await notifications.orientation_prete(d.patient, d.code)
    resultat = await charger(session, d.id)
    assert resultat is not None
    return resultat


async def cloturer(session: AsyncSession, d: m.Dossier, auteur: m.Utilisateur, ip: str | None) -> m.Dossier:
    if d.statut not in (StatutDossier.CONFIRME, StatutDossier.CORRIGE):
        raise ErreurMetier("Seul un dossier confirmé ou corrigé peut être clos", 409, "STATUT")
    d.statut = StatutDossier.CLOS
    d.date_cloture = maintenant()
    tracer(session, auteur.id, ActionJournal.MODIFICATION, d.id, ip, "clôture")
    await session.commit()
    return d


# ---------------------------------------------------------------------------
# Messages
# ---------------------------------------------------------------------------


async def ajouter_message(session: AsyncSession, d: m.Dossier, auteur: m.Utilisateur, contenu: str) -> m.Message:
    if d.statut == StatutDossier.CLOS:
        raise ErreurMetier("Ce dossier est clos", 409, "CLOS")
    msg = m.Message(contenu=contenu.strip(), auteur=auteur, auteur_id=auteur.id)
    d.messages.append(msg)
    await session.commit()
    if auteur.type != TypeUtilisateur.PATIENT:
        await notifications.nouveau_message(d.patient, d.code)
    return msg


async def marquer_lus(session: AsyncSession, d: m.Dossier, lecteur: m.Utilisateur) -> None:
    """Marque comme lus les messages écrits par l'autre partie."""
    lecteur_est_patient = lecteur.type == TypeUtilisateur.PATIENT
    change = False
    for msg in d.messages:
        ecrit_par_patient = msg.auteur is not None and msg.auteur.type == TypeUtilisateur.PATIENT
        if not msg.lu and ecrit_par_patient != lecteur_est_patient:
            msg.lu = True
            msg.date_lecture = maintenant()
            change = True
    if change:
        await session.commit()
