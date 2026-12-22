"""Moteur d'orientation : combine règles, contrôle de la photo et analyse IA.

Même logique que src/domain/orientation.ts. Il retient toujours le niveau le
plus prudent : l'IA peut relever le niveau, jamais l'abaisser.
Fonctions pures, sans base de données, pour être testées seules.
"""

from dataclasses import dataclass, field
from uuid import UUID

from app.enums import (
    Anciennete,
    DelaiConseille,
    Destination,
    NiveauUrgence,
    SourceOrientation,
    TypeLesion,
    plus_prudent,
)


@dataclass(frozen=True)
class Description:
    type: TypeLesion
    anciennete: Anciennete
    grain_change: bool = False
    resiste_traitement: bool = False


@dataclass(frozen=True)
class RegleDeclenchee:
    id: UUID | None
    code: str
    situation: str


@dataclass(frozen=True)
class ResultatAnalyse:
    version_modele: str
    incertitude: float
    urgence_suspectee: bool
    niveau_estime: NiveauUrgence
    scores: list[tuple[str, float]] = field(default_factory=list)


@dataclass(frozen=True)
class Proposition:
    destination: Destination
    delai: DelaiConseille
    niveau: NiveauUrgence
    raison: str
    source: SourceOrientation
    regle: RegleDeclenchee | None = None


DEPUIS_NIVEAU: dict[NiveauUrgence, tuple[Destination, DelaiConseille]] = {
    NiveauUrgence.IMMEDIAT: (Destination.URGENCES, DelaiConseille.IMMEDIAT),
    NiveauUrgence.RAPIDE: (Destination.DERMATOLOGUE, DelaiConseille.RAPIDE),
    NiveauUrgence.PROGRAMME: (Destination.DERMATOLOGUE, DelaiConseille.RENDEZ_VOUS_PROGRAMME),
    NiveauUrgence.FAIBLE: (Destination.GENERALISTE, DelaiConseille.QUELQUES_JOURS),
    NiveauUrgence.NON_EVALUE: (Destination.RELECTURE_SOIGNANT, DelaiConseille.A_FIXER_PAR_EQUIPE),
}

M = SourceOrientation.MOTEUR_ORIENTATION


def orientation_urgence(regle: RegleDeclenchee) -> Proposition:
    """Orientation immédiate quand un signe grave est déclaré, avant toute photo."""
    situation = regle.situation[:1].lower() + regle.situation[1:]
    return Proposition(
        destination=Destination.URGENCES,
        delai=DelaiConseille.IMMEDIAT,
        niveau=NiveauUrgence.IMMEDIAT,
        raison=f"Vous avez signalé un signe grave : {situation}.",
        source=SourceOrientation.REGLE_ALERTE,
        regle=regle,
    )


def niveau_description(d: Description, fievre: bool) -> tuple[NiveauUrgence, str]:
    """Niveau déduit des réponses sur la lésion (règles du comité, sans IA)."""
    if d.type == TypeLesion.ERUPTION and fievre:
        return NiveauUrgence.IMMEDIAT, "Une éruption accompagnée de fièvre doit être vue sans attendre."
    if d.type == TypeLesion.GRAIN_DE_BEAUTE and d.grain_change:
        return (
            NiveauUrgence.RAPIDE,
            "Un grain de beauté qui change, saigne ou diffère des autres doit être examiné par un dermatologue.",
        )
    if d.resiste_traitement or d.anciennete == Anciennete.PLUS_MOIS:
        return (
            NiveauUrgence.PROGRAMME,
            "Le problème dure ou revient malgré un traitement : un dermatologue peut chercher la cause.",
        )
    return (
        NiveauUrgence.FAIBLE,
        "Le problème est récent et vous n’avez signalé aucun signe d’alerte : un généraliste peut vous examiner.",
    )


def orienter(
    *,
    regle: RegleDeclenchee | None,
    description: Description,
    fievre: bool,
    photo_exploitable: bool,
    analyse: ResultatAnalyse | None,
    dermatologue_disponible: bool,
    teleexpertise_disponible: bool,
    seuil_incertitude: float,
) -> Proposition:
    if regle is not None:
        return orientation_urgence(regle)

    niveau_base, raison_base = niveau_description(description, fievre)
    if niveau_base == NiveauUrgence.IMMEDIAT:
        return Proposition(Destination.URGENCES, DelaiConseille.IMMEDIAT, NiveauUrgence.IMMEDIAT, raison_base, M)

    if analyse is not None and analyse.urgence_suspectee:
        return Proposition(
            Destination.URGENCES,
            DelaiConseille.IMMEDIAT,
            NiveauUrgence.IMMEDIAT,
            "L’analyse de la photo montre des signes qui demandent d’être vus sans attendre.",
            M,
        )

    if not photo_exploitable or analyse is None or analyse.incertitude > seuil_incertitude:
        return Proposition(
            Destination.RELECTURE_SOIGNANT,
            DelaiConseille.A_FIXER_PAR_EQUIPE,
            niveau_base,
            "La photo ne permet pas une orientation fiable : un soignant va regarder votre dossier.",
            M,
        )

    niveau = plus_prudent(niveau_base, analyse.niveau_estime)
    destination, delai = DEPUIS_NIVEAU[niveau]
    raison = raison_base if niveau == niveau_base else "L’analyse de la photo conseille un avis plus rapide."

    # Sans dermatologue accessible : téléexpertise, sinon généraliste.
    if destination == Destination.DERMATOLOGUE and not dermatologue_disponible:
        if teleexpertise_disponible:
            destination = Destination.TELEEXPERTISE
            raison += " Aucun dermatologue n’est disponible près de vous : votre dossier lui est envoyé à distance."
        else:
            destination = Destination.GENERALISTE
            raison += " Aucun dermatologue n’est disponible : un généraliste vous examinera en premier."

    return Proposition(destination, delai, niveau, raison, M)
