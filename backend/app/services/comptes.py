"""Création et modification des comptes."""

import uuid
from collections.abc import Iterable

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models as m
from app.enums import Specialite, TypeConsentement, TypeUtilisateur
from app.erreurs import ErreurMetier
from app.permissions import ROLE_PAR_TYPE
from app.securite import chiffrer_secret_otp, hacher_mot_de_passe, nouveau_secret_otp, uri_otp


def normaliser_email(email: str) -> str:
    return email.strip().lower()


async def par_email(session: AsyncSession, email: str) -> m.Utilisateur | None:
    return await session.scalar(
        select(m.Utilisateur).where(func.lower(m.Utilisateur.email) == normaliser_email(email))
    )


async def _verifier_email_libre(session: AsyncSession, email: str) -> None:
    if await par_email(session, email) is not None:
        raise ErreurMetier("Un compte existe déjà avec cette adresse e-mail", code="EMAIL_PRIS")


async def roles(session: AsyncSession, codes: Iterable[str]) -> list[m.Role]:
    codes = set(codes)
    trouves = list(await session.scalars(select(m.Role).where(m.Role.code.in_(codes))))
    inconnus = codes - {r.code for r in trouves}
    if inconnus:
        raise ErreurMetier(f"Rôle inconnu : {', '.join(sorted(inconnus))}", statut=422)
    return trouves


async def creer_patient(
    session: AsyncSession,
    *,
    email: str,
    mot_de_passe: str,
    date_naissance,
    consentement_entrainement: bool,
    version_texte: str,
    langue: str = "fr",
    telephone: str | None = None,
    phototype=None,
) -> m.Utilisateur:
    await _verifier_email_libre(session, email)
    u = m.Utilisateur(
        type=TypeUtilisateur.PATIENT,
        email=normaliser_email(email),
        mot_de_passe_hash=hacher_mot_de_passe(mot_de_passe),
        roles=await roles(session, [ROLE_PAR_TYPE["PATIENT"]]),
        soignant=None,
        administrateur=None,
    )
    u.patient = m.Patient(
        date_naissance=date_naissance,
        langue=langue,
        telephone=telephone,
        phototype=phototype,
        consentements=[
            m.Consentement(type=TypeConsentement.UTILISATION_SERVICE, accorde=True, version_texte=version_texte),
            m.Consentement(
                type=TypeConsentement.REUTILISATION_ENTRAINEMENT,
                accorde=consentement_entrainement,
                version_texte=version_texte,
            ),
        ],
    )
    session.add(u)
    return u


async def creer_personnel(
    session: AsyncSession,
    *,
    type_: TypeUtilisateur,
    email: str,
    mot_de_passe: str,
    nom: str,
    prenom: str,
    profession: str | None = None,
    numero_ordre: str | None = None,
    etablissement_id: uuid.UUID | None = None,
    specialite: Specialite | None = None,
    accepte_teleexpertise: bool = False,
    disponible: bool = True,
    codes_roles: list[str] | None = None,
) -> tuple[m.Utilisateur, str]:
    """Crée un compte soignant, médecin ou administrateur. La double authentification
    est obligatoire : le secret est créé tout de suite et renvoyé une seule fois (URI otpauth)."""
    await _verifier_email_libre(session, email)
    if etablissement_id and await session.get(m.Etablissement, etablissement_id) is None:
        raise ErreurMetier("Établissement inconnu", statut=422)

    uid = uuid.uuid4()
    secret = nouveau_secret_otp()
    u = m.Utilisateur(
        id=uid,
        type=type_,
        email=normaliser_email(email),
        mot_de_passe_hash=hacher_mot_de_passe(mot_de_passe),
        double_auth_active=True,
        secret_otp_chiffre=chiffrer_secret_otp(secret, uid),
        roles=await roles(session, codes_roles or [ROLE_PAR_TYPE[type_.value]]),
        patient=None,
    )
    # Un administrateur a aussi une fiche soignant pour son nom ; il n'a pas accès aux dossiers sans rôle.
    u.soignant = m.Soignant(
        nom=nom,
        prenom=prenom,
        profession=profession or {"MEDECIN": "Médecin", "ADMINISTRATEUR": "Administrateur"}.get(type_, "Soignant"),
        numero_ordre=numero_ordre,
        etablissement_id=etablissement_id,
        medecin=m.Medecin(
            specialite=specialite, accepte_teleexpertise=accepte_teleexpertise, disponible=disponible
        )
        if type_ == TypeUtilisateur.MEDECIN
        else None,
    )
    u.administrateur = m.Administrateur() if type_ == TypeUtilisateur.ADMINISTRATEUR else None
    session.add(u)
    return u, uri_otp(secret, u.email)


def renouveler_double_auth(u: m.Utilisateur) -> str:
    secret = nouveau_secret_otp()
    u.secret_otp_chiffre = chiffrer_secret_otp(secret, u.id)
    u.double_auth_active = True
    return uri_otp(secret, u.email)
