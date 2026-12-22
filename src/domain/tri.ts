import { orientationCourante } from './store';
import type { Compte, Destination, Dossier } from './types';

/** Ordre de la file : du plus urgent au moins urgent. La relecture passe tôt, car l'IA a douté. */
const POIDS: Record<Destination, number> = {
  URGENCES: 0,
  RELECTURE_SOIGNANT: 1,
  DERMATOLOGUE: 2,
  TELEEXPERTISE: 3,
  GENERALISTE: 4,
};
const POIDS_DELAI = { IMMEDIAT: 0, RAPIDE: 1, A_FIXER_PAR_EQUIPE: 2, RENDEZ_VOUS_PROGRAMME: 3, QUELQUES_JOURS: 4 };

/** Accès limité aux soignants concernés. */
const VISIBLES: Record<string, Destination[]> = {
  DERMATOLOGUE: ['URGENCES', 'RELECTURE_SOIGNANT', 'DERMATOLOGUE', 'TELEEXPERTISE'],
  GENERALISTE: ['URGENCES', 'RELECTURE_SOIGNANT', 'GENERALISTE'],
  SOIGNANT: ['URGENCES', 'RELECTURE_SOIGNANT'],
};

export function estVisible(d: Dossier, c: Compte) {
  const cle = c.role === 'SOIGNANT' ? 'SOIGNANT' : c.specialite ?? 'GENERALISTE';
  return (VISIBLES[cle] ?? []).includes(d.orientations[0].destination);
}

export const aTraiter = (d: Dossier) => d.statut === 'ORIENTE' || d.statut === 'EN_RELECTURE';

export function trierParUrgence(a: Dossier, b: Dossier) {
  const oa = orientationCourante(a);
  const ob = orientationCourante(b);
  return (
    POIDS[oa.destination] - POIDS[ob.destination] ||
    POIDS_DELAI[oa.delai] - POIDS_DELAI[ob.delai] ||
    new Date(a.dateCreation).getTime() - new Date(b.dateCreation).getTime()
  );
}
