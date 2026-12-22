"""Énumérations, identiques aux types ENUM de database/a-salama.sql."""

from enum import StrEnum


class TypeUtilisateur(StrEnum):
    PATIENT = "PATIENT"
    SOIGNANT = "SOIGNANT"
    MEDECIN = "MEDECIN"
    ADMINISTRATEUR = "ADMINISTRATEUR"


class Specialite(StrEnum):
    GENERALISTE = "GENERALISTE"
    DERMATOLOGUE = "DERMATOLOGUE"


class NiveauUrgence(StrEnum):
    """Ordre croissant d'urgence."""

    NON_EVALUE = "NON_EVALUE"
    FAIBLE = "FAIBLE"
    PROGRAMME = "PROGRAMME"
    RAPIDE = "RAPIDE"
    IMMEDIAT = "IMMEDIAT"


NIVEAUX: list[NiveauUrgence] = list(NiveauUrgence)


def plus_prudent(a: NiveauUrgence, b: NiveauUrgence) -> NiveauUrgence:
    """Le plus urgent des deux niveaux."""
    return a if NIVEAUX.index(a) >= NIVEAUX.index(b) else b


class Destination(StrEnum):
    URGENCES = "URGENCES"
    DERMATOLOGUE = "DERMATOLOGUE"
    GENERALISTE = "GENERALISTE"
    TELEEXPERTISE = "TELEEXPERTISE"
    RELECTURE_SOIGNANT = "RELECTURE_SOIGNANT"


class DelaiConseille(StrEnum):
    IMMEDIAT = "IMMEDIAT"
    RAPIDE = "RAPIDE"
    RENDEZ_VOUS_PROGRAMME = "RENDEZ_VOUS_PROGRAMME"
    QUELQUES_JOURS = "QUELQUES_JOURS"
    A_FIXER_PAR_EQUIPE = "A_FIXER_PAR_EQUIPE"


class SourceOrientation(StrEnum):
    REGLE_ALERTE = "REGLE_ALERTE"
    MOTEUR_ORIENTATION = "MOTEUR_ORIENTATION"
    SOIGNANT = "SOIGNANT"


class StatutDossier(StrEnum):
    BROUILLON = "BROUILLON"
    QUESTIONNAIRE = "QUESTIONNAIRE"
    PHOTO = "PHOTO"
    EN_ATTENTE_ENVOI = "EN_ATTENTE_ENVOI"
    EN_ANALYSE = "EN_ANALYSE"
    EN_RELECTURE = "EN_RELECTURE"
    ORIENTE = "ORIENTE"
    CONFIRME = "CONFIRME"
    CORRIGE = "CORRIGE"
    CLOS = "CLOS"


class TypeConsentement(StrEnum):
    UTILISATION_SERVICE = "UTILISATION_SERVICE"
    REUTILISATION_ENTRAINEMENT = "REUTILISATION_ENTRAINEMENT"


class TypeDemandeDroits(StrEnum):
    ACCES = "ACCES"
    SUPPRESSION = "SUPPRESSION"


class TypeRevue(StrEnum):
    RELECTURE_INCERTITUDE = "RELECTURE_INCERTITUDE"
    VALIDATION_PILOTE = "VALIDATION_PILOTE"
    CONFIRMATION_MEDECIN = "CONFIRMATION_MEDECIN"


class DecisionRevue(StrEnum):
    CONFIRMEE = "CONFIRMEE"
    CORRIGEE = "CORRIGEE"


class StatutTeleversement(StrEnum):
    EN_FILE = "EN_FILE"
    EN_COURS = "EN_COURS"
    INTERROMPU = "INTERROMPU"
    TERMINE = "TERMINE"


class TypeRendezVous(StrEnum):
    TELECONSULTATION = "TELECONSULTATION"
    PRESENTIEL = "PRESENTIEL"


class MomentRendezVous(StrEnum):
    MATIN = "MATIN"
    APRES_MIDI = "APRES_MIDI"
    INDIFFERENT = "INDIFFERENT"


class StatutDemande(StrEnum):
    OUVERTE = "OUVERTE"
    EN_COURS = "EN_COURS"
    TRAITEE = "TRAITEE"
    REFUSEE = "REFUSEE"


class ActionJournal(StrEnum):
    CONSULTATION = "CONSULTATION"
    MODIFICATION = "MODIFICATION"
    EXPORT = "EXPORT"
    SUPPRESSION = "SUPPRESSION"


class ZoneCorps(StrEnum):
    TETE_COU = "TETE_COU"
    BRAS_MAINS = "BRAS_MAINS"
    TRONC = "TRONC"
    JAMBES_PIEDS = "JAMBES_PIEDS"


class TypeLesion(StrEnum):
    GRAIN_DE_BEAUTE = "GRAIN_DE_BEAUTE"
    ERUPTION = "ERUPTION"
    BOUTON_PLAIE = "BOUTON_PLAIE"
    AUTRE = "AUTRE"


class Anciennete(StrEnum):
    MOINS_SEMAINE = "MOINS_SEMAINE"
    UNE_A_QUATRE_SEMAINES = "UNE_A_QUATRE_SEMAINES"
    PLUS_MOIS = "PLUS_MOIS"


class Phototype(StrEnum):
    I_II = "I-II"
    III_IV = "III-IV"
    V_VI = "V-VI"
