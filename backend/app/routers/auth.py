"""Inscription des patients, connexion (double authentification des soignants), jetons."""

import uuid
from datetime import date, datetime, timezone

import jwt
from fastapi import APIRouter, HTTPException, Request, status

from app import presentation
from app.deps import Session, UtilisateurCourant, adresse_ip
from app.erreurs import ErreurMetier
from app.models import Utilisateur
from app.schemas import comptes as sc
from app.securite import (
    creer_jeton,
    hacher_mot_de_passe,
    limiteur_connexion,
    lire_jeton,
    verifier_code_otp,
    verifier_mot_de_passe,
)
from app.services import comptes

routeur = APIRouter(prefix="/auth", tags=["Authentification"])


def _jetons(u: Utilisateur, methodes: list[str]) -> sc.Jetons:
    acces, duree = creer_jeton(u.id, "acces", methodes)
    rafraichissement, _ = creer_jeton(u.id, "rafraichissement", methodes)
    return sc.Jetons(jeton_acces=acces, jeton_rafraichissement=rafraichissement, expire_dans=duree)


def _age(naissance: date) -> int:
    t = date.today()
    return t.year - naissance.year - ((t.month, t.day) < (naissance.month, naissance.day))


@routeur.post("/inscription", response_model=sc.Jetons, status_code=status.HTTP_201_CREATED)
async def inscrire_patient(donnees: sc.InscriptionPatient, session: Session) -> sc.Jetons:
    """Crée un compte patient avec son consentement. Réservé aux adultes."""
    if donnees.date_naissance > date.today() or _age(donnees.date_naissance) > 120:
        raise ErreurMetier("Date de naissance invalide", 422)
    if _age(donnees.date_naissance) < 18:
        raise ErreurMetier("Le service est réservé aux personnes de 18 ans ou plus", 403, "MINEUR")
    u = await comptes.creer_patient(
        session,
        email=donnees.email,
        mot_de_passe=donnees.mot_de_passe,
        date_naissance=donnees.date_naissance,
        consentement_entrainement=donnees.consentement_entrainement,
        version_texte=donnees.version_texte_consentement,
        langue=donnees.langue,
        telephone=donnees.telephone,
        phototype=donnees.phototype,
    )
    await session.commit()
    return _jetons(u, ["pwd"])


@routeur.post("/connexion", response_model=sc.Jetons)
async def se_connecter(donnees: sc.Connexion, request: Request, session: Session) -> sc.Jetons:
    cle = f"{comptes.normaliser_email(donnees.email)}|{adresse_ip(request)}"
    if limiteur_connexion.bloque(cle):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Trop de tentatives. Réessayez dans 15 minutes.")

    u = await comptes.par_email(session, donnees.email)
    if not verifier_mot_de_passe(u.mot_de_passe_hash if u else None, donnees.mot_de_passe) or u is None:
        limiteur_connexion.echec(cle)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Adresse e-mail ou mot de passe incorrect")
    if not u.actif:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce compte est désactivé")

    methodes = ["pwd"]
    if u.double_auth_active:
        if not donnees.code_otp:
            raise ErreurMetier("Saisissez le code de votre application d'authentification", 401, "CODE_OTP_REQUIS")
        if not u.secret_otp_chiffre or not verifier_code_otp(u.secret_otp_chiffre, u.id, donnees.code_otp):
            limiteur_connexion.echec(cle)
            raise ErreurMetier("Code de vérification incorrect", 401, "CODE_OTP_INCORRECT")
        methodes.append("otp")

    limiteur_connexion.reussite(cle)
    u.derniere_connexion = datetime.now(timezone.utc)
    await session.commit()
    return _jetons(u, methodes)


@routeur.post("/rafraichir", response_model=sc.Jetons)
async def rafraichir(donnees: sc.Rafraichissement, session: Session) -> sc.Jetons:
    try:
        charge = lire_jeton(donnees.jeton_rafraichissement, "rafraichissement")
        u = await session.get(Utilisateur, uuid.UUID(charge["sub"]))
    except (jwt.InvalidTokenError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Jeton invalide ou expiré") from None
    if u is None or not u.actif:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Compte inconnu ou désactivé")
    return _jetons(u, list(charge.get("amr", ["pwd"])))


@routeur.get("/moi", response_model=sc.Compte)
async def moi(u: UtilisateurCourant) -> sc.Compte:
    return presentation.compte(u)


@routeur.post("/mot-de-passe", status_code=status.HTTP_204_NO_CONTENT)
async def changer_mot_de_passe(donnees: sc.ChangementMotDePasse, u: UtilisateurCourant, session: Session) -> None:
    if not verifier_mot_de_passe(u.mot_de_passe_hash, donnees.ancien):
        raise ErreurMetier("Mot de passe actuel incorrect", 403)
    u.mot_de_passe_hash = hacher_mot_de_passe(donnees.nouveau)
    await session.commit()
