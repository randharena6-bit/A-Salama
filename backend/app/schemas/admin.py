import datetime as dt
import uuid
from typing import Literal

from app.enums import ActionJournal, Phototype
from app.schemas.commun import Modele


class EntreeJournal(Modele):
    id: int
    utilisateur_id: uuid.UUID
    dossier_id: uuid.UUID | None
    action: ActionJournal
    horodatage: dt.datetime
    adresse_ip: str | None
    detail: str | None


class Indicateur(Modele):
    code: str
    libelle: str
    valeur: float | None
    cible: float
    sens: Literal["MIN", "MAX"]
    unite: Literal["%", "points"]
    atteint: bool | None
    detail: str


class AccordPeau(Modele):
    phototype: Phototype
    total: int
    accord: float | None


class FaussesAlertes(Modele):
    nombre: int
    total: int


class Qualite(Modele):
    periode_debut: dt.date
    periode_fin: dt.date
    indicateurs: list[Indicateur]
    par_peau: list[AccordPeau]
    fausses_alertes: FaussesAlertes
    nb_revus: int


class RapportQualite(Modele):
    id: uuid.UUID
    periode_debut: dt.date
    periode_fin: dt.date
    taux_urgences_reperees: float | None
    taux_accord_dermatologues: float | None
    ecart_couleurs_peau: float | None
    taux_photos_exploitables: float | None
    taux_fausses_alertes: float | None
    date_calcul: dt.datetime
