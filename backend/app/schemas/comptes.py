import datetime as dt
import uuid
from typing import Literal

from pydantic import EmailStr, Field, model_validator

from app.enums import Phototype, Specialite, StatutDemande, TypeConsentement, TypeDemandeDroits, TypeUtilisateur
from app.schemas.commun import Modele

MotDePasse = Field(min_length=10, max_length=128)


# --- Authentification -------------------------------------------------------


class InscriptionPatient(Modele):
    email: EmailStr
    mot_de_passe: str = MotDePasse
    date_naissance: dt.date
    # Le consentement au service est obligatoire ; celui pour l'entraînement est séparé et facultatif.
    consentement_service: Literal[True]
    consentement_entrainement: bool = False
    version_texte_consentement: str = Field(min_length=1, max_length=50)
    langue: str = Field("fr", max_length=10)
    telephone: str | None = Field(None, max_length=30)
    phototype: Phototype | None = None


class Connexion(Modele):
    email: EmailStr
    mot_de_passe: str = Field(max_length=128)
    code_otp: str | None = Field(None, pattern=r"^\s*\d{6}\s*$")


class Rafraichissement(Modele):
    jeton_rafraichissement: str


class Jetons(Modele):
    jeton_acces: str
    jeton_rafraichissement: str
    type_jeton: str = "bearer"
    expire_dans: int


class ChangementMotDePasse(Modele):
    ancien: str = Field(max_length=128)
    nouveau: str = MotDePasse


# --- Comptes -----------------------------------------------------------------


class Compte(Modele):
    id: uuid.UUID
    type: TypeUtilisateur
    email: str
    actif: bool
    double_auth_active: bool
    roles: list[str]
    date_creation: dt.datetime
    derniere_connexion: dt.datetime | None = None
    nom: str | None = None
    prenom: str | None = None
    profession: str | None = None
    numero_ordre: str | None = None
    etablissement_id: uuid.UUID | None = None
    etablissement: str | None = None
    specialite: Specialite | None = None
    accepte_teleexpertise: bool | None = None
    disponible: bool | None = None


class CompteCreation(Modele):
    type: Literal[TypeUtilisateur.SOIGNANT, TypeUtilisateur.MEDECIN, TypeUtilisateur.ADMINISTRATEUR]
    email: EmailStr
    mot_de_passe: str = MotDePasse
    nom: str = Field(min_length=1, max_length=100)
    prenom: str = Field(min_length=1, max_length=100)
    profession: str | None = Field(None, max_length=100)
    numero_ordre: str | None = Field(None, max_length=50)
    etablissement_id: uuid.UUID | None = None
    specialite: Specialite | None = None
    accepte_teleexpertise: bool = False
    disponible: bool = True
    roles: list[str] | None = None

    @model_validator(mode="after")
    def _specialite(self) -> "CompteCreation":
        if self.type == TypeUtilisateur.MEDECIN and self.specialite is None:
            raise ValueError("La spécialité est obligatoire pour un médecin")
        return self


class CompteCree(Modele):
    compte: Compte
    # À remettre au soignant pour configurer son application d'authentification.
    otpauth_uri: str


class CompteModification(Modele):
    actif: bool | None = None
    nom: str | None = Field(None, min_length=1, max_length=100)
    prenom: str | None = Field(None, min_length=1, max_length=100)
    profession: str | None = None
    numero_ordre: str | None = None
    etablissement_id: uuid.UUID | None = None
    specialite: Specialite | None = None
    accepte_teleexpertise: bool | None = None
    disponible: bool | None = None
    roles: list[str] | None = None


class DoubleAuthRenouvelee(Modele):
    otpauth_uri: str


class EtablissementEntree(Modele):
    nom: str = Field(min_length=1, max_length=200)
    adresse: str | None = None
    pays: str = Field(min_length=2, max_length=2, pattern=r"^[A-Z]{2}$")


class Etablissement(EtablissementEntree):
    id: uuid.UUID


class RoleEntree(Modele):
    libelle: str = Field(min_length=1)
    permissions: list[str]


class Role(RoleEntree):
    code: str


class MedecinAnnuaire(Modele):
    medecin_id: uuid.UUID
    prenom: str
    nom: str
    specialite: Specialite
    accepte_teleexpertise: bool
    etablissement: str | None
    pays: str | None


# --- Patient -------------------------------------------------------------------


class Consentement(Modele):
    type: TypeConsentement
    accorde: bool
    version_texte: str
    date_decision: dt.datetime
    date_retrait: dt.datetime | None = None


class ConsentementEntree(Modele):
    accorde: bool
    version_texte: str = Field(min_length=1, max_length=50)


class ProfilPatient(Modele):
    id: uuid.UUID
    email: str
    date_naissance: dt.date
    age: int
    langue: str
    telephone: str | None
    phototype: Phototype | None
    consentements: list[Consentement]


class ProfilPatientModification(Modele):
    langue: str | None = Field(None, max_length=10)
    telephone: str | None = Field(None, max_length=30)
    phototype: Phototype | None = None


class JetonPush(Modele):
    jeton: str | None = Field(None, max_length=200)


class DemandeDroitsEntree(Modele):
    type: TypeDemandeDroits


class DemandeDroits(Modele):
    id: uuid.UUID
    patient_id: uuid.UUID
    type: TypeDemandeDroits
    statut: StatutDemande
    date_demande: dt.datetime
    date_traitement: dt.datetime | None = None


class TraitementDemande(Modele):
    accepter: bool
