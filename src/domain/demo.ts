import type {
  Compte,
  ComptePatient,
  DelaiConseille,
  Destination,
  Dossier,
  Journal,
  NiveauUrgence,
  Orientation,
  TypeLesion,
  ZoneCorps,
} from './types';

/**
 * Données fictives pour la démonstration du prototype.
 * Personnes, comptes et dossiers sont inventés.
 */

export const MOT_DE_PASSE_DEMO = 'salama2026';
export const CODE_OTP_DEMO = '123456';

export const PATIENT_DEMO: ComptePatient = {
  id: 'p-demo',
  prenom: 'Rina',
  email: 'patient@asalama.test',
  motDePasse: MOT_DE_PASSE_DEMO,
  anneeNaissance: 1984,
  consentementService: true,
  consentementEntrainement: false,
  demandesDroits: [],
};

export const COMPTES_DEMO: Compte[] = [
  {
    id: 'c1',
    nom: 'Dr Hery Rakotomalala',
    email: 'dermato@asalama.test',
    role: 'MEDECIN',
    specialite: 'DERMATOLOGUE',
    etablissement: 'CHU de référence',
    doubleAuth: true,
    actif: true,
    disponible: true,
  },
  {
    id: 'c2',
    nom: 'Dr Voahangy Randria',
    email: 'generaliste@asalama.test',
    role: 'MEDECIN',
    specialite: 'GENERALISTE',
    etablissement: 'Centre de santé de base',
    doubleAuth: true,
    actif: true,
    disponible: true,
  },
  {
    id: 'c3',
    nom: 'Mamy Andrianarisoa',
    email: 'soignant@asalama.test',
    role: 'SOIGNANT',
    etablissement: 'Centre de santé de base',
    doubleAuth: true,
    actif: true,
    disponible: true,
  },
  {
    id: 'c4',
    nom: 'Fanja Rasoanaivo',
    email: 'admin@asalama.test',
    role: 'ADMINISTRATEUR',
    etablissement: 'Équipe A-Salama',
    doubleAuth: true,
    actif: true,
    disponible: false,
  },
  {
    id: 'c5',
    nom: 'Dr Lova Rabe',
    email: 'l.rabe@asalama.test',
    role: 'MEDECIN',
    specialite: 'DERMATOLOGUE',
    etablissement: 'Clinique partenaire',
    doubleAuth: false,
    actif: false,
    disponible: false,
  },
];

// Générateur pseudo-aléatoire déterministe : la démo est identique à chaque lancement.
function generateur(graine: number) {
  let s = graine;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const DELAI_PAR_DESTINATION: Record<Destination, DelaiConseille> = {
  URGENCES: 'IMMEDIAT',
  DERMATOLOGUE: 'RAPIDE',
  TELEEXPERTISE: 'RAPIDE',
  GENERALISTE: 'QUELQUES_JOURS',
  RELECTURE_SOIGNANT: 'A_FIXER_PAR_EQUIPE',
};
const NIVEAU_PAR_DESTINATION: Record<Destination, NiveauUrgence> = {
  URGENCES: 'IMMEDIAT',
  DERMATOLOGUE: 'RAPIDE',
  TELEEXPERTISE: 'RAPIDE',
  GENERALISTE: 'FAIBLE',
  RELECTURE_SOIGNANT: 'NON_EVALUE',
};

const RAISONS: Record<Destination, string> = {
  URGENCES: 'Signe grave déclaré : rougeur qui s’étend vite, avec fièvre.',
  DERMATOLOGUE: 'Grain de beauté qui a changé de forme depuis deux mois.',
  TELEEXPERTISE: 'Lésion qui revient malgré un traitement, pas de dermatologue proche.',
  GENERALISTE: 'Éruption légère et récente, sans signe d’alerte.',
  RELECTURE_SOIGNANT: 'Photo trop sombre après deux essais.',
};

function orientation(destination: Destination, il_y_a_minutes: number, source: Orientation['source'] = 'MOTEUR_ORIENTATION'): Orientation {
  return {
    destination,
    delai: DELAI_PAR_DESTINATION[destination],
    niveau: NIVEAU_PAR_DESTINATION[destination],
    raison: RAISONS[destination],
    source,
    date: new Date(Date.now() - il_y_a_minutes * 60000).toISOString(),
  };
}

const ZONES: ZoneCorps[] = ['TETE_COU', 'BRAS_MAINS', 'TRONC', 'JAMBES_PIEDS'];
const TYPES: Record<Destination, TypeLesion> = {
  URGENCES: 'ERUPTION',
  DERMATOLOGUE: 'GRAIN_DE_BEAUTE',
  TELEEXPERTISE: 'AUTRE',
  GENERALISTE: 'ERUPTION',
  RELECTURE_SOIGNANT: 'BOUTON_PLAIE',
};

function code(n: number) {
  return `AS-${(4100 + n * 37).toString().slice(-4)}`;
}

/** Dossiers en attente d'une décision médicale (la file du soignant). */
function dossiersEnAttente(): Dossier[] {
  const file: [Destination, number, number, Dossier['statut']][] = [
    ['URGENCES', 12, 41, 'ORIENTE'],
    ['RELECTURE_SOIGNANT', 35, 27, 'EN_RELECTURE'],
    ['DERMATOLOGUE', 50, 58, 'ORIENTE'],
    ['RELECTURE_SOIGNANT', 95, 33, 'EN_RELECTURE'],
    ['DERMATOLOGUE', 180, 46, 'ORIENTE'],
    ['TELEEXPERTISE', 240, 62, 'ORIENTE'],
    ['GENERALISTE', 300, 24, 'ORIENTE'],
    ['GENERALISTE', 420, 31, 'ORIENTE'],
  ];
  return file.map(([destination, minutes, age, statut], i) => ({
    id: `d${i + 1}`,
    code: code(i + 1),
    estMoi: false,
    patient: { age, nom: `Patient ${code(i + 1)}` },
    dateCreation: new Date(Date.now() - minutes * 60000).toISOString(),
    statut,
    zone: ZONES[i % 4],
    reponses: {
      GONFLEMENT_RESPIRATION: false,
      FIEVRE: destination === 'URGENCES',
      ROUGEUR_EXTENSION: destination === 'URGENCES',
      DOULEUR_INTENSE: false,
      CLOQUES_MUQUEUSES: false,
      TACHES_VIOLACEES: false,
    },
    description: {
      type: TYPES[destination],
      anciennete: destination === 'DERMATOLOGUE' ? 'PLUS_MOIS' : 'MOINS_SEMAINE',
      grainChange: destination === 'DERMATOLOGUE' ? true : undefined,
      resisteTraitement: destination === 'TELEEXPERTISE',
    },
    controle: {
      nettete: destination === 'RELECTURE_SOIGNANT' ? 0.42 : 0.86,
      luminosite: destination === 'RELECTURE_SOIGNANT' ? 0.31 : 0.8,
      cadrage: 0.82,
      exploitable: destination !== 'RELECTURE_SOIGNANT',
    },
    analyse:
      destination === 'RELECTURE_SOIGNANT'
        ? undefined
        : {
            versionModele: 'simulation-0.1',
            incertitude: 0.18 + (i % 3) * 0.05,
            urgenceSuspectee: false,
            niveauEstime: NIVEAU_PAR_DESTINATION[destination],
            scores: [
              { categorie: destination === 'DERMATOLOGUE' ? 'Lésion pigmentée' : 'Eczéma', probabilite: 0.64 },
              { categorie: 'Infection fongique', probabilite: 0.22 },
              { categorie: 'Autre', probabilite: 0.14 },
            ],
          },
    orientations: [orientation(destination, minutes - 1)],
    revues: [],
    messages: [],
    phototype: (['V-VI', 'III-IV', 'V-VI', 'I-II'] as const)[i % 4],
  }));
}

/** Historique des dossiers déjà revus : sert aux indicateurs de qualité. */
function historique(): Dossier[] {
  const alea = generateur(42);
  const destinations: Destination[] = ['URGENCES', 'DERMATOLOGUE', 'GENERALISTE', 'GENERALISTE', 'DERMATOLOGUE', 'RELECTURE_SOIGNANT'];
  const phototypes = ['I-II', 'III-IV', 'V-VI', 'V-VI'] as const;
  const resultat: Dossier[] = [];
  for (let i = 0; i < 64; i++) {
    const proposee = destinations[Math.floor(alea() * destinations.length)];
    const phototype = phototypes[Math.floor(alea() * phototypes.length)];
    // Taux d'accord légèrement plus faible sur peaux foncées, pour rendre l'indicateur d'écart visible.
    const seuilAccord = phototype === 'V-VI' ? 0.8 : 0.86;
    const accord = alea() < seuilAccord;
    let finale: Destination = proposee;
    if (!accord) {
      finale =
        proposee === 'GENERALISTE' ? (alea() < 0.25 ? 'URGENCES' : 'DERMATOLOGUE') : proposee === 'URGENCES' ? 'GENERALISTE' : 'GENERALISTE';
    }
    const minutes = 60 * 24 * (2 + Math.floor(alea() * 28));
    const exploitable = alea() < 0.92;
    const orientations = [orientation(proposee, minutes)];
    if (!accord) orientations.push(orientation(finale, minutes - 90, 'SOIGNANT'));
    resultat.push({
      id: `h${i + 1}`,
      code: code(i + 20),
      estMoi: false,
      patient: { age: 18 + Math.floor(alea() * 60), nom: `Patient ${code(i + 20)}` },
      dateCreation: new Date(Date.now() - minutes * 60000).toISOString(),
      statut: 'CLOS',
      zone: ZONES[i % 4],
      reponses: {},
      controle: { nettete: 0.8, luminosite: 0.8, cadrage: 0.8, exploitable },
      orientations,
      revues: [
        {
          id: `r${i}`,
          auteur: proposee === 'DERMATOLOGUE' ? 'Dr Hery Rakotomalala' : 'Dr Voahangy Randria',
          decision: accord ? 'CONFIRMEE' : 'CORRIGEE',
          motif: accord ? undefined : 'Aspect clinique différent à l’examen de la photo.',
          date: new Date(Date.now() - (minutes - 90) * 60000).toISOString(),
        },
      ],
      messages: [],
      phototype,
    });
  }
  return resultat;
}

export function dossiersDemo(): Dossier[] {
  return [...dossiersEnAttente(), ...historique()];
}

export function journalDemo(): Journal[] {
  return [
    { id: 'j1', date: new Date(Date.now() - 20 * 60000).toISOString(), acteur: 'Dr Hery Rakotomalala', action: 'CONSULTATION', dossier: code(3) },
    { id: 'j2', date: new Date(Date.now() - 18 * 60000).toISOString(), acteur: 'Dr Hery Rakotomalala', action: 'MODIFICATION', dossier: code(3) },
    { id: 'j3', date: new Date(Date.now() - 65 * 60000).toISOString(), acteur: 'Mamy Andrianarisoa', action: 'CONSULTATION', dossier: code(2) },
  ];
}
