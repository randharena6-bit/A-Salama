"""Analyse de l'image (composant IAnalyseurImage).

- AnalyseurSimule : reprend src/domain/simulation.ts. Il NE regarde PAS l'image.
  Prototype seulement, jamais avec des patients.
- AnalyseurDistant : appelle le service IA (PyTorch) sur le réseau interne.
"""

import hashlib
import json
from collections.abc import Mapping
from typing import Protocol

import httpx

from app.config import parametres
from app.enums import Anciennete, NiveauUrgence, TypeLesion
from app.services.orientation import Description, ResultatAnalyse


class AnalyseurImage(Protocol):
    async def analyser(
        self, images: list[bytes], reponses: Mapping[str, bool], description: Description | None
    ) -> ResultatAnalyse: ...


class AnalyseurSimule:
    CATEGORIES = {
        TypeLesion.GRAIN_DE_BEAUTE: ["Lésion pigmentée", "Kératose", "Autre"],
        TypeLesion.ERUPTION: ["Eczéma", "Infection fongique", "Autre éruption"],
        TypeLesion.BOUTON_PLAIE: ["Infection bactérienne", "Piqûre", "Autre"],
        TypeLesion.AUTRE: ["Autre", "Non classé", "Lésion inflammatoire"],
    }

    async def analyser(
        self, images: list[bytes], reponses: Mapping[str, bool], description: Description | None
    ) -> ResultatAnalyse:
        type_ = description.type if description else TypeLesion.AUTRE
        empreinte = hashlib.sha256(b"".join(images) + type_.encode()).digest()
        x = int.from_bytes(empreinte[:4], "big") / 0xFFFFFFFF
        if type_ == TypeLesion.GRAIN_DE_BEAUTE:
            niveau = NiveauUrgence.RAPIDE
        elif description and description.anciennete == Anciennete.PLUS_MOIS:
            niveau = NiveauUrgence.PROGRAMME
        else:
            niveau = NiveauUrgence.FAIBLE
        p1 = 0.45 + x * 0.35
        p2 = (1 - p1) * 0.6
        probabilites = [p1, p2, 1 - p1 - p2]
        return ResultatAnalyse(
            version_modele="simulation-0.1",
            incertitude=round(0.15 + (1 - x) * 0.3, 4),
            urgence_suspectee=False,
            niveau_estime=niveau,
            scores=list(zip(self.CATEGORIES[type_], probabilites, strict=True)),
        )


class AnalyseurDistant:
    """Contrat attendu du service IA :

    POST {ia_url}/analyser, multipart : images (un ou plusieurs fichiers), contexte (JSON)
    Réponse : {"versionModele", "incertitude", "urgenceSuspectee", "niveauEstime",
               "scores": [{"categorie", "probabilite"}]}
    """

    def __init__(self, url: str, delai: float) -> None:
        self.url = url.rstrip("/")
        self.delai = delai

    async def analyser(
        self, images: list[bytes], reponses: Mapping[str, bool], description: Description | None
    ) -> ResultatAnalyse:
        contexte = {
            "reponses": dict(reponses),
            "description": description and {
                "type": description.type,
                "anciennete": description.anciennete,
                "grainChange": description.grain_change,
                "resisteTraitement": description.resiste_traitement,
            },
        }
        fichiers = [("images", (f"image-{i}.jpg", img, "image/jpeg")) for i, img in enumerate(images)]
        async with httpx.AsyncClient(timeout=self.delai) as client:
            r = await client.post(
                f"{self.url}/analyser", files=fichiers, data={"contexte": json.dumps(contexte)}
            )
            r.raise_for_status()
            d = r.json()
        return ResultatAnalyse(
            version_modele=str(d["versionModele"]),
            incertitude=float(d["incertitude"]),
            urgence_suspectee=bool(d["urgenceSuspectee"]),
            niveau_estime=NiveauUrgence(d["niveauEstime"]),
            scores=[(s["categorie"], float(s["probabilite"])) for s in d.get("scores", [])],
        )


def analyseur() -> AnalyseurImage:
    p = parametres()
    if p.analyseur == "distant":
        if not p.ia_url:
            raise RuntimeError("ASALAMA_IA_URL est requis avec ASALAMA_ANALYSEUR=distant")
        return AnalyseurDistant(p.ia_url, p.ia_delai_secondes)
    return AnalyseurSimule()
