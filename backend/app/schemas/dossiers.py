import datetime as dt
import uuid
from typing import Literal

from pydantic import Field, model_validator

from app.enums import (
    Anciennete,
    DecisionRevue,
    DelaiConseille,
    Destination,
    MomentRendezVous,
    NiveauUrgence,
    Phototype,
    SourceOrientation,
    StatutDemande,
    StatutDossier,
    StatutTeleversement,
    TypeLesion,
    TypeRendezVous,
    TypeRevue,
    ZoneCorps,
)
from app.schemas.commun import Modele

Taux = Field(ge=0, le=1)

# --- Règles d'alerte (fichier regles-alerte.json du téléphone) -------------------


class Condition(Modele):
    toutes: list[str] = []
    une_parmi: list[str] | None = None

    @model_validator(mode="after")
    def _non_vide(self) -> "Condition":
        if not self.toutes and not self.une_parmi:
            raise ValueError("Une condition doit citer au moins une question")
        return self


class Question(Modele):
    code: str
    question: str
    aide: str | None
    ordre: int


class Regle(Modele):
    code: str
    situation: str
    destination: Destination
    delai: DelaiConseille
    niveau: NiveauUrgence
    condition: Condition


class JeuRegles(Modele):
    version: str
    valide_par_comite: bool
    date_validation: dt.datetime | None = None
    actif: bool
    questions: list[Question] = []
    regles: list[Regle]


class JeuReglesEntree(Modele):
    version: str = Field(min_length=1, max_length=50)
    regles: list[Regle] = Field(min_length=1)


# --- Création d'un dossier par le patient -------------------------------------------


class ControleEntree(Modele):
    nettete: float = Taux
    luminosite: float = Taux
    cadrage: float = Taux
    exploitable: bool
    conseil: str | None = Field(None, max_length=500)
    version_modele: str = Field(max_length=50)


class PhotoEntree(Modele):
    empreinte_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    taille_octets: int = Field(gt=0)
    date_capture: dt.datetime
    type_mime: Literal["image/jpeg", "image/png", "image/webp"] = "image/jpeg"
    # Le téléphone confirme avoir retiré le GPS et les métadonnées.
    metadonnees_supprimees: Literal[True]
    controle: ControleEntree


class DescriptionEntree(Modele):
    type: TypeLesion
    anciennete: Anciennete
    grain_change: bool | None = None
    resiste_traitement: bool = False


class DossierCreation(Modele):
    # Version des règles utilisée sur le téléphone, pour information : le serveur réévalue.
    version_regles: str | None = None
    reponses: dict[str, bool]
    zone: ZoneCorps | None = None
    description: DescriptionEntree | None = None
    photos: list[PhotoEntree] = Field(default_factory=list, max_length=3)


# --- Sorties ---------------------------------------------------------------------------


class Orientation(Modele):
    id: uuid.UUID
    destination: Destination
    delai: DelaiConseille
    niveau: NiveauUrgence
    raison: str
    source: SourceOrientation
    date: dt.datetime
    regle: str | None = None
    rappel_aggravation: bool
    medecin_id: uuid.UUID | None = None


class Controle(Modele):
    nettete: float
    luminosite: float
    cadrage: float
    exploitable: bool
    conseil: str | None = None


class Televersement(Modele):
    statut: StatutTeleversement
    octets_envoyes: int
    taille_totale: int
    url: str


class Photo(Modele):
    id: uuid.UUID
    date_capture: dt.datetime
    controle: Controle | None = None
    televersement: Televersement | None = None
    url: str | None = None  # image déchiffrée (espace soignant)


class Description(Modele):
    type: TypeLesion
    anciennete: Anciennete
    grain_change: bool | None = None
    resiste_traitement: bool


class Message(Modele):
    id: uuid.UUID
    auteur: Literal["PATIENT", "SOIGNANT"]
    nom_auteur: str
    contenu: str
    date: dt.datetime
    lu: bool


class MessageEntree(Modele):
    contenu: str = Field(min_length=1, max_length=2000)


class RendezVous(Modele):
    id: uuid.UUID
    type: TypeRendezVous
    moment: MomentRendezVous
    creneau_souhaite: dt.datetime | None = None
    statut: StatutDemande
    date: dt.datetime
    medecin_id: uuid.UUID | None = None
    dossier_id: uuid.UUID | None = None
    code_dossier: str | None = None


class RendezVousEntree(Modele):
    type: TypeRendezVous
    moment: MomentRendezVous = MomentRendezVous.INDIFFERENT
    creneau_souhaite: dt.datetime | None = None


class RendezVousModification(Modele):
    statut: StatutDemande | None = None
    medecin_id: uuid.UUID | None = None


class DossierPatient(Modele):
    """Vue du patient : ni scores de l'IA ni diagnostic (exclus par le cahier des charges)."""

    id: uuid.UUID
    code: str
    date_creation: dt.datetime
    date_soumission: dt.datetime | None
    statut: StatutDossier
    zone: ZoneCorps | None
    description: Description | None
    reponses: dict[str, bool]
    photos: list[Photo]
    orientations: list[Orientation]
    orientation_courante: Orientation | None
    messages: list[Message]
    rendez_vous: list[RendezVous]


class ScoreCategorie(Modele):
    categorie: str
    probabilite: float


class Analyse(Modele):
    version_modele: str
    date_analyse: dt.datetime
    incertitude: float
    urgence_suspectee: bool
    niveau_estime: NiveauUrgence
    scores: list[ScoreCategorie]


class Revue(Modele):
    id: uuid.UUID
    type: TypeRevue
    decision: DecisionRevue
    motif: str | None
    date: dt.datetime
    auteur: str
    soignant_id: uuid.UUID
    orientation_id: uuid.UUID
    orientation_produite_id: uuid.UUID | None


class PatientResume(Modele):
    age: int
    phototype: Phototype | None


class DossierSoignant(Modele):
    id: uuid.UUID
    code: str
    date_creation: dt.datetime
    date_soumission: dt.datetime | None
    date_cloture: dt.datetime | None
    statut: StatutDossier
    niveau_urgence: NiveauUrgence
    version_regles: str | None
    patient: PatientResume
    zone: ZoneCorps | None
    description: Description | None
    reponses: dict[str, bool]
    photos: list[Photo]
    analyse: Analyse | None
    orientations: list[Orientation]
    orientation_courante: Orientation | None
    revues: list[Revue]
    messages: list[Message]
    rendez_vous: list[RendezVous]


class ElementFile(Modele):
    """Ligne de la liste triée par urgence."""

    id: uuid.UUID
    code: str
    statut: StatutDossier
    niveau_urgence: NiveauUrgence
    destination: Destination | None
    delai: DelaiConseille | None
    raison: str | None
    zone: ZoneCorps | None
    type_lesion: TypeLesion | None
    age_patient: int
    date_creation: dt.datetime
    date_soumission: dt.datetime | None
    messages_non_lus: int


class CorrectionEntree(Modele):
    destination: Destination
    delai: DelaiConseille
    niveau: NiveauUrgence
    raison: str = Field(min_length=1, max_length=1000)
    medecin_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def _urgences(self) -> "CorrectionEntree":
        if self.destination == Destination.URGENCES and self.niveau != NiveauUrgence.IMMEDIAT:
            raise ValueError("Une orientation vers les urgences a le niveau IMMEDIAT")
        if self.destination == Destination.RELECTURE_SOIGNANT:
            raise ValueError("Une revue doit décider d'une destination")
        return self


class RevueEntree(Modele):
    decision: DecisionRevue
    motif: str | None = Field(None, max_length=2000)
    correction: CorrectionEntree | None = None

    @model_validator(mode="after")
    def _correction(self) -> "RevueEntree":
        if self.decision == DecisionRevue.CORRIGEE:
            if not self.motif or not self.motif.strip():
                raise ValueError("Le motif est obligatoire pour une correction")
            if self.correction is None:
                raise ValueError("Une correction indique la nouvelle orientation")
        elif self.correction is not None:
            raise ValueError("Une confirmation ne change pas l'orientation")
        return self
