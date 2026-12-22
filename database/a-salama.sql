-- =============================================================================
-- A-Salama : base de données PostgreSQL du serveur (FastAPI)
--
-- Sources :
--   Docs/Cahier des charges orientation médicale par photo et IA.pdf
--   Docs/uml/02-classes-domaine.puml   (classes, multiplicités, énumérations)
--   Docs/uml/03-classes-orientation.puml (règle « niveau le plus prudent »)
--   Docs/uml/08-etats-dossier.puml     (cycle de vie du dossier)
--   src/domain/*.ts                    (questions, règles, description de la lésion)
--
-- Les fichiers image ne sont PAS dans la base : ils sont dans un stockage
-- d'objets chiffré, rangés sous une clé opaque (photo.cle_stockage) sans lien
-- direct avec l'identité du patient. La correspondance reste ici.
--
-- PostgreSQL 13 ou plus récent (gen_random_uuid intégré).
-- Exécution : psql -d asalama -v ON_ERROR_STOP=1 -f database/a-salama.sql
-- =============================================================================

BEGIN;

-- Pour repartir de zéro en développement (efface toutes les données) :
-- DROP SCHEMA IF EXISTS asalama CASCADE;

CREATE EXTENSION IF NOT EXISTS citext;   -- e-mails insensibles à la casse

CREATE SCHEMA IF NOT EXISTS asalama;
SET search_path TO asalama, public;

-- =============================================================================
-- 1. Énumérations
-- =============================================================================

CREATE TYPE specialite         AS ENUM ('GENERALISTE', 'DERMATOLOGUE');
-- Ordre croissant d'urgence : les comparaisons (<, >, max) suivent cet ordre.
CREATE TYPE niveau_urgence     AS ENUM ('NON_EVALUE', 'FAIBLE', 'PROGRAMME', 'RAPIDE', 'IMMEDIAT');
CREATE TYPE destination        AS ENUM ('URGENCES', 'DERMATOLOGUE', 'GENERALISTE', 'TELEEXPERTISE', 'RELECTURE_SOIGNANT');
CREATE TYPE delai_conseille    AS ENUM ('IMMEDIAT', 'RAPIDE', 'RENDEZ_VOUS_PROGRAMME', 'QUELQUES_JOURS', 'A_FIXER_PAR_EQUIPE');
CREATE TYPE source_orientation AS ENUM ('REGLE_ALERTE', 'MOTEUR_ORIENTATION', 'SOIGNANT');
CREATE TYPE statut_dossier     AS ENUM ('BROUILLON', 'QUESTIONNAIRE', 'PHOTO', 'EN_ATTENTE_ENVOI', 'EN_ANALYSE',
                                        'EN_RELECTURE', 'ORIENTE', 'CONFIRME', 'CORRIGE', 'CLOS');
CREATE TYPE type_consentement  AS ENUM ('UTILISATION_SERVICE', 'REUTILISATION_ENTRAINEMENT');
CREATE TYPE type_demande_droits AS ENUM ('ACCES', 'SUPPRESSION');
CREATE TYPE type_revue         AS ENUM ('RELECTURE_INCERTITUDE', 'VALIDATION_PILOTE', 'CONFIRMATION_MEDECIN');
CREATE TYPE decision_revue     AS ENUM ('CONFIRMEE', 'CORRIGEE');
CREATE TYPE statut_televersement AS ENUM ('EN_FILE', 'EN_COURS', 'INTERROMPU', 'TERMINE');
CREATE TYPE type_rendez_vous   AS ENUM ('TELECONSULTATION', 'PRESENTIEL');
CREATE TYPE moment_rendez_vous AS ENUM ('MATIN', 'APRES_MIDI', 'INDIFFERENT');
CREATE TYPE statut_demande     AS ENUM ('OUVERTE', 'EN_COURS', 'TRAITEE', 'REFUSEE');
CREATE TYPE action_journal     AS ENUM ('CONSULTATION', 'MODIFICATION', 'EXPORT', 'SUPPRESSION');
CREATE TYPE type_utilisateur   AS ENUM ('PATIENT', 'SOIGNANT', 'MEDECIN', 'ADMINISTRATEUR');

-- Description de la lésion (écrans demande/zone et demande/description)
CREATE TYPE zone_corps  AS ENUM ('TETE_COU', 'BRAS_MAINS', 'TRONC', 'JAMBES_PIEDS');
CREATE TYPE type_lesion AS ENUM ('GRAIN_DE_BEAUTE', 'ERUPTION', 'BOUTON_PLAIE', 'AUTRE');
CREATE TYPE anciennete  AS ENUM ('MOINS_SEMAINE', 'UNE_A_QUATRE_SEMAINES', 'PLUS_MOIS');
-- Couleur de peau (échelle de Fitzpatrick regroupée), pour mesurer les écarts de performance
CREATE TYPE phototype   AS ENUM ('I-II', 'III-IV', 'V-VI');

-- =============================================================================
-- 2. Acteurs et comptes
-- =============================================================================

CREATE TABLE etablissement (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    nom         text NOT NULL,
    adresse     text,
    pays        char(2) NOT NULL,              -- code ISO 3166-1 (ex. MG)
    UNIQUE (nom, pays)
);

-- Classe abstraite Utilisateur : une ligne par compte, quel que soit son type.
CREATE TABLE utilisateur (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    type                type_utilisateur NOT NULL,
    email               citext NOT NULL UNIQUE,
    mot_de_passe_hash   text NOT NULL,          -- Argon2id ou bcrypt, jamais le mot de passe
    double_auth_active  boolean NOT NULL DEFAULT false,
    secret_otp_chiffre  bytea,                  -- secret TOTP chiffré par l'application
    actif               boolean NOT NULL DEFAULT true,
    date_creation       timestamptz NOT NULL DEFAULT now(),
    derniere_connexion  timestamptz,
    CONSTRAINT double_auth_avec_secret CHECK (NOT double_auth_active OR secret_otp_chiffre IS NOT NULL),
    -- Le cahier des charges impose la double authentification aux soignants.
    CONSTRAINT double_auth_soignants CHECK (type = 'PATIENT' OR NOT actif OR double_auth_active)
);

CREATE TABLE patient (
    utilisateur_id  uuid PRIMARY KEY REFERENCES utilisateur (id) ON DELETE CASCADE,
    date_naissance  date NOT NULL,
    telephone       text,
    langue          text NOT NULL DEFAULT 'fr',  -- code BCP 47
    phototype       phototype,
    jeton_push      text                         -- jeton Expo pour les notifications
);

CREATE TABLE soignant (
    utilisateur_id   uuid PRIMARY KEY REFERENCES utilisateur (id) ON DELETE CASCADE,
    nom              text NOT NULL,
    prenom           text NOT NULL,
    profession       text NOT NULL,            -- infirmier, médecin…
    numero_ordre     text UNIQUE,
    etablissement_id uuid REFERENCES etablissement (id) ON DELETE SET NULL
);

CREATE TABLE medecin (
    soignant_id            uuid PRIMARY KEY REFERENCES soignant (utilisateur_id) ON DELETE CASCADE,
    specialite             specialite NOT NULL,
    accepte_teleexpertise  boolean NOT NULL DEFAULT false,
    -- Visible dans l'annuaire, accepte de recevoir des dossiers.
    disponible             boolean NOT NULL DEFAULT true
);

CREATE TABLE administrateur (
    utilisateur_id  uuid PRIMARY KEY REFERENCES utilisateur (id) ON DELETE CASCADE
);

CREATE TABLE role (
    code         text PRIMARY KEY,
    libelle      text NOT NULL,
    permissions  text[] NOT NULL DEFAULT '{}'
);

-- Utilisateur "*" -- "1..*" Role
CREATE TABLE utilisateur_role (
    utilisateur_id  uuid NOT NULL REFERENCES utilisateur (id) ON DELETE CASCADE,
    role_code       text NOT NULL REFERENCES role (code),
    PRIMARY KEY (utilisateur_id, role_code)
);

-- =============================================================================
-- 3. Consentement et droits du patient
-- =============================================================================

CREATE TABLE consentement (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id     uuid NOT NULL REFERENCES patient (utilisateur_id) ON DELETE CASCADE,
    type           type_consentement NOT NULL,
    accorde        boolean NOT NULL,
    version_texte  text NOT NULL,              -- version du texte lu par le patient
    date_decision  timestamptz NOT NULL DEFAULT now(),
    date_retrait   timestamptz,
    CONSTRAINT retrait_apres_decision CHECK (date_retrait IS NULL OR date_retrait >= date_decision)
);
-- Un seul consentement en vigueur par patient et par type ; l'historique est conservé.
CREATE UNIQUE INDEX consentement_en_vigueur ON consentement (patient_id, type) WHERE date_retrait IS NULL;

CREATE TABLE demande_droits (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id       uuid NOT NULL REFERENCES patient (utilisateur_id) ON DELETE CASCADE,
    type             type_demande_droits NOT NULL,
    statut           statut_demande NOT NULL DEFAULT 'OUVERTE',
    date_demande     timestamptz NOT NULL DEFAULT now(),
    date_traitement  timestamptz,
    traitee_par      uuid REFERENCES utilisateur (id) ON DELETE SET NULL,
    CONSTRAINT traitement_date CHECK ((statut IN ('TRAITEE', 'REFUSEE')) = (date_traitement IS NOT NULL))
);

-- =============================================================================
-- 4. Règles d'alerte (versionnées, partagées entre le téléphone et le serveur)
-- =============================================================================

CREATE TABLE question_alerte (
    code         text PRIMARY KEY,
    libelle      text NOT NULL,
    aide         text,
    ordre        integer NOT NULL UNIQUE,
    signe_grave  boolean NOT NULL DEFAULT true
);

-- Un jeu de règles = une version publiée de regles-alerte.json
CREATE TABLE jeu_regles (
    version            text PRIMARY KEY,
    date_publication   timestamptz NOT NULL DEFAULT now(),
    valide_par_comite  boolean NOT NULL DEFAULT false,
    date_validation    timestamptz,
    actif              boolean NOT NULL DEFAULT false,
    CONSTRAINT validation_datee CHECK (NOT valide_par_comite OR date_validation IS NOT NULL)
);
CREATE UNIQUE INDEX un_seul_jeu_actif ON jeu_regles (actif) WHERE actif;

CREATE TABLE regle_alerte (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    version            text NOT NULL REFERENCES jeu_regles (version),
    code               text NOT NULL,           -- R1, R2…
    situation          text NOT NULL,
    destination        destination NOT NULL,
    delai              delai_conseille NOT NULL,
    niveau             niveau_urgence NOT NULL,
    -- Condition lisible par la machine, identique côté téléphone :
    --   {"toutes": ["CODE", …], "une_parmi": ["CODE", …]}
    condition          jsonb NOT NULL,
    validee_par_comite boolean NOT NULL DEFAULT false,
    UNIQUE (version, code)
);

-- QuestionAlerte "1..*" -- "*" RegleAlerte
CREATE TABLE regle_question (
    regle_id       uuid NOT NULL REFERENCES regle_alerte (id) ON DELETE CASCADE,
    question_code  text NOT NULL REFERENCES question_alerte (code),
    PRIMARY KEY (regle_id, question_code)
);

-- =============================================================================
-- 5. Dossier de tri
-- =============================================================================

CREATE TABLE dossier (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Code court montré au médecin et au patient
    code                text NOT NULL UNIQUE
                        DEFAULT 'AS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    patient_id          uuid NOT NULL REFERENCES patient (utilisateur_id) ON DELETE CASCADE,
    date_creation       timestamptz NOT NULL DEFAULT now(),
    date_soumission     timestamptz,
    date_cloture        timestamptz,
    statut              statut_dossier NOT NULL DEFAULT 'BROUILLON',
    niveau_urgence      niveau_urgence NOT NULL DEFAULT 'NON_EVALUE',  -- recopié de l'orientation courante
    version_regles      text REFERENCES jeu_regles (version),
    -- Description de la lésion
    zone_corps          zone_corps,
    type_lesion         type_lesion,
    anciennete          anciennete,
    grain_change        boolean,                -- grain de beauté qui change, saigne ou diffère
    resiste_traitement  boolean,
    phototype           phototype,              -- copie au moment du dossier, pour les statistiques
    CONSTRAINT cloture_si_clos CHECK ((statut = 'CLOS') = (date_cloture IS NOT NULL)),
    CONSTRAINT grain_change_si_grain CHECK (grain_change IS NULL OR type_lesion = 'GRAIN_DE_BEAUTE')
);
CREATE INDEX dossier_patient ON dossier (patient_id, date_creation DESC);
CREATE INDEX dossier_file_medecin ON dossier (niveau_urgence DESC, date_soumission)
    WHERE statut IN ('EN_RELECTURE', 'ORIENTE');

CREATE TABLE reponse_alerte (
    dossier_id     uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    question_code  text NOT NULL REFERENCES question_alerte (code),
    valeur         boolean NOT NULL,
    date_reponse   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (dossier_id, question_code)
);

CREATE TABLE photo (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id              uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    cle_stockage            text NOT NULL UNIQUE,     -- clé opaque dans le stockage d'objets
    empreinte_sha256        char(64) NOT NULL CHECK (empreinte_sha256 ~ '^[0-9a-f]{64}$'),
    type_mime               text NOT NULL DEFAULT 'image/jpeg',
    taille_octets           bigint CHECK (taille_octets > 0),
    date_capture            timestamptz NOT NULL,
    -- GPS et autres métadonnées supprimés avant l'envoi : obligatoire
    metadonnees_supprimees  boolean NOT NULL DEFAULT false CHECK (metadonnees_supprimees)
);
CREATE INDEX photo_dossier ON photo (dossier_id);

-- Photo "1" *-- "1" ControleQualite
CREATE TABLE controle_qualite (
    photo_id        uuid PRIMARY KEY REFERENCES photo (id) ON DELETE CASCADE,
    nettete         real NOT NULL CHECK (nettete    BETWEEN 0 AND 1),
    luminosite      real NOT NULL CHECK (luminosite BETWEEN 0 AND 1),
    cadrage         real NOT NULL CHECK (cadrage    BETWEEN 0 AND 1),
    exploitable     boolean NOT NULL,
    conseil         text,
    version_modele  text NOT NULL,
    date_controle   timestamptz NOT NULL DEFAULT now()
);

-- Photo "1" *-- "0..1" Televersement (envoi par morceaux, reprenable)
CREATE TABLE televersement (
    photo_id        uuid PRIMARY KEY REFERENCES photo (id) ON DELETE CASCADE,
    taille_totale   bigint NOT NULL CHECK (taille_totale > 0),
    octets_envoyes  bigint NOT NULL DEFAULT 0,
    tentatives      integer NOT NULL DEFAULT 0 CHECK (tentatives >= 0),
    statut          statut_televersement NOT NULL DEFAULT 'EN_FILE',
    date_debut      timestamptz NOT NULL DEFAULT now(),
    date_maj        timestamptz NOT NULL DEFAULT now(),
    date_fin        timestamptz,
    CONSTRAINT octets_coherents CHECK (octets_envoyes BETWEEN 0 AND taille_totale),
    CONSTRAINT termine_complet CHECK (statut <> 'TERMINE' OR (octets_envoyes = taille_totale AND date_fin IS NOT NULL))
);

-- Dossier "1" *-- "0..1" AnalyseIA
CREATE TABLE analyse_ia (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id         uuid NOT NULL UNIQUE REFERENCES dossier (id) ON DELETE CASCADE,
    version_modele     text NOT NULL,
    date_analyse       timestamptz NOT NULL DEFAULT now(),
    incertitude        real NOT NULL CHECK (incertitude BETWEEN 0 AND 1),
    urgence_suspectee  boolean NOT NULL DEFAULT false,
    niveau_estime      niveau_urgence NOT NULL
);

-- AnalyseIA "*" --> "1..*" Photo
CREATE TABLE analyse_photo (
    analyse_id  uuid NOT NULL REFERENCES analyse_ia (id) ON DELETE CASCADE,
    photo_id    uuid NOT NULL REFERENCES photo (id) ON DELETE CASCADE,
    PRIMARY KEY (analyse_id, photo_id)
);

-- AnalyseIA "1" *-- "1..*" ScoreCategorie
CREATE TABLE score_categorie (
    analyse_id   uuid NOT NULL REFERENCES analyse_ia (id) ON DELETE CASCADE,
    categorie    text NOT NULL,
    probabilite  real NOT NULL CHECK (probabilite BETWEEN 0 AND 1),
    PRIMARY KEY (analyse_id, categorie)
);

-- Dossier "1" *-- "1..*" Orientation (historique ; la plus récente est la courante)
CREATE TABLE orientation (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id          uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    destination         destination NOT NULL,
    delai               delai_conseille NOT NULL,
    niveau              niveau_urgence NOT NULL,
    raison              text NOT NULL,
    source              source_orientation NOT NULL,
    date_emission       timestamptz NOT NULL DEFAULT clock_timestamp(),
    rappel_aggravation  boolean NOT NULL DEFAULT true,
    regle_id            uuid REFERENCES regle_alerte (id),        -- déclenchée par
    medecin_id          uuid REFERENCES medecin (soignant_id) ON DELETE SET NULL,  -- adressée à
    CONSTRAINT regle_si_alerte CHECK ((source = 'REGLE_ALERTE') = (regle_id IS NOT NULL)),
    CONSTRAINT urgences_immediat CHECK (destination <> 'URGENCES' OR niveau = 'IMMEDIAT')
);
CREATE INDEX orientation_dossier ON orientation (dossier_id, date_emission DESC);

-- Dossier "1" *-- "*" Revue (relecture, validation pilote, confirmation médecin)
CREATE TABLE revue (
    id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id               uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    soignant_id              uuid NOT NULL REFERENCES soignant (utilisateur_id),
    type                     type_revue NOT NULL,
    decision                 decision_revue NOT NULL,
    motif                    text,
    date_revue               timestamptz NOT NULL DEFAULT now(),
    orientation_id           uuid NOT NULL REFERENCES orientation (id),   -- porte sur
    orientation_produite_id  uuid UNIQUE REFERENCES orientation (id),     -- si correction
    -- Toute correction porte un motif et produit une nouvelle orientation.
    CONSTRAINT correction_motivee CHECK (
        decision <> 'CORRIGEE'
        OR (motif IS NOT NULL AND btrim(motif) <> '' AND orientation_produite_id IS NOT NULL)
    ),
    CONSTRAINT confirmation_sans_nouvelle CHECK (decision <> 'CONFIRMEE' OR orientation_produite_id IS NULL)
);
CREATE INDEX revue_dossier ON revue (dossier_id, date_revue);

CREATE TABLE message (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id   uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    auteur_id    uuid REFERENCES utilisateur (id) ON DELETE SET NULL,
    contenu      text NOT NULL CHECK (btrim(contenu) <> ''),
    date_envoi   timestamptz NOT NULL DEFAULT now(),
    lu           boolean NOT NULL DEFAULT false,
    date_lecture timestamptz,
    CONSTRAINT lecture_datee CHECK (lu = (date_lecture IS NOT NULL))
);
CREATE INDEX message_dossier ON message (dossier_id, date_envoi);

CREATE TABLE demande_rendez_vous (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    dossier_id        uuid NOT NULL REFERENCES dossier (id) ON DELETE CASCADE,
    type              type_rendez_vous NOT NULL,
    moment            moment_rendez_vous NOT NULL DEFAULT 'INDIFFERENT',
    creneau_souhaite  timestamptz,
    statut            statut_demande NOT NULL DEFAULT 'OUVERTE',
    date_demande      timestamptz NOT NULL DEFAULT now(),
    medecin_id        uuid REFERENCES medecin (soignant_id) ON DELETE SET NULL
);
CREATE INDEX rendez_vous_ouverts ON demande_rendez_vous (statut, date_demande) WHERE statut IN ('OUVERTE', 'EN_COURS');

-- =============================================================================
-- 6. Journal d'audit et qualité
-- =============================================================================

-- Une entrée par consultation et par modification d'un dossier. Table en ajout
-- seul. Pas de clé étrangère vers dossier ni utilisateur : la trace doit
-- survivre à la suppression d'un dossier ou d'un compte.
CREATE TABLE entree_journal (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    utilisateur_id  uuid NOT NULL,
    dossier_id      uuid,
    action          action_journal NOT NULL,
    horodatage      timestamptz NOT NULL DEFAULT now(),
    adresse_ip      inet,
    detail          text
);
CREATE INDEX journal_dossier ON entree_journal (dossier_id, horodatage);
CREATE INDEX journal_utilisateur ON entree_journal (utilisateur_id, horodatage);

CREATE TABLE rapport_qualite (
    id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    periode_debut              date NOT NULL,
    periode_fin                date NOT NULL,
    taux_urgences_reperees     real CHECK (taux_urgences_reperees     BETWEEN 0 AND 1),  -- cible >= 0,95
    taux_accord_dermatologues  real CHECK (taux_accord_dermatologues  BETWEEN 0 AND 1),  -- cible >= 0,80
    ecart_couleurs_peau        real CHECK (ecart_couleurs_peau        BETWEEN 0 AND 1),  -- cible <= 0,05
    taux_photos_exploitables   real CHECK (taux_photos_exploitables   BETWEEN 0 AND 1),  -- cible >= 0,90
    taux_fausses_alertes       real CHECK (taux_fausses_alertes       BETWEEN 0 AND 1),
    date_calcul                timestamptz NOT NULL DEFAULT now(),
    calcule_par                uuid REFERENCES utilisateur (id) ON DELETE SET NULL,
    CONSTRAINT periode_valide CHECK (periode_fin >= periode_debut)
);

-- =============================================================================
-- 7. Fonctions et déclencheurs (règles métier)
-- =============================================================================

-- Âge et consentement vérifiés à l'ouverture d'un dossier.
CREATE FUNCTION verifier_ouverture_dossier() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM patient
        WHERE utilisateur_id = NEW.patient_id
          AND date_naissance <= current_date - interval '18 years'
    ) THEN
        RAISE EXCEPTION 'Le patient doit avoir au moins 18 ans' USING ERRCODE = 'check_violation';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM consentement
        WHERE patient_id = NEW.patient_id AND type = 'UTILISATION_SERVICE'
          AND accorde AND date_retrait IS NULL
    ) THEN
        RAISE EXCEPTION 'Le patient n''a pas consenti à l''utilisation du service' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER dossier_ouverture BEFORE INSERT ON dossier
    FOR EACH ROW EXECUTE FUNCTION verifier_ouverture_dossier();

-- Les signes d'alerte priment sur l'IA : une orientation du moteur ne peut pas
-- descendre sous le niveau fixé par une règle d'alerte du même dossier.
-- Seul un soignant (revue avec motif) peut abaisser le niveau.
CREATE FUNCTION verifier_niveau_prudent() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    plancher niveau_urgence;
BEGIN
    IF NEW.source = 'MOTEUR_ORIENTATION' THEN
        SELECT max(niveau) INTO plancher
        FROM orientation
        WHERE dossier_id = NEW.dossier_id AND source = 'REGLE_ALERTE';
        IF plancher IS NOT NULL AND NEW.niveau < plancher THEN
            RAISE EXCEPTION 'Le moteur ne peut pas abaisser le niveau % fixé par une règle d''alerte', plancher
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER orientation_niveau_prudent BEFORE INSERT ON orientation
    FOR EACH ROW EXECUTE FUNCTION verifier_niveau_prudent();

-- Le niveau d'urgence du dossier suit l'orientation courante.
CREATE FUNCTION recopier_niveau_dossier() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE dossier SET niveau_urgence = NEW.niveau WHERE id = NEW.dossier_id;
    RETURN NEW;
END $$;

CREATE TRIGGER orientation_niveau_dossier AFTER INSERT ON orientation
    FOR EACH ROW EXECUTE FUNCTION recopier_niveau_dossier();

-- Une revue porte sur une orientation de son propre dossier, et une correction
-- est faite par un soignant (relecture) ou un médecin (confirmation).
CREATE FUNCTION verifier_revue() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM orientation WHERE id = NEW.orientation_id AND dossier_id = NEW.dossier_id)
       OR (NEW.orientation_produite_id IS NOT NULL AND NOT EXISTS (
            SELECT 1 FROM orientation
            WHERE id = NEW.orientation_produite_id AND dossier_id = NEW.dossier_id AND source = 'SOIGNANT'))
    THEN
        RAISE EXCEPTION 'La revue doit porter sur des orientations de son dossier (nouvelle orientation de source SOIGNANT)'
            USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.type = 'CONFIRMATION_MEDECIN'
       AND NOT EXISTS (SELECT 1 FROM medecin WHERE soignant_id = NEW.soignant_id) THEN
        RAISE EXCEPTION 'Seul un médecin peut confirmer ou corriger une orientation' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER revue_coherente BEFORE INSERT OR UPDATE ON revue
    FOR EACH ROW EXECUTE FUNCTION verifier_revue();

-- Le journal d'audit ne se modifie ni ne s'efface.
CREATE FUNCTION interdire_modification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'La table % est en ajout seul', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER journal_ajout_seul BEFORE UPDATE OR DELETE ON entree_journal
    FOR EACH ROW EXECUTE FUNCTION interdire_modification();
CREATE TRIGGER journal_pas_de_vidage BEFORE TRUNCATE ON entree_journal
    FOR EACH STATEMENT EXECUTE FUNCTION interdire_modification();

-- Tenir à jour la date de dernière modification des téléversements.
CREATE FUNCTION toucher_date_maj() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    NEW.date_maj := now();
    RETURN NEW;
END $$;

CREATE TRIGGER televersement_date_maj BEFORE UPDATE ON televersement
    FOR EACH ROW EXECUTE FUNCTION toucher_date_maj();

-- Règle d'alerte déclenchée par les réponses d'un dossier (même logique que
-- src/domain/alertes.ts) : toutes les questions de "toutes" à oui, et au moins
-- une de "une_parmi" à oui si cette liste existe. Renvoie la première par code.
CREATE FUNCTION regle_declenchee(p_dossier uuid, p_version text DEFAULT NULL)
RETURNS regle_alerte LANGUAGE sql STABLE AS $$
    WITH oui AS (
        SELECT question_code FROM reponse_alerte WHERE dossier_id = p_dossier AND valeur
    )
    SELECT r.*
    FROM regle_alerte r
    WHERE r.version = coalesce(p_version, (SELECT version FROM jeu_regles WHERE actif))
      AND NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(coalesce(r.condition -> 'toutes', '[]')) q
            WHERE q NOT IN (SELECT question_code FROM oui))
      AND (r.condition -> 'une_parmi' IS NULL OR EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(r.condition -> 'une_parmi') q
            WHERE q IN (SELECT question_code FROM oui)))
    ORDER BY r.code
    LIMIT 1
$$;

-- AnnuaireMedecins.dermatologueDisponible(pays)
CREATE FUNCTION dermatologue_disponible(p_pays char(2)) RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT EXISTS (
        SELECT 1
        FROM medecin m
        JOIN soignant s ON s.utilisateur_id = m.soignant_id
        JOIN utilisateur u ON u.id = s.utilisateur_id
        JOIN etablissement e ON e.id = s.etablissement_id
        WHERE m.specialite = 'DERMATOLOGUE' AND m.disponible AND u.actif AND e.pays = p_pays
    )
$$;

-- =============================================================================
-- 8. Vues
-- =============================================================================

-- Orientation courante de chaque dossier
CREATE VIEW orientation_courante AS
SELECT DISTINCT ON (dossier_id) *
FROM orientation
ORDER BY dossier_id, date_emission DESC, id;

-- Liste des dossiers à traiter, triée par urgence (espace médecin)
CREATE VIEW dossiers_par_urgence AS
SELECT d.id, d.code, d.statut, d.niveau_urgence, d.zone_corps, d.type_lesion,
       d.date_soumission,
       date_part('year', age(p.date_naissance))::int AS age_patient,
       o.destination, o.delai, o.raison, o.source, o.medecin_id
FROM dossier d
JOIN patient p ON p.utilisateur_id = d.patient_id
LEFT JOIN orientation_courante o ON o.dossier_id = d.id
WHERE d.statut IN ('EN_RELECTURE', 'ORIENTE')
ORDER BY d.niveau_urgence DESC, d.date_soumission;

-- AnnuaireMedecins.rechercher(specialite, pays)
CREATE VIEW annuaire_medecins AS
SELECT m.soignant_id AS medecin_id, s.prenom, s.nom, m.specialite, m.accepte_teleexpertise,
       e.nom AS etablissement, e.pays
FROM medecin m
JOIN soignant s ON s.utilisateur_id = m.soignant_id
JOIN utilisateur u ON u.id = s.utilisateur_id
LEFT JOIN etablissement e ON e.id = s.etablissement_id
WHERE m.disponible AND u.actif;

-- Accord des médecins avec le tri, par couleur de peau (critère d'écart <= 5 points)
CREATE VIEW accord_par_phototype AS
SELECT d.phototype,
       count(*) AS revues,
       avg((r.decision = 'CONFIRMEE')::int)::real AS taux_accord
FROM revue r
JOIN dossier d ON d.id = r.dossier_id
WHERE r.type = 'CONFIRMATION_MEDECIN'
GROUP BY d.phototype;

-- =============================================================================
-- 9. Données de référence
-- =============================================================================

INSERT INTO role (code, libelle, permissions) VALUES
    ('PATIENT',        'Patient',        '{dossier:creer,dossier:lire_les_siens,message:envoyer,rendez_vous:demander,droits:demander}'),
    ('SOIGNANT',       'Soignant',       '{dossier:lire_assignes,dossier:relire,message:envoyer}'),
    ('MEDECIN',        'Médecin',        '{dossier:lire_assignes,dossier:relire,dossier:confirmer,dossier:corriger,message:envoyer,rendez_vous:traiter}'),
    ('ADMINISTRATEUR', 'Administrateur', '{compte:gerer,role:gerer,annuaire:gerer,qualite:consulter,droits:traiter,regles:gerer,journal:consulter}');

-- Questions d'alerte (src/domain/alertes.ts)
INSERT INTO question_alerte (code, ordre, libelle, aide) VALUES
    ('GONFLEMENT_RESPIRATION', 1, 'Votre visage, vos lèvres ou votre langue gonflent-ils, ou avez-vous du mal à respirer ?', NULL),
    ('FIEVRE',                 2, 'Avez-vous de la fièvre ?', 'Vous avez chaud et des frissons, ou le thermomètre indique 38 °C ou plus.'),
    ('ROUGEUR_EXTENSION',      3, 'La rougeur s''étend-elle vite, d''heure en heure ?', NULL),
    ('DOULEUR_INTENSE',        4, 'Avez-vous une douleur très forte à cet endroit ?', NULL),
    ('CLOQUES_MUQUEUSES',      5, 'Avez-vous des cloques sur une grande partie du corps, ou des plaies dans la bouche, les yeux ou le sexe ?', NULL),
    ('TACHES_VIOLACEES',       6, 'Avez-vous des taches violacées qui ne s''effacent pas quand vous appuyez dessus ?',
                                  'Appuyez sur la tache avec un verre transparent : si elle reste visible à travers, répondez oui.');

-- Jeu de règles proposé : actif pour le développement, NON validé par le comité médical.
INSERT INTO jeu_regles (version, actif, valide_par_comite) VALUES ('2026-12-proposition', true, false);

INSERT INTO regle_alerte (version, code, situation, destination, delai, niveau, condition) VALUES
    ('2026-12-proposition', 'R1', 'Gonflement du visage ou difficulté à respirer',
        'URGENCES', 'IMMEDIAT', 'IMMEDIAT', '{"toutes": ["GONFLEMENT_RESPIRATION"]}'),
    ('2026-12-proposition', 'R2', 'Rougeur qui s''étend vite, avec fièvre ou douleur intense',
        'URGENCES', 'IMMEDIAT', 'IMMEDIAT', '{"toutes": ["ROUGEUR_EXTENSION"], "une_parmi": ["FIEVRE", "DOULEUR_INTENSE"]}'),
    ('2026-12-proposition', 'R3', 'Cloques étendues ou atteinte des muqueuses',
        'URGENCES', 'IMMEDIAT', 'IMMEDIAT', '{"toutes": ["CLOQUES_MUQUEUSES"]}'),
    ('2026-12-proposition', 'R4', 'Taches violacées qui ne s''effacent pas à la pression, avec fièvre',
        'URGENCES', 'IMMEDIAT', 'IMMEDIAT', '{"toutes": ["TACHES_VIOLACEES", "FIEVRE"]}');

-- Liens règle → questions, déduits des conditions
INSERT INTO regle_question (regle_id, question_code)
SELECT r.id, q.code
FROM regle_alerte r
CROSS JOIN LATERAL (
    SELECT jsonb_array_elements_text(coalesce(r.condition -> 'toutes', '[]')) AS code
    UNION
    SELECT jsonb_array_elements_text(coalesce(r.condition -> 'une_parmi', '[]'))
) q;

COMMIT;
