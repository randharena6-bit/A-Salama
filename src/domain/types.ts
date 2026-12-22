/** Modèle du domaine, aligné sur Docs/uml/02-classes-domaine.puml. */

export type Destination =
  | 'URGENCES'
  | 'DERMATOLOGUE'
  | 'GENERALISTE'
  | 'TELEEXPERTISE'
  | 'RELECTURE_SOIGNANT';

export type DelaiConseille =
  | 'IMMEDIAT'
  | 'RAPIDE'
  | 'RENDEZ_VOUS_PROGRAMME'
  | 'QUELQUES_JOURS'
  | 'A_FIXER_PAR_EQUIPE';

/** Niveaux ordonnés : plus l'indice est élevé, plus c'est urgent. */
export const NIVEAUX = ['NON_EVALUE', 'FAIBLE', 'PROGRAMME', 'RAPIDE', 'IMMEDIAT'] as const;
export type NiveauUrgence = (typeof NIVEAUX)[number];

export type SourceOrientation = 'REGLE_ALERTE' | 'MOTEUR_ORIENTATION' | 'SOIGNANT';

export type StatutDossier =
  | 'EN_ATTENTE_ENVOI'
  | 'EN_ANALYSE'
  | 'EN_RELECTURE'
  | 'ORIENTE'
  | 'CONFIRME'
  | 'CORRIGE'
  | 'CLOS';

export type ZoneCorps = 'TETE_COU' | 'BRAS_MAINS' | 'TRONC' | 'JAMBES_PIEDS';
export type TypeLesion = 'GRAIN_DE_BEAUTE' | 'ERUPTION' | 'BOUTON_PLAIE' | 'AUTRE';
export type Anciennete = 'MOINS_SEMAINE' | 'UNE_A_QUATRE_SEMAINES' | 'PLUS_MOIS';

export type Description = {
  type: TypeLesion;
  anciennete: Anciennete;
  /** Grain de beauté qui change, saigne ou diffère des autres. */
  grainChange?: boolean;
  /** Persiste ou revient malgré un traitement. */
  resisteTraitement: boolean;
};

export type ReponsesAlerte = Partial<Record<CodeQuestion, boolean>>;

export type CodeQuestion =
  | 'GONFLEMENT_RESPIRATION'
  | 'FIEVRE'
  | 'ROUGEUR_EXTENSION'
  | 'DOULEUR_INTENSE'
  | 'CLOQUES_MUQUEUSES'
  | 'TACHES_VIOLACEES';

export type ControleQualite = {
  nettete: number;
  luminosite: number;
  cadrage: number;
  exploitable: boolean;
  conseil?: string;
};

export type ScoreCategorie = { categorie: string; probabilite: number };

export type AnalyseIA = {
  versionModele: string;
  incertitude: number;
  urgenceSuspectee: boolean;
  niveauEstime: NiveauUrgence;
  scores: ScoreCategorie[];
};

export type Orientation = {
  destination: Destination;
  delai: DelaiConseille;
  niveau: NiveauUrgence;
  raison: string;
  source: SourceOrientation;
  date: string;
  regle?: string;
};

export type Revue = {
  id: string;
  auteur: string;
  decision: 'CONFIRMEE' | 'CORRIGEE';
  motif?: string;
  date: string;
};

export type Message = {
  id: string;
  auteur: 'PATIENT' | 'SOIGNANT';
  nomAuteur: string;
  contenu: string;
  date: string;
};

export type DemandeRendezVous = {
  type: 'TELECONSULTATION' | 'PRESENTIEL';
  moment: 'MATIN' | 'APRES_MIDI' | 'INDIFFERENT';
  date: string;
  statut: 'OUVERTE' | 'TRAITEE';
};

export type Dossier = {
  id: string;
  /** Code court à montrer au médecin. */
  code: string;
  /** true si le dossier appartient au patient de cet appareil. */
  estMoi: boolean;
  patient: { age: number; nom: string };
  dateCreation: string;
  statut: StatutDossier;
  zone?: ZoneCorps;
  reponses: ReponsesAlerte;
  description?: Description;
  photoUri?: string;
  controle?: ControleQualite;
  analyse?: AnalyseIA;
  /** Historique des orientations, la dernière est la courante. */
  orientations: Orientation[];
  revues: Revue[];
  messages: Message[];
  rendezVous?: DemandeRendezVous;
  /** Couleur de peau (échelle de Fitzpatrick), pour suivre les écarts de performance. */
  phototype?: 'I-II' | 'III-IV' | 'V-VI';
};

export type Role = 'MEDECIN' | 'SOIGNANT' | 'ADMINISTRATEUR';

export type Compte = {
  id: string;
  nom: string;
  email: string;
  role: Role;
  specialite?: 'GENERALISTE' | 'DERMATOLOGUE';
  etablissement: string;
  doubleAuth: boolean;
  actif: boolean;
  /** Visible dans l'annuaire, accepte de recevoir des dossiers. */
  disponible: boolean;
};

export type Journal = {
  id: string;
  date: string;
  acteur: string;
  action: 'CONSULTATION' | 'MODIFICATION' | 'EXPORT' | 'SUPPRESSION';
  dossier?: string;
};

export type Patient = {
  anneeNaissance?: number;
  consentementService: boolean;
  consentementEntrainement: boolean;
  demandesDroits: { type: 'ACCES' | 'SUPPRESSION'; date: string }[];
};

export type Brouillon = {
  reponses: ReponsesAlerte;
  zone?: ZoneCorps;
  description?: Description;
  photoUri?: string;
  controle?: ControleQualite;
};
