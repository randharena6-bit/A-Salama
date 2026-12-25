import { REGIONS } from './libelles';
import modele from './modele-peau.json';
import { SEUIL_INCERTITUDE } from './orientation';
import { CLASSES_SVM, DECALAGE_SVM, effectif, predireSvm } from './svm';
import type { AnalyseIA, Description, RegionCorps, Symptomes, ZoneCorps } from './types';

/**
 * Analyse embarquée : combine deux modèles entraînés sur 1 641 lésions réelles et retient l'avis
 * le plus prudent. Ils utilisent l'âge, la zone et les symptômes. ILS NE REGARDENT PAS LA PHOTO.
 * - régression logistique : modele-peau.json (ia/entrainer.py)
 * - SVM : ia/modeles/modele_peau.pkl, exporté dans modele-svm.json (ia/exporter_app.py)
 * Performances et limites : ia/rapport/evaluation_app.md.
 */

const VERSION = 'symptomes-2.0';

const LIBELLES: Record<string, string> = {
  ACK: 'Kératose actinique',
  BCC: 'Carcinome basocellulaire',
  MEL: 'Mélanome',
  NEV: 'Grain de beauté bénin',
  SCC: 'Carcinome épidermoïde',
  SEK: 'Kératose séborrhéique',
};

type Cas = { age: number; zone: ZoneCorps; region?: RegionCorps; symptomes: Symptomes };

/** Lésions couvertes par les données d'entraînement : ni éruption, ni plaie ou bouton récent. */
export function lesionCouverte(d: Pick<Description, 'type' | 'anciennete'>): boolean {
  return d.type === 'GRAIN_DE_BEAUTE' || (d.type === 'BOUTON_PLAIE' && d.anciennete === 'PLUS_MOIS');
}

/** Suspicion de cancer, recalée pour que SEUIL_INCERTITUDE écarte au plus 5 % des cancers. */
function suspicion(proba: number[], classes: string[], decalage: number): number {
  const brut = proba.reduce((s, p, i) => (modele.cancers.includes(classes[i]) ? s + p : s), 0);
  const p = Math.min(Math.max(brut, 1e-6), 1 - 1e-6);
  return 1 / (1 + Math.exp(-(Math.log(p / (1 - p)) + decalage)));
}

function predireLineaire({ age, zone, symptomes }: Cas): number[] {
  const a = (age - 60) / 15;
  const x = modele.variables.map((v) => {
    if (v === 'age') return a;
    if (v === 'age2') return a * a;
    return v === zone || symptomes[v as keyof Symptomes] === true ? 1 : 0;
  });
  const z = modele.poids.map((w, i) => w.reduce((s, wj, j) => s + wj * x[j], modele.constantes[i]));
  const max = Math.max(...z);
  const e = z.map((v) => Math.exp(v - max));
  const total = e.reduce((s, v) => s + v, 0);
  return e.map((v) => v / total);
}

/** Sans région précise : moyenne sur les régions de la zone, selon leur fréquence dans les données. */
function predireSvmZone({ age, zone, region, symptomes }: Cas): number[] {
  if (region) return predireSvm(age, region, symptomes);
  const regions = Object.keys(REGIONS[zone]) as RegionCorps[];
  const total = regions.reduce((s, r) => s + effectif(r), 0);
  const p = regions.map((r) => predireSvm(age, r, symptomes).map((v) => (v * effectif(r)) / total));
  return CLASSES_SVM.map((_, i) => p.reduce((s, ligne) => s + ligne[i], 0));
}

export function evaluerCas(cas: Cas) {
  const lineaire = predireLineaire(cas);
  const svm = predireSvmZone(cas);
  const sLineaire = suspicion(lineaire, modele.classes, modele.decalage);
  const sSvm = suspicion(svm, CLASSES_SVM, DECALAGE_SVM);
  return { lineaire, svm, sLineaire, sSvm, suspicion: Math.max(sLineaire, sSvm) };
}

export function analyser(params: {
  age?: number;
  zone?: ZoneCorps;
  region?: RegionCorps;
  description: Description;
}): AnalyseIA {
  const { age, zone, region, description } = params;
  const { symptomes } = description;
  if (!age || !zone || !symptomes || !lesionCouverte(description)) {
    // Hors du domaine des modèles : aucune estimation, un soignant relit.
    return { versionModele: VERSION, incertitude: 1, urgenceSuspectee: false, niveauEstime: 'NON_EVALUE', scores: [] };
  }

  const cas: Cas = { age, zone, region, symptomes };
  const r = evaluerCas(cas);
  const scores = modele.classes
    .map((code, i) => ({ code, probabilite: (r.lineaire[i] + r.svm[CLASSES_SVM.indexOf(code)]) / 2 }))
    .sort((s, t) => t.probabilite - s.probabilite);

  // Effet de chaque réponse : on la change, seule, et on recalcule.
  const influences = (Object.keys(symptomes) as (keyof Symptomes)[])
    .map((s) => ({
      symptome: s,
      present: symptomes[s],
      suspicionSiInverse: evaluerCas({ ...cas, symptomes: { ...symptomes, [s]: !symptomes[s] } }).suspicion,
    }))
    .sort((s, t) => Math.abs(t.suspicionSiInverse - r.suspicion) - Math.abs(s.suspicionSiInverse - r.suspicion));

  return {
    versionModele: VERSION,
    // Entre les deux seuils, l'incertitude dépasse SEUIL_INCERTITUDE et un soignant relit.
    incertitude: Math.min(r.suspicion, 1 - r.suspicion),
    urgenceSuspectee: false,
    niveauEstime:
      r.suspicion >= SEUIL_INCERTITUDE ? 'RAPIDE' : scores[0].code === 'ACK' ? 'PROGRAMME' : 'FAIBLE',
    scores: scores.map((s) => ({ categorie: LIBELLES[s.code], probabilite: s.probabilite })),
    detail: {
      suspicion: r.suspicion,
      parModele: [
        { nom: 'Régression logistique', suspicion: r.sLineaire },
        { nom: 'SVM', suspicion: r.sSvm },
      ],
      influences,
    },
  };
}
