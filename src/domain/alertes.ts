import type { CodeQuestion, ReponsesAlerte } from './types';

/**
 * Questions et règles d'alerte : fixes, écrites par des médecins, sans IA.
 * Version proposée d'après le tableau du cahier des charges,
 * à faire valider par le comité médical avant tout usage réel.
 */
export const VERSION_REGLES = '2026-12-proposition';

export type QuestionAlerte = {
  code: CodeQuestion;
  question: string;
  aide?: string;
};

export const QUESTIONS_ALERTE: QuestionAlerte[] = [
  {
    code: 'GONFLEMENT_RESPIRATION',
    question: 'Votre visage, vos lèvres ou votre langue gonflent-ils, ou avez-vous du mal à respirer ?',
  },
  {
    code: 'FIEVRE',
    question: 'Avez-vous de la fièvre ?',
    aide: 'Vous avez chaud et des frissons, ou le thermomètre indique 38 °C ou plus.',
  },
  {
    code: 'ROUGEUR_EXTENSION',
    question: 'La rougeur s’étend-elle vite, d’heure en heure ?',
  },
  {
    code: 'DOULEUR_INTENSE',
    question: 'Avez-vous une douleur très forte à cet endroit ?',
  },
  {
    code: 'CLOQUES_MUQUEUSES',
    question:
      'Avez-vous des cloques sur une grande partie du corps, ou des plaies dans la bouche, les yeux ou le sexe ?',
  },
  {
    code: 'TACHES_VIOLACEES',
    question: 'Avez-vous des taches violacées qui ne s’effacent pas quand vous appuyez dessus ?',
    aide: 'Appuyez sur la tache avec un verre transparent : si elle reste visible à travers, répondez oui.',
  },
];

export type RegleAlerte = {
  code: string;
  situation: string;
  sApplique: (r: ReponsesAlerte) => boolean;
};

export const REGLES_ALERTE: RegleAlerte[] = [
  {
    code: 'R1',
    situation: 'Gonflement du visage ou difficulté à respirer',
    sApplique: (r) => !!r.GONFLEMENT_RESPIRATION,
  },
  {
    code: 'R2',
    situation: 'Rougeur qui s’étend vite, avec fièvre ou douleur intense',
    sApplique: (r) => !!r.ROUGEUR_EXTENSION && (!!r.FIEVRE || !!r.DOULEUR_INTENSE),
  },
  {
    code: 'R3',
    situation: 'Cloques étendues ou atteinte des muqueuses',
    sApplique: (r) => !!r.CLOQUES_MUQUEUSES,
  },
  {
    code: 'R4',
    situation: 'Taches violacées qui ne s’effacent pas à la pression, avec fièvre',
    sApplique: (r) => !!r.TACHES_VIOLACEES && !!r.FIEVRE,
  },
];

/** Renvoie la première règle grave déclenchée, ou undefined. */
export function evaluerAlertes(reponses: ReponsesAlerte): RegleAlerte | undefined {
  return REGLES_ALERTE.find((r) => r.sApplique(reponses));
}
