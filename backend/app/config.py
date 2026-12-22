"""Paramètres lus dans l'environnement (préfixe ASALAMA_) ou dans le fichier .env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Parametres(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_prefix="ASALAMA_", extra="ignore")

    environnement: Literal["developpement", "production"] = "developpement"
    database_url: str = "postgresql+asyncpg://asalama:asalama@localhost:5432/asalama"
    # Sans pool de connexions (tests, outils en ligne de commande)
    pool_nul: bool = False

    # Clés secrètes : obligatoires, sans valeur par défaut
    cle_jwt: str = Field(min_length=32)
    cle_chiffrement: str  # 32 octets en base64 (AES-256-GCM)

    duree_acces_minutes: int = 30
    duree_rafraichissement_jours: int = 30
    emetteur_otp: str = "A-Salama"

    dossier_stockage: Path = Path("./stockage")
    taille_max_photo: int = 15 * 1024 * 1024
    taille_max_morceau: int = 5 * 1024 * 1024
    photos_max_par_dossier: int = 3

    seuil_incertitude: float = 0.35
    analyseur: Literal["simulation", "distant"] = "simulation"
    ia_url: str | None = None
    ia_delai_secondes: float = 60

    notifications: Literal["journal", "expo"] = "journal"
    pilote_supervise: bool = False
    pays: str = "MG"

    cors_origines: list[str] = []


@lru_cache
def parametres() -> Parametres:
    return Parametres()  # type: ignore[call-arg]
