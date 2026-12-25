import { evaluerAlertes } from './alertes';
import {
  NIVEAUX,
  type AnalyseIA,
  type ControleQualite,
  type DelaiConseille,
  type Description,
  type Destination,
  type NiveauUrgence,
  type Orientation,
  type ReponsesAlerte,
} from './types';

/** Au-delà de ce seuil d'incertitude, un soignant relit le dossier. */
export const SEUIL_INCERTITUDE = 0.35;

const rang = (n: NiveauUrgence) => NIVEAUX.indexOf(n);
export const plusPrudent = (a: NiveauUrgence, b: NiveauUrgence) => (rang(a) >= rang(b) ? a : b);

const DEPUIS_NIVEAU: Record<NiveauUrgence, { destination: Destination; delai: DelaiConseille }> = {
  IMMEDIAT: { destination: 'URGENCES', delai: 'IMMEDIAT' },
  RAPIDE: { destination: 'DERMATOLOGUE', delai: 'RAPIDE' },
  PROGRAMME: { destination: 'DERMATOLOGUE', delai: 'RENDEZ_VOUS_PROGRAMME' },
  FAIBLE: { destination: 'GENERALISTE', delai: 'QUELQUES_JOURS' },
  NON_EVALUE: { destination: 'RELECTURE_SOIGNANT', delai: 'A_FIXER_PAR_EQUIPE' },
};

/** Orientation immédiate quand un signe grave est déclaré, avant toute photo. */
export function orientationUrgence(reponses: ReponsesAlerte): Orientation | undefined {
  const regle = evaluerAlertes(reponses);
  if (!regle) return undefined;
  return {
    destination: 'URGENCES',
    delai: 'IMMEDIAT',
    niveau: 'IMMEDIAT',
    raison: `Vous avez signalé un signe grave : ${regle.situation.toLowerCase()}.`,
    source: 'REGLE_ALERTE',
    regle: regle.code,
    date: new Date().toISOString(),
  };
}

/** Niveau déduit des réponses sur la lésion (règles du comité, sans IA). */
function niveauDescription(d: Description, r: ReponsesAlerte): { niveau: NiveauUrgence; raison: string } {
  if (d.type === 'ERUPTION' && r.FIEVRE) {
    return { niveau: 'IMMEDIAT', raison: 'Une éruption accompagnée de fièvre doit être vue sans attendre.' };
  }
  if (d.type === 'GRAIN_DE_BEAUTE' && d.grainChange) {
    return {
      niveau: 'RAPIDE',
      raison: 'Un grain de beauté qui change, saigne ou diffère des autres doit être examiné par un dermatologue.',
    };
  }
  if (d.resisteTraitement || d.anciennete === 'PLUS_MOIS') {
    return {
      niveau: 'PROGRAMME',
      raison: 'Le problème dure ou revient malgré un traitement : un dermatologue peut chercher la cause.',
    };
  }
  return {
    niveau: 'FAIBLE',
    raison: 'Le problème est récent et vous n’avez signalé aucun signe d’alerte : un généraliste peut vous examiner.',
  };
}

/**
 * Moteur d'orientation : combine règles, contrôle de la photo et analyse IA,
 * et retient toujours le niveau le plus prudent. L'IA peut relever le niveau,
 * jamais l'abaisser.
 */
export function orienter(params: {
  reponses: ReponsesAlerte;
  description: Description;
  controle?: ControleQualite;
  analyse?: AnalyseIA;
  dermatologueDisponible: boolean;
}): Orientation {
  const { reponses, description, controle, analyse, dermatologueDisponible } = params;
  const date = new Date().toISOString();

  const urgence = orientationUrgence(reponses);
  if (urgence) return urgence;

  const base = niveauDescription(description, reponses);
  if (base.niveau === 'IMMEDIAT') {
    return { ...DEPUIS_NIVEAU.IMMEDIAT, niveau: 'IMMEDIAT', raison: base.raison, source: 'MOTEUR_ORIENTATION', date };
  }

  if (analyse?.urgenceSuspectee) {
    return {
      ...DEPUIS_NIVEAU.IMMEDIAT,
      niveau: 'IMMEDIAT',
      raison: 'L’analyse de la photo montre des signes qui demandent d’être vus sans attendre.',
      source: 'MOTEUR_ORIENTATION',
      date,
    };
  }

  if (!controle?.exploitable) {
    return {
      destination: 'RELECTURE_SOIGNANT',
      delai: 'A_FIXER_PAR_EQUIPE',
      niveau: base.niveau,
      raison: 'La photo ne permet pas une orientation fiable : un soignant va regarder votre dossier.',
      source: 'MOTEUR_ORIENTATION',
      date,
    };
  }

  if (!analyse || analyse.incertitude > SEUIL_INCERTITUDE) {
    return {
      destination: 'RELECTURE_SOIGNANT',
      delai: 'A_FIXER_PAR_EQUIPE',
      niveau: base.niveau,
      raison: 'L’analyse automatique ne suffit pas pour vous orienter : un soignant va regarder votre dossier.',
      source: 'MOTEUR_ORIENTATION',
      date,
    };
  }

  const niveau = plusPrudent(base.niveau, analyse.niveauEstime);
  let { destination, delai } = DEPUIS_NIVEAU[niveau];
  let raison = niveau === base.niveau ? base.raison : 'L’analyse de vos réponses conseille un avis plus rapide.';

  if (destination === 'DERMATOLOGUE' && !dermatologueDisponible) {
    destination = 'TELEEXPERTISE';
    raison += ' Aucun dermatologue n’est disponible près de vous : votre dossier lui est envoyé à distance.';
  }

  return { destination, delai, niveau, raison, source: 'MOTEUR_ORIENTATION', date };
}
