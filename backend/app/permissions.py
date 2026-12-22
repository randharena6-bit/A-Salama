"""Permissions portées par les rôles (table role de la base)."""

DOSSIER_CREER = "dossier:creer"
DOSSIER_LIRE_LES_SIENS = "dossier:lire_les_siens"
DOSSIER_LIRE_ASSIGNES = "dossier:lire_assignes"
DOSSIER_RELIRE = "dossier:relire"
DOSSIER_CONFIRMER = "dossier:confirmer"
DOSSIER_CORRIGER = "dossier:corriger"
MESSAGE_ENVOYER = "message:envoyer"
RENDEZ_VOUS_DEMANDER = "rendez_vous:demander"
RENDEZ_VOUS_TRAITER = "rendez_vous:traiter"
DROITS_DEMANDER = "droits:demander"
DROITS_TRAITER = "droits:traiter"
COMPTE_GERER = "compte:gerer"
ROLE_GERER = "role:gerer"
ANNUAIRE_GERER = "annuaire:gerer"
QUALITE_CONSULTER = "qualite:consulter"
REGLES_GERER = "regles:gerer"
JOURNAL_CONSULTER = "journal:consulter"

# Rôle attribué par défaut à la création d'un compte, selon son type
ROLE_PAR_TYPE = {
    "PATIENT": "PATIENT",
    "SOIGNANT": "SOIGNANT",
    "MEDECIN": "MEDECIN",
    "ADMINISTRATEUR": "ADMINISTRATEUR",
}
