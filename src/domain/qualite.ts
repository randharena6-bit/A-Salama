import type { Dossier } from './types';

export type Indicateur = {
  code: string;
  libelle: string;
  valeur: number | null;
  /** Seuil proposé par le cahier des charges. */
  cible: number;
  sens: 'MIN' | 'MAX';
  unite: '%' | 'points';
  detail: string;
};

const part = (n: number, total: number) => (total ? (n / total) * 100 : null);

/** Indicateurs calculés à partir des dossiers revus par un médecin. */
export function calculerQualite(dossiers: Dossier[]) {
  const revus = dossiers.filter((d) => d.revues.length > 0);
  const initiale = (d: Dossier) => d.orientations[0].destination;
  const finale = (d: Dossier) => d.orientations[d.orientations.length - 1].destination;
  const accord = (d: Dossier) => d.revues[d.revues.length - 1].decision === 'CONFIRMEE';

  const urgentsReels = revus.filter((d) => finale(d) === 'URGENCES');
  const urgentsReperes = urgentsReels.filter((d) => initiale(d) === 'URGENCES');

  const parPeau = (['I-II', 'III-IV', 'V-VI'] as const).map((p) => {
    const groupe = revus.filter((d) => d.phototype === p);
    return { phototype: p, total: groupe.length, accord: part(groupe.filter(accord).length, groupe.length) };
  });
  const taux = parPeau.map((g) => g.accord).filter((x): x is number => x !== null);
  const ecart = taux.length > 1 ? Math.max(...taux) - Math.min(...taux) : null;

  const avecControle = dossiers.filter((d) => d.controle);
  const alertesEmises = revus.filter((d) => initiale(d) === 'URGENCES');
  const faussesAlertes = alertesEmises.filter((d) => finale(d) !== 'URGENCES');

  const indicateurs: Indicateur[] = [
    {
      code: 'URGENTS',
      libelle: 'Cas urgents correctement repérés',
      valeur: part(urgentsReperes.length, urgentsReels.length),
      cible: 95,
      sens: 'MIN',
      unite: '%',
      detail: `${urgentsReperes.length} sur ${urgentsReels.length} cas jugés urgents par un médecin. Chaque cas manqué doit être analysé.`,
    },
    {
      code: 'ACCORD',
      libelle: 'Accord des médecins avec l’orientation',
      valeur: part(revus.filter(accord).length, revus.length),
      cible: 80,
      sens: 'MIN',
      unite: '%',
      detail: `${revus.filter(accord).length} orientations confirmées sur ${revus.length} revues.`,
    },
    {
      code: 'PEAU',
      libelle: 'Écart d’accord entre couleurs de peau',
      valeur: ecart,
      cible: 5,
      sens: 'MAX',
      unite: 'points',
      detail: 'Différence entre le groupe le mieux et le moins bien orienté.',
    },
    {
      code: 'PHOTOS',
      libelle: 'Photos exploitables après guidage',
      valeur: part(avecControle.filter((d) => d.controle!.exploitable).length, avecControle.length),
      cible: 90,
      sens: 'MIN',
      unite: '%',
      detail: `${avecControle.length} photos contrôlées.`,
    },
  ];

  return {
    indicateurs,
    parPeau,
    faussesAlertes: { nombre: faussesAlertes.length, total: alertesEmises.length },
    nbRevus: revus.length,
  };
}

export const atteint = (i: Indicateur) =>
  i.valeur === null ? null : i.sens === 'MIN' ? i.valeur >= i.cible : i.valeur <= i.cible;
