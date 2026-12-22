"""Mots de passe, jetons JWT, double authentification (TOTP) et chiffrement AES-256-GCM."""

import base64
import os
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import jwt
import pyotp
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import parametres

_hacheur = PasswordHasher()
# Hachage factice : la vérification prend le même temps qu'un compte existe ou non.
_HACHAGE_FACTICE = _hacheur.hash("mot-de-passe-factice-pour-egaliser-le-temps")


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    return _hacheur.hash(mot_de_passe)


def verifier_mot_de_passe(hachage: str | None, mot_de_passe: str) -> bool:
    try:
        return _hacheur.verify(hachage or _HACHAGE_FACTICE, mot_de_passe) and hachage is not None
    except (VerificationError, InvalidHashError):
        return False


# ---------------------------------------------------------------------------
# Chiffrement
# ---------------------------------------------------------------------------


def _cle() -> bytes:
    cle = base64.b64decode(parametres().cle_chiffrement)
    if len(cle) != 32:
        raise RuntimeError("ASALAMA_CLE_CHIFFREMENT doit contenir 32 octets encodés en base64")
    return cle


def chiffrer(donnees: bytes, contexte: bytes = b"") -> bytes:
    """Nonce (12 octets) + texte chiffré authentifié. Le contexte lie le chiffré à son usage."""
    nonce = os.urandom(12)
    return nonce + AESGCM(_cle()).encrypt(nonce, donnees, contexte)


def dechiffrer(donnees: bytes, contexte: bytes = b"") -> bytes:
    return AESGCM(_cle()).decrypt(donnees[:12], donnees[12:], contexte)


# ---------------------------------------------------------------------------
# Double authentification
# ---------------------------------------------------------------------------


def nouveau_secret_otp() -> str:
    return pyotp.random_base32()


def chiffrer_secret_otp(secret: str, utilisateur_id: uuid.UUID) -> bytes:
    return chiffrer(secret.encode(), b"otp:" + utilisateur_id.bytes)


def uri_otp(secret: str, email: str) -> str:
    return pyotp.TOTP(secret).provisioning_uri(name=email, issuer_name=parametres().emetteur_otp)


def verifier_code_otp(secret_chiffre: bytes, utilisateur_id: uuid.UUID, code: str) -> bool:
    secret = dechiffrer(secret_chiffre, b"otp:" + utilisateur_id.bytes).decode()
    return pyotp.TOTP(secret).verify(code.strip(), valid_window=1)


# ---------------------------------------------------------------------------
# Jetons
# ---------------------------------------------------------------------------

TypeJeton = Literal["acces", "rafraichissement"]


def creer_jeton(utilisateur_id: uuid.UUID, type_: TypeJeton, methodes: list[str]) -> tuple[str, int]:
    """Renvoie le jeton et sa durée de validité en secondes."""
    p = parametres()
    duree = (
        timedelta(minutes=p.duree_acces_minutes)
        if type_ == "acces"
        else timedelta(days=p.duree_rafraichissement_jours)
    )
    maintenant = datetime.now(timezone.utc)
    charge = {
        "sub": str(utilisateur_id),
        "typ": type_,
        "amr": methodes,  # méthodes d'authentification : pwd, otp
        "iat": maintenant,
        "exp": maintenant + duree,
        "jti": uuid.uuid4().hex,
    }
    return jwt.encode(charge, p.cle_jwt, algorithm="HS256"), int(duree.total_seconds())


def lire_jeton(jeton: str, type_attendu: TypeJeton) -> dict[str, Any]:
    """Lève jwt.InvalidTokenError si le jeton est invalide, expiré ou d'un autre type."""
    charge = jwt.decode(jeton, parametres().cle_jwt, algorithms=["HS256"], options={"require": ["exp", "sub"]})
    if charge.get("typ") != type_attendu:
        raise jwt.InvalidTokenError("type de jeton inattendu")
    return charge


# ---------------------------------------------------------------------------
# Limitation des tentatives de connexion (en mémoire, par processus)
# ---------------------------------------------------------------------------


class LimiteurTentatives:
    def __init__(self, maximum: int = 5, fenetre_secondes: int = 900) -> None:
        self.maximum = maximum
        self.fenetre = fenetre_secondes
        self._echecs: dict[str, deque[float]] = defaultdict(deque)

    def _purger(self, cle: str) -> deque[float]:
        echecs = self._echecs[cle]
        limite = time.monotonic() - self.fenetre
        while echecs and echecs[0] < limite:
            echecs.popleft()
        return echecs

    def bloque(self, cle: str) -> bool:
        return len(self._purger(cle)) >= self.maximum

    def echec(self, cle: str) -> None:
        self._purger(cle).append(time.monotonic())

    def reussite(self, cle: str) -> None:
        self._echecs.pop(cle, None)


limiteur_connexion = LimiteurTentatives()
