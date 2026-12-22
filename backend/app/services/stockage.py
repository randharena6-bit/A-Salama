"""Stockage chiffré des images, séparé de l'identité du patient.

Chaque objet est chiffré en AES-256-GCM et rangé sous une clé opaque
(photo.cle_stockage). Les morceaux d'un envoi en cours sont chiffrés aussi :
aucune image n'est écrite en clair sur le disque.

Cette implémentation écrit sur le système de fichiers local. Pour un stockage
d'objets (S3, MinIO…), écrire une autre classe avec les mêmes méthodes.
"""

import asyncio
import shutil
import uuid
from pathlib import Path

from app.config import parametres
from app.securite import chiffrer, dechiffrer


class StockageLocalChiffre:
    def __init__(self, racine: Path) -> None:
        self.objets = racine / "objets"
        self.envois = racine / "envois"

    # --- Objets définitifs -------------------------------------------------

    def _chemin(self, cle: str) -> Path:
        if not cle.replace("-", "").replace("_", "").isalnum():
            raise ValueError("clé de stockage invalide")
        return self.objets / cle[:2] / cle

    async def ecrire(self, cle: str, donnees: bytes) -> None:
        chemin = self._chemin(cle)
        chiffre = chiffrer(donnees, b"objet:" + cle.encode())

        def _ecrire() -> None:
            chemin.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
            temporaire = chemin.with_suffix(".tmp")
            temporaire.write_bytes(chiffre)
            temporaire.replace(chemin)

        await asyncio.to_thread(_ecrire)

    async def lire(self, cle: str) -> bytes:
        chiffre = await asyncio.to_thread(self._chemin(cle).read_bytes)
        return dechiffrer(chiffre, b"objet:" + cle.encode())

    async def effacer(self, cle: str) -> None:
        await asyncio.to_thread(self._chemin(cle).unlink, missing_ok=True)

    # --- Morceaux d'un envoi en cours ---------------------------------------

    def _dossier_envoi(self, photo_id: uuid.UUID) -> Path:
        return self.envois / str(photo_id)

    async def ecrire_morceau(self, photo_id: uuid.UUID, decalage: int, donnees: bytes) -> None:
        dossier = self._dossier_envoi(photo_id)
        chiffre = chiffrer(donnees, f"morceau:{photo_id}:{decalage}".encode())

        def _ecrire() -> None:
            dossier.mkdir(parents=True, exist_ok=True, mode=0o700)
            (dossier / f"{decalage:015d}").write_bytes(chiffre)

        await asyncio.to_thread(_ecrire)

    async def assembler(self, photo_id: uuid.UUID) -> bytes:
        dossier = self._dossier_envoi(photo_id)

        def _lire() -> bytes:
            parties = []
            for f in sorted(dossier.iterdir()):
                parties.append(dechiffrer(f.read_bytes(), f"morceau:{photo_id}:{int(f.name)}".encode()))
            return b"".join(parties)

        return await asyncio.to_thread(_lire)

    async def effacer_morceaux(self, photo_id: uuid.UUID) -> None:
        await asyncio.to_thread(shutil.rmtree, self._dossier_envoi(photo_id), ignore_errors=True)


def stockage() -> StockageLocalChiffre:
    return StockageLocalChiffre(parametres().dossier_stockage)
