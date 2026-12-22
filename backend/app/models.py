"""Correspondance ORM des tables de database/a-salama.sql (schéma asalama).

Les relations sont chargées d'avance (selectin) : en asynchrone, un chargement
paresseux au moment de l'accès échouerait.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import date, datetime, timezone
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    CHAR,
    BigInteger,
    Column,
    DateTime,
    ForeignKey,
    Identity,
    LargeBinary,
    Table,
    Text,
)
from sqlalchemy.dialects.postgresql import ARRAY, ENUM, INET, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from app import enums as E


def maintenant() -> datetime:
    return datetime.now(timezone.utc)


def pg_enum(classe: type[StrEnum], nom: str) -> ENUM:
    """Type ENUM déjà créé par le script SQL."""
    return ENUM(classe, name=nom, create_type=False, values_callable=lambda c: [m.value for m in c])


def nouveau_code_dossier() -> str:
    return "AS-" + secrets.token_hex(3).upper()


def nouvelle_cle_stockage() -> str:
    """Clé opaque, sans lien avec l'identité du patient."""
    return secrets.token_urlsafe(32)


class Base(DeclarativeBase):
    type_annotation_map = {datetime: DateTime(timezone=True), str: Text}


SELECTIN: Any = "selectin"
CASCADE: dict[str, Any] = {"cascade": "all, delete-orphan", "passive_deletes": True, "lazy": SELECTIN}

# ---------------------------------------------------------------------------
# Comptes
# ---------------------------------------------------------------------------

utilisateur_role = Table(
    "utilisateur_role",
    Base.metadata,
    Column("utilisateur_id", ForeignKey("utilisateur.id", ondelete="CASCADE"), primary_key=True),
    Column("role_code", ForeignKey("role.code"), primary_key=True),
)


class Role(Base):
    __tablename__ = "role"
    code: Mapped[str] = mapped_column(primary_key=True)
    libelle: Mapped[str]
    permissions: Mapped[list[str]] = mapped_column(ARRAY(Text), default=list)


class Etablissement(Base):
    __tablename__ = "etablissement"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nom: Mapped[str]
    adresse: Mapped[str | None]
    pays: Mapped[str] = mapped_column(CHAR(2))


class Utilisateur(Base):
    __tablename__ = "utilisateur"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    type: Mapped[E.TypeUtilisateur] = mapped_column(pg_enum(E.TypeUtilisateur, "type_utilisateur"))
    email: Mapped[str]
    mot_de_passe_hash: Mapped[str]
    double_auth_active: Mapped[bool] = mapped_column(default=False)
    secret_otp_chiffre: Mapped[bytes | None] = mapped_column(LargeBinary)
    actif: Mapped[bool] = mapped_column(default=True)
    date_creation: Mapped[datetime] = mapped_column(default=maintenant)
    derniere_connexion: Mapped[datetime | None]

    roles: Mapped[list[Role]] = relationship(secondary=utilisateur_role, lazy=SELECTIN)
    patient: Mapped[Patient | None] = relationship(back_populates="utilisateur", **CASCADE)
    soignant: Mapped[Soignant | None] = relationship(back_populates="utilisateur", **CASCADE)
    administrateur: Mapped[Administrateur | None] = relationship(**CASCADE)

    @property
    def permissions(self) -> set[str]:
        return {p for r in self.roles for p in r.permissions}

    @property
    def nom_affiche(self) -> str:
        if self.soignant:
            return f"{self.soignant.prenom} {self.soignant.nom}"
        return "Patient" if self.type == E.TypeUtilisateur.PATIENT else self.email


class Patient(Base):
    __tablename__ = "patient"
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), primary_key=True
    )
    date_naissance: Mapped[date]
    telephone: Mapped[str | None]
    langue: Mapped[str] = mapped_column(default="fr")
    phototype: Mapped[E.Phototype | None] = mapped_column(pg_enum(E.Phototype, "phototype"))
    jeton_push: Mapped[str | None]

    utilisateur: Mapped[Utilisateur] = relationship(back_populates="patient", lazy=SELECTIN)
    consentements: Mapped[list[Consentement]] = relationship(order_by="Consentement.date_decision", **CASCADE)

    def consentement_en_vigueur(self, type_: E.TypeConsentement) -> Consentement | None:
        return next(
            (c for c in reversed(self.consentements) if c.type == type_ and c.date_retrait is None), None
        )

    def a_consenti(self, type_: E.TypeConsentement) -> bool:
        c = self.consentement_en_vigueur(type_)
        return bool(c and c.accorde)

    def age(self, au: date | None = None) -> int:
        au = au or date.today()
        n = self.date_naissance
        return au.year - n.year - ((au.month, au.day) < (n.month, n.day))


class Soignant(Base):
    __tablename__ = "soignant"
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), primary_key=True
    )
    nom: Mapped[str]
    prenom: Mapped[str]
    profession: Mapped[str]
    numero_ordre: Mapped[str | None]
    etablissement_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("etablissement.id", ondelete="SET NULL")
    )

    utilisateur: Mapped[Utilisateur] = relationship(back_populates="soignant", lazy=SELECTIN)
    etablissement: Mapped[Etablissement | None] = relationship(lazy=SELECTIN)
    medecin: Mapped[Medecin | None] = relationship(back_populates="soignant", **CASCADE)


class Medecin(Base):
    __tablename__ = "medecin"
    soignant_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("soignant.utilisateur_id", ondelete="CASCADE"), primary_key=True
    )
    specialite: Mapped[E.Specialite] = mapped_column(pg_enum(E.Specialite, "specialite"))
    accepte_teleexpertise: Mapped[bool] = mapped_column(default=False)
    disponible: Mapped[bool] = mapped_column(default=True)

    soignant: Mapped[Soignant] = relationship(back_populates="medecin", lazy=SELECTIN)


class Administrateur(Base):
    __tablename__ = "administrateur"
    utilisateur_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("utilisateur.id", ondelete="CASCADE"), primary_key=True
    )


# ---------------------------------------------------------------------------
# Consentement et droits
# ---------------------------------------------------------------------------


class Consentement(Base):
    __tablename__ = "consentement"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("patient.utilisateur_id", ondelete="CASCADE"))
    type: Mapped[E.TypeConsentement] = mapped_column(pg_enum(E.TypeConsentement, "type_consentement"))
    accorde: Mapped[bool]
    version_texte: Mapped[str]
    date_decision: Mapped[datetime] = mapped_column(default=maintenant)
    date_retrait: Mapped[datetime | None]


class DemandeDroits(Base):
    __tablename__ = "demande_droits"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("patient.utilisateur_id", ondelete="CASCADE"))
    type: Mapped[E.TypeDemandeDroits] = mapped_column(pg_enum(E.TypeDemandeDroits, "type_demande_droits"))
    statut: Mapped[E.StatutDemande] = mapped_column(
        pg_enum(E.StatutDemande, "statut_demande"), default=E.StatutDemande.OUVERTE
    )
    date_demande: Mapped[datetime] = mapped_column(default=maintenant)
    date_traitement: Mapped[datetime | None]
    traitee_par: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("utilisateur.id", ondelete="SET NULL"))


# ---------------------------------------------------------------------------
# Règles d'alerte
# ---------------------------------------------------------------------------

regle_question = Table(
    "regle_question",
    Base.metadata,
    Column("regle_id", ForeignKey("regle_alerte.id", ondelete="CASCADE"), primary_key=True),
    Column("question_code", ForeignKey("question_alerte.code"), primary_key=True),
)


class QuestionAlerte(Base):
    __tablename__ = "question_alerte"
    code: Mapped[str] = mapped_column(primary_key=True)
    libelle: Mapped[str]
    aide: Mapped[str | None]
    ordre: Mapped[int]
    signe_grave: Mapped[bool] = mapped_column(default=True)


class JeuRegles(Base):
    __tablename__ = "jeu_regles"
    version: Mapped[str] = mapped_column(primary_key=True)
    date_publication: Mapped[datetime] = mapped_column(default=maintenant)
    valide_par_comite: Mapped[bool] = mapped_column(default=False)
    date_validation: Mapped[datetime | None]
    actif: Mapped[bool] = mapped_column(default=False)

    regles: Mapped[list[RegleAlerte]] = relationship(order_by="RegleAlerte.code", **CASCADE)


class RegleAlerte(Base):
    __tablename__ = "regle_alerte"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    version: Mapped[str] = mapped_column(ForeignKey("jeu_regles.version"))
    code: Mapped[str]
    situation: Mapped[str]
    destination: Mapped[E.Destination] = mapped_column(pg_enum(E.Destination, "destination"))
    delai: Mapped[E.DelaiConseille] = mapped_column(pg_enum(E.DelaiConseille, "delai_conseille"))
    niveau: Mapped[E.NiveauUrgence] = mapped_column(pg_enum(E.NiveauUrgence, "niveau_urgence"))
    condition: Mapped[dict[str, Any]] = mapped_column(JSONB)
    validee_par_comite: Mapped[bool] = mapped_column(default=False)

    questions: Mapped[list[QuestionAlerte]] = relationship(secondary=regle_question, lazy=SELECTIN)


# ---------------------------------------------------------------------------
# Dossier de tri
# ---------------------------------------------------------------------------


class Dossier(Base):
    __tablename__ = "dossier"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(default=nouveau_code_dossier)
    patient_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("patient.utilisateur_id", ondelete="CASCADE"))
    date_creation: Mapped[datetime] = mapped_column(default=maintenant)
    date_soumission: Mapped[datetime | None]
    date_cloture: Mapped[datetime | None]
    statut: Mapped[E.StatutDossier] = mapped_column(
        pg_enum(E.StatutDossier, "statut_dossier"), default=E.StatutDossier.BROUILLON
    )
    niveau_urgence: Mapped[E.NiveauUrgence] = mapped_column(
        pg_enum(E.NiveauUrgence, "niveau_urgence"), default=E.NiveauUrgence.NON_EVALUE
    )
    version_regles: Mapped[str | None] = mapped_column(ForeignKey("jeu_regles.version"))
    zone_corps: Mapped[E.ZoneCorps | None] = mapped_column(pg_enum(E.ZoneCorps, "zone_corps"))
    type_lesion: Mapped[E.TypeLesion | None] = mapped_column(pg_enum(E.TypeLesion, "type_lesion"))
    anciennete: Mapped[E.Anciennete | None] = mapped_column(pg_enum(E.Anciennete, "anciennete"))
    grain_change: Mapped[bool | None]
    resiste_traitement: Mapped[bool | None]
    phototype: Mapped[E.Phototype | None] = mapped_column(pg_enum(E.Phototype, "phototype"))

    patient: Mapped[Patient] = relationship(lazy=SELECTIN)
    reponses: Mapped[list[ReponseAlerte]] = relationship(**CASCADE)
    photos: Mapped[list[Photo]] = relationship(order_by="Photo.date_capture", **CASCADE)
    analyse: Mapped[AnalyseIA | None] = relationship(**CASCADE)
    orientations: Mapped[list[Orientation]] = relationship(order_by="Orientation.date_emission", **CASCADE)
    revues: Mapped[list[Revue]] = relationship(order_by="Revue.date_revue", **CASCADE)
    messages: Mapped[list[Message]] = relationship(order_by="Message.date_envoi", **CASCADE)
    rendez_vous: Mapped[list[DemandeRendezVous]] = relationship(
        order_by="DemandeRendezVous.date_demande", **CASCADE
    )

    @property
    def orientation_courante(self) -> Orientation | None:
        return self.orientations[-1] if self.orientations else None

    @property
    def reponses_dict(self) -> dict[str, bool]:
        return {r.question_code: r.valeur for r in self.reponses}


class ReponseAlerte(Base):
    __tablename__ = "reponse_alerte"
    dossier_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("dossier.id", ondelete="CASCADE"), primary_key=True
    )
    question_code: Mapped[str] = mapped_column(ForeignKey("question_alerte.code"), primary_key=True)
    valeur: Mapped[bool]
    date_reponse: Mapped[datetime] = mapped_column(default=maintenant)


class Photo(Base):
    __tablename__ = "photo"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    cle_stockage: Mapped[str] = mapped_column(default=nouvelle_cle_stockage)
    empreinte_sha256: Mapped[str] = mapped_column(CHAR(64))
    type_mime: Mapped[str] = mapped_column(default="image/jpeg")
    taille_octets: Mapped[int | None] = mapped_column(BigInteger)
    date_capture: Mapped[datetime]
    metadonnees_supprimees: Mapped[bool] = mapped_column(default=False)

    controle: Mapped[ControleQualite | None] = relationship(**CASCADE)
    televersement: Mapped[Televersement | None] = relationship(**CASCADE)


class ControleQualite(Base):
    __tablename__ = "controle_qualite"
    photo_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("photo.id", ondelete="CASCADE"), primary_key=True)
    nettete: Mapped[float]
    luminosite: Mapped[float]
    cadrage: Mapped[float]
    exploitable: Mapped[bool]
    conseil: Mapped[str | None]
    version_modele: Mapped[str]
    date_controle: Mapped[datetime] = mapped_column(default=maintenant)


class Televersement(Base):
    __tablename__ = "televersement"
    photo_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("photo.id", ondelete="CASCADE"), primary_key=True)
    taille_totale: Mapped[int] = mapped_column(BigInteger)
    octets_envoyes: Mapped[int] = mapped_column(BigInteger, default=0)
    tentatives: Mapped[int] = mapped_column(default=0)
    statut: Mapped[E.StatutTeleversement] = mapped_column(
        pg_enum(E.StatutTeleversement, "statut_televersement"), default=E.StatutTeleversement.EN_FILE
    )
    date_debut: Mapped[datetime] = mapped_column(default=maintenant)
    date_maj: Mapped[datetime] = mapped_column(default=maintenant)
    date_fin: Mapped[datetime | None]


analyse_photo = Table(
    "analyse_photo",
    Base.metadata,
    Column("analyse_id", ForeignKey("analyse_ia.id", ondelete="CASCADE"), primary_key=True),
    Column("photo_id", ForeignKey("photo.id", ondelete="CASCADE"), primary_key=True),
)


class AnalyseIA(Base):
    __tablename__ = "analyse_ia"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    version_modele: Mapped[str]
    date_analyse: Mapped[datetime] = mapped_column(default=maintenant)
    incertitude: Mapped[float]
    urgence_suspectee: Mapped[bool] = mapped_column(default=False)
    niveau_estime: Mapped[E.NiveauUrgence] = mapped_column(pg_enum(E.NiveauUrgence, "niveau_urgence"))

    scores: Mapped[list[ScoreCategorie]] = relationship(**CASCADE)
    photos: Mapped[list[Photo]] = relationship(secondary=analyse_photo, lazy=SELECTIN)


class ScoreCategorie(Base):
    __tablename__ = "score_categorie"
    analyse_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("analyse_ia.id", ondelete="CASCADE"), primary_key=True
    )
    categorie: Mapped[str] = mapped_column(primary_key=True)
    probabilite: Mapped[float]


class Orientation(Base):
    __tablename__ = "orientation"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    destination: Mapped[E.Destination] = mapped_column(pg_enum(E.Destination, "destination"))
    delai: Mapped[E.DelaiConseille] = mapped_column(pg_enum(E.DelaiConseille, "delai_conseille"))
    niveau: Mapped[E.NiveauUrgence] = mapped_column(pg_enum(E.NiveauUrgence, "niveau_urgence"))
    raison: Mapped[str]
    source: Mapped[E.SourceOrientation] = mapped_column(pg_enum(E.SourceOrientation, "source_orientation"))
    date_emission: Mapped[datetime] = mapped_column(default=maintenant)
    rappel_aggravation: Mapped[bool] = mapped_column(default=True)
    regle_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("regle_alerte.id"))
    medecin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("medecin.soignant_id", ondelete="SET NULL")
    )

    regle: Mapped[RegleAlerte | None] = relationship(lazy=SELECTIN)


class Revue(Base):
    __tablename__ = "revue"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    soignant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("soignant.utilisateur_id"))
    type: Mapped[E.TypeRevue] = mapped_column(pg_enum(E.TypeRevue, "type_revue"))
    decision: Mapped[E.DecisionRevue] = mapped_column(pg_enum(E.DecisionRevue, "decision_revue"))
    motif: Mapped[str | None]
    date_revue: Mapped[datetime] = mapped_column(default=maintenant)
    orientation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("orientation.id"))
    orientation_produite_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("orientation.id"))

    soignant: Mapped[Soignant] = relationship(lazy=SELECTIN)


class Message(Base):
    __tablename__ = "message"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    auteur_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("utilisateur.id", ondelete="SET NULL"))
    contenu: Mapped[str]
    date_envoi: Mapped[datetime] = mapped_column(default=maintenant)
    lu: Mapped[bool] = mapped_column(default=False)
    date_lecture: Mapped[datetime | None]

    auteur: Mapped[Utilisateur | None] = relationship(lazy=SELECTIN)


class DemandeRendezVous(Base):
    __tablename__ = "demande_rendez_vous"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    dossier_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("dossier.id", ondelete="CASCADE"))
    type: Mapped[E.TypeRendezVous] = mapped_column(pg_enum(E.TypeRendezVous, "type_rendez_vous"))
    moment: Mapped[E.MomentRendezVous] = mapped_column(
        pg_enum(E.MomentRendezVous, "moment_rendez_vous"), default=E.MomentRendezVous.INDIFFERENT
    )
    creneau_souhaite: Mapped[datetime | None]
    statut: Mapped[E.StatutDemande] = mapped_column(
        pg_enum(E.StatutDemande, "statut_demande"), default=E.StatutDemande.OUVERTE
    )
    date_demande: Mapped[datetime] = mapped_column(default=maintenant)
    medecin_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("medecin.soignant_id", ondelete="SET NULL")
    )


# ---------------------------------------------------------------------------
# Journal et qualité
# ---------------------------------------------------------------------------


class EntreeJournal(Base):
    __tablename__ = "entree_journal"
    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    utilisateur_id: Mapped[uuid.UUID]
    dossier_id: Mapped[uuid.UUID | None]
    action: Mapped[E.ActionJournal] = mapped_column(pg_enum(E.ActionJournal, "action_journal"))
    horodatage: Mapped[datetime] = mapped_column(default=maintenant)
    adresse_ip: Mapped[Any | None] = mapped_column(INET)
    detail: Mapped[str | None]


class RapportQualite(Base):
    __tablename__ = "rapport_qualite"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    periode_debut: Mapped[date]
    periode_fin: Mapped[date]
    taux_urgences_reperees: Mapped[float | None]
    taux_accord_dermatologues: Mapped[float | None]
    ecart_couleurs_peau: Mapped[float | None]
    taux_photos_exploitables: Mapped[float | None]
    taux_fausses_alertes: Mapped[float | None]
    date_calcul: Mapped[datetime] = mapped_column(default=maintenant)
    calcule_par: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("utilisateur.id", ondelete="SET NULL"))
