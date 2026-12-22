"""Administration : comptes et droits, établissements, annuaire, règles, journal,
qualité des orientations, demandes des patients sur leurs données."""

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import select, update

from app import models as m
from app import permissions as P
from app import presentation
from app.config import parametres
from app.deps import Session, UtilisateurCourant, adresse_ip, exiger
from app.enums import ActionJournal, Specialite, StatutDemande, TypeDemandeDroits, TypeUtilisateur
from app.erreurs import ErreurMetier
from app.schemas import admin as sa
from app.schemas import comptes as sc
from app.schemas import dossiers as sd
from app.services import comptes, qualite, regles
from app.services.journal import tracer
from app.services.stockage import stockage

routeur = APIRouter(prefix="/admin", tags=["Administration"])
annuaire = APIRouter(prefix="/annuaire", tags=["Annuaire des médecins"])

# ---------------------------------------------------------------------------
# Annuaire (consultable par les soignants)
# ---------------------------------------------------------------------------


@annuaire.get("", response_model=list[sc.MedecinAnnuaire], dependencies=[Depends(exiger(P.DOSSIER_LIRE_ASSIGNES))])
async def rechercher_medecins(
    session: Session,
    specialite: Specialite | None = None,
    pays: Annotated[str | None, Query(pattern=r"^[A-Z]{2}$")] = None,
    teleexpertise: bool | None = None,
) -> list[sc.MedecinAnnuaire]:
    requete = (
        select(m.Medecin)
        .join(m.Soignant, m.Soignant.utilisateur_id == m.Medecin.soignant_id)
        .join(m.Utilisateur, m.Utilisateur.id == m.Soignant.utilisateur_id)
        .outerjoin(m.Etablissement, m.Etablissement.id == m.Soignant.etablissement_id)
        .where(m.Medecin.disponible, m.Utilisateur.actif)
        .order_by(m.Soignant.nom)
    )
    if specialite:
        requete = requete.where(m.Medecin.specialite == specialite)
    if pays:
        requete = requete.where(m.Etablissement.pays == pays)
    if teleexpertise is not None:
        requete = requete.where(m.Medecin.accepte_teleexpertise == teleexpertise)
    return [
        sc.MedecinAnnuaire(
            medecin_id=med.soignant_id,
            prenom=med.soignant.prenom,
            nom=med.soignant.nom,
            specialite=med.specialite,
            accepte_teleexpertise=med.accepte_teleexpertise,
            etablissement=med.soignant.etablissement.nom if med.soignant.etablissement else None,
            pays=med.soignant.etablissement.pays if med.soignant.etablissement else None,
        )
        for med in await session.scalars(requete)
    ]


# ---------------------------------------------------------------------------
# Comptes
# ---------------------------------------------------------------------------

gerer_comptes = [Depends(exiger(P.COMPTE_GERER))]


async def _compte(session: Session, compte_id: uuid.UUID) -> m.Utilisateur:
    u = await session.get(m.Utilisateur, compte_id)
    if u is None:
        raise ErreurMetier("Compte introuvable", 404, "INTROUVABLE")
    return u


@routeur.get("/comptes", response_model=list[sc.Compte], dependencies=gerer_comptes)
async def lister_comptes(
    session: Session,
    type_: Annotated[TypeUtilisateur | None, Query(alias="type")] = None,
    actif: bool | None = None,
) -> list[sc.Compte]:
    requete = select(m.Utilisateur).where(m.Utilisateur.type != TypeUtilisateur.PATIENT).order_by(m.Utilisateur.email)
    if type_:
        requete = requete.where(m.Utilisateur.type == type_)
    if actif is not None:
        requete = requete.where(m.Utilisateur.actif == actif)
    return [presentation.compte(u) for u in await session.scalars(requete)]


@routeur.post("/comptes", response_model=sc.CompteCree, status_code=status.HTTP_201_CREATED, dependencies=gerer_comptes)
async def creer_compte(
    donnees: sc.CompteCreation, admin: UtilisateurCourant, request: Request, session: Session
) -> sc.CompteCree:
    if donnees.roles is not None and P.ROLE_GERER not in admin.permissions:
        raise ErreurMetier("Vous ne pouvez pas attribuer de rôles", 403)
    u, uri = await comptes.creer_personnel(
        session,
        type_=donnees.type,
        email=donnees.email,
        mot_de_passe=donnees.mot_de_passe,
        nom=donnees.nom,
        prenom=donnees.prenom,
        profession=donnees.profession,
        numero_ordre=donnees.numero_ordre,
        etablissement_id=donnees.etablissement_id,
        specialite=donnees.specialite,
        accepte_teleexpertise=donnees.accepte_teleexpertise,
        disponible=donnees.disponible,
        codes_roles=donnees.roles,
    )
    tracer(session, admin.id, ActionJournal.MODIFICATION, None, adresse_ip(request), f"création du compte {u.id}")
    await session.commit()
    return sc.CompteCree(compte=presentation.compte(u), otpauth_uri=uri)


@routeur.patch("/comptes/{compte_id}", response_model=sc.Compte, dependencies=gerer_comptes)
async def modifier_compte(
    compte_id: uuid.UUID, donnees: sc.CompteModification, admin: UtilisateurCourant, request: Request, session: Session
) -> sc.Compte:
    u = await _compte(session, compte_id)
    champs = donnees.model_dump(exclude_unset=True)
    if u.id == admin.id and champs.get("actif") is False:
        raise ErreurMetier("Vous ne pouvez pas désactiver votre propre compte", 409)
    if "actif" in champs:
        u.actif = champs["actif"]
    if "roles" in champs:
        if P.ROLE_GERER not in admin.permissions:
            raise ErreurMetier("Vous ne pouvez pas modifier les rôles", 403)
        if not champs["roles"]:
            raise ErreurMetier("Un compte a au moins un rôle", 422)
        u.roles = await comptes.roles(session, champs["roles"])
    s = u.soignant
    for champ in ("nom", "prenom", "profession", "numero_ordre", "etablissement_id"):
        if champ in champs:
            if s is None:
                raise ErreurMetier("Ce compte n'est pas un soignant", 422)
            if champ == "etablissement_id" and champs[champ] and not await session.get(m.Etablissement, champs[champ]):
                raise ErreurMetier("Établissement inconnu", 422)
            setattr(s, champ, champs[champ])
    for champ in ("specialite", "accepte_teleexpertise", "disponible"):
        if champ in champs:
            if s is None or s.medecin is None:
                raise ErreurMetier("Ce compte n'est pas un médecin", 422)
            if champs[champ] is not None:
                setattr(s.medecin, champ, champs[champ])
    tracer(session, admin.id, ActionJournal.MODIFICATION, None, adresse_ip(request), f"modification du compte {u.id}")
    await session.commit()
    return presentation.compte(u)


@routeur.post("/comptes/{compte_id}/double-auth", response_model=sc.DoubleAuthRenouvelee, dependencies=gerer_comptes)
async def renouveler_double_auth(
    compte_id: uuid.UUID, admin: UtilisateurCourant, request: Request, session: Session
) -> sc.DoubleAuthRenouvelee:
    """Nouveau secret, par exemple après la perte du téléphone. L'ancien code cesse de fonctionner."""
    u = await _compte(session, compte_id)
    if u.type == TypeUtilisateur.PATIENT:
        raise ErreurMetier("Réservé aux comptes des soignants", 422)
    uri = comptes.renouveler_double_auth(u)
    tracer(session, admin.id, ActionJournal.MODIFICATION, None, adresse_ip(request), f"double auth du compte {u.id}")
    await session.commit()
    return sc.DoubleAuthRenouvelee(otpauth_uri=uri)


# ---------------------------------------------------------------------------
# Rôles et établissements
# ---------------------------------------------------------------------------


@routeur.get("/roles", response_model=list[sc.Role], dependencies=[Depends(exiger(P.ROLE_GERER))])
async def lister_roles(session: Session) -> list[m.Role]:
    return list(await session.scalars(select(m.Role).order_by(m.Role.code)))


@routeur.put("/roles/{code}", response_model=sc.Role, dependencies=[Depends(exiger(P.ROLE_GERER))])
async def enregistrer_role(code: str, donnees: sc.RoleEntree, session: Session) -> m.Role:
    role = await session.get(m.Role, code)
    if role is None:
        role = m.Role(code=code)
        session.add(role)
    role.libelle = donnees.libelle
    role.permissions = sorted(set(donnees.permissions))
    await session.commit()
    return role


@routeur.get("/etablissements", response_model=list[sc.Etablissement], dependencies=gerer_comptes)
async def lister_etablissements(session: Session) -> list[m.Etablissement]:
    return list(await session.scalars(select(m.Etablissement).order_by(m.Etablissement.nom)))


@routeur.post(
    "/etablissements",
    response_model=sc.Etablissement,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.ANNUAIRE_GERER))],
)
async def creer_etablissement(donnees: sc.EtablissementEntree, session: Session) -> m.Etablissement:
    e = m.Etablissement(**donnees.model_dump())
    session.add(e)
    await session.commit()
    return e


# ---------------------------------------------------------------------------
# Règles d'alerte
# ---------------------------------------------------------------------------

gerer_regles = [Depends(exiger(P.REGLES_GERER))]


async def _jeu(session: Session, version: str) -> m.JeuRegles:
    jeu = await session.get(m.JeuRegles, version)
    if jeu is None:
        raise ErreurMetier("Jeu de règles introuvable", 404, "INTROUVABLE")
    return jeu


@routeur.get("/regles", response_model=list[sd.JeuRegles], dependencies=gerer_regles)
async def lister_jeux(session: Session) -> list[sd.JeuRegles]:
    jeux = await session.scalars(select(m.JeuRegles).order_by(m.JeuRegles.date_publication.desc()))
    return [presentation.jeu_regles(j) for j in jeux]


@routeur.post("/regles", response_model=sd.JeuRegles, status_code=status.HTTP_201_CREATED, dependencies=gerer_regles)
async def publier_jeu(donnees: sd.JeuReglesEntree, session: Session) -> sd.JeuRegles:
    """Nouvelle version, inactive et non validée tant que le comité médical ne l'a pas approuvée."""
    if await session.get(m.JeuRegles, donnees.version) is not None:
        raise ErreurMetier("Cette version existe déjà", 409)
    questions = {q.code: q for q in await regles.questions(session)}
    codes_regles = [r.code for r in donnees.regles]
    if len(set(codes_regles)) != len(codes_regles):
        raise ErreurMetier("Deux règles portent le même code", 422)
    jeu = m.JeuRegles(version=donnees.version, regles=[])
    for r in donnees.regles:
        condition = r.condition.model_dump(exclude_none=True)
        cites = regles.codes_cites(condition)
        inconnues = cites - questions.keys()
        if inconnues:
            raise ErreurMetier(f"Règle {r.code} : question inconnue {', '.join(sorted(inconnues))}", 422)
        jeu.regles.append(
            m.RegleAlerte(
                code=r.code,
                situation=r.situation,
                destination=r.destination,
                delai=r.delai,
                niveau=r.niveau,
                condition=condition,
                questions=[questions[c] for c in sorted(cites)],
            )
        )
    session.add(jeu)
    await session.commit()
    return presentation.jeu_regles(await _jeu(session, jeu.version))


@routeur.post("/regles/{version}/validation", response_model=sd.JeuRegles, dependencies=gerer_regles)
async def valider_jeu(version: str, admin: UtilisateurCourant, request: Request, session: Session) -> sd.JeuRegles:
    """Enregistre l'approbation du comité médical."""
    jeu = await _jeu(session, version)
    jeu.valide_par_comite = True
    jeu.date_validation = datetime.now(timezone.utc)
    for r in jeu.regles:
        r.validee_par_comite = True
    tracer(session, admin.id, ActionJournal.MODIFICATION, None, adresse_ip(request), f"validation règles {version}")
    await session.commit()
    return presentation.jeu_regles(jeu)


@routeur.post("/regles/{version}/activation", response_model=sd.JeuRegles, dependencies=gerer_regles)
async def activer_jeu(version: str, admin: UtilisateurCourant, request: Request, session: Session) -> sd.JeuRegles:
    jeu = await _jeu(session, version)
    if parametres().environnement == "production" and not jeu.valide_par_comite:
        raise ErreurMetier("En production, seul un jeu validé par le comité médical peut être activé", 409)
    await session.execute(update(m.JeuRegles).where(m.JeuRegles.actif).values(actif=False))
    await session.flush()
    jeu.actif = True
    tracer(session, admin.id, ActionJournal.MODIFICATION, None, adresse_ip(request), f"activation règles {version}")
    await session.commit()
    await session.refresh(jeu)
    return presentation.jeu_regles(jeu)


# ---------------------------------------------------------------------------
# Journal et qualité
# ---------------------------------------------------------------------------


@routeur.get("/journal", response_model=list[sa.EntreeJournal], dependencies=[Depends(exiger(P.JOURNAL_CONSULTER))])
async def journal(
    session: Session,
    dossier_id: uuid.UUID | None = None,
    utilisateur_id: uuid.UUID | None = None,
    action: Annotated[ActionJournal | None, Query()] = None,
    limite: Annotated[int, Query(ge=1, le=1000)] = 200,
) -> list[sa.EntreeJournal]:
    requete = select(m.EntreeJournal).order_by(m.EntreeJournal.id.desc()).limit(limite)
    if dossier_id:
        requete = requete.where(m.EntreeJournal.dossier_id == dossier_id)
    if utilisateur_id:
        requete = requete.where(m.EntreeJournal.utilisateur_id == utilisateur_id)
    if action:
        requete = requete.where(m.EntreeJournal.action == action)
    return [
        sa.EntreeJournal(
            id=e.id,
            utilisateur_id=e.utilisateur_id,
            dossier_id=e.dossier_id,
            action=e.action,
            horodatage=e.horodatage,
            adresse_ip=str(e.adresse_ip) if e.adresse_ip else None,
            detail=e.detail,
        )
        for e in await session.scalars(requete)
    ]


def _periode(debut: date | None, fin: date | None) -> tuple[date, date]:
    fin = fin or date.today()
    debut = debut or fin - timedelta(days=90)
    if debut > fin:
        raise ErreurMetier("Le début de la période doit précéder sa fin", 422)
    return debut, fin


@routeur.get("/qualite", response_model=sa.Qualite, dependencies=[Depends(exiger(P.QUALITE_CONSULTER))])
async def indicateurs(session: Session, debut: date | None = None, fin: date | None = None) -> sa.Qualite:
    """Indicateurs du cahier des charges sur la période (90 derniers jours par défaut)."""
    return await qualite.calculer(session, *_periode(debut, fin))


@routeur.post(
    "/qualite/rapports",
    response_model=sa.RapportQualite,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(exiger(P.QUALITE_CONSULTER))],
)
async def enregistrer_rapport(
    admin: UtilisateurCourant, session: Session, debut: date | None = None, fin: date | None = None
) -> m.RapportQualite:
    r = qualite.rapport(await qualite.calculer(session, *_periode(debut, fin)), admin.id)
    session.add(r)
    await session.commit()
    return r


@routeur.get(
    "/qualite/rapports", response_model=list[sa.RapportQualite], dependencies=[Depends(exiger(P.QUALITE_CONSULTER))]
)
async def lister_rapports(session: Session) -> list[m.RapportQualite]:
    return list(await session.scalars(select(m.RapportQualite).order_by(m.RapportQualite.date_calcul.desc())))


# ---------------------------------------------------------------------------
# Droits des patients
# ---------------------------------------------------------------------------

traiter_droits = [Depends(exiger(P.DROITS_TRAITER))]


@routeur.get("/demandes-droits", response_model=list[sc.DemandeDroits], dependencies=traiter_droits)
async def lister_demandes(session: Session, ouvertes: bool = True) -> list[m.DemandeDroits]:
    requete = select(m.DemandeDroits).order_by(m.DemandeDroits.date_demande)
    if ouvertes:
        requete = requete.where(m.DemandeDroits.statut.in_([StatutDemande.OUVERTE, StatutDemande.EN_COURS]))
    return list(await session.scalars(requete))


@routeur.post("/demandes-droits/{demande_id}/traitement", status_code=status.HTTP_204_NO_CONTENT, dependencies=traiter_droits)
async def traiter_demande(
    demande_id: uuid.UUID, donnees: sc.TraitementDemande, admin: UtilisateurCourant, request: Request, session: Session
) -> None:
    """Accès : le patient télécharge ses données depuis /api/moi/donnees.
    Suppression acceptée : le compte, ses dossiers et ses images sont effacés.
    Le journal d'audit garde la trace de la suppression, sans donnée personnelle."""
    demande = await session.get(m.DemandeDroits, demande_id)
    if demande is None or demande.statut not in (StatutDemande.OUVERTE, StatutDemande.EN_COURS):
        raise ErreurMetier("Demande introuvable ou déjà traitée", 404, "INTROUVABLE")
    ip = adresse_ip(request)
    maintenant = datetime.now(timezone.utc)

    if not donnees.accepter or demande.type == TypeDemandeDroits.ACCES:
        demande.statut = StatutDemande.TRAITEE if donnees.accepter else StatutDemande.REFUSEE
        demande.date_traitement = maintenant
        demande.traitee_par = admin.id
        tracer(session, admin.id, ActionJournal.MODIFICATION, None, ip, f"demande {demande.type} {demande.statut}")
        await session.commit()
        return

    patient_id = demande.patient_id
    lignes = (
        await session.execute(
            select(m.Dossier.id, m.Photo.cle_stockage)
            .outerjoin(m.Photo, m.Photo.dossier_id == m.Dossier.id)
            .where(m.Dossier.patient_id == patient_id)
        )
    ).all()
    for dossier_id in {ligne[0] for ligne in lignes}:
        tracer(session, admin.id, ActionJournal.SUPPRESSION, dossier_id, ip, "suppression demandée par le patient")
    tracer(session, admin.id, ActionJournal.SUPPRESSION, None, ip, f"compte patient {patient_id} supprimé")
    patient = await session.get(m.Utilisateur, patient_id)
    if patient is not None:
        await session.delete(patient)
    await session.commit()

    st = stockage()
    for _, cle in lignes:
        if cle:
            await st.effacer(cle)
