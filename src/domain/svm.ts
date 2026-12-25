import modele from './modele-svm.json';
import type { RegionCorps, Symptomes } from './types';

/**
 * Le SVM de ia/modeles/modele_peau.pkl, recalculé à l'identique (exporté par ia/exporter_app.py).
 * Noyau RBF, un classifieur par paire de catégories, puis probabilités couplées comme dans libsvm.
 */

const K = modele.classes.length;
const NB_COEFS = K - 1;

/** Couplage par paires de libsvm (Wu, Lin et Weng, 2004). r[i][j] : probabilité de i contre j. */
function coupler(r: number[][]): number[] {
  const Q = r.map((_, t) =>
    r.map((__, j) =>
      j === t ? r.reduce((s, ligne, i) => (i === t ? s : s + ligne[t] ** 2), 0) : -r[j][t] * r[t][j],
    ),
  );
  const p = new Array<number>(K).fill(1 / K);
  for (let tour = 0; tour < 100; tour++) {
    const Qp = Q.map((ligne) => ligne.reduce((s, q, j) => s + q * p[j], 0));
    let pQp = p.reduce((s, v, t) => s + v * Qp[t], 0);
    if (Math.max(...Qp.map((v) => Math.abs(v - pQp))) < 0.005 / K) break;
    for (let t = 0; t < K; t++) {
      const diff = (pQp - Qp[t]) / Q[t][t];
      p[t] += diff;
      pQp = (pQp + diff * (diff * Q[t][t] + 2 * Qp[t])) / (1 + diff) ** 2;
      for (let j = 0; j < K; j++) {
        Qp[j] = (Qp[j] + diff * Q[t][j]) / (1 + diff);
        p[j] /= 1 + diff;
      }
    }
  }
  return p;
}

/** Probabilité de chaque catégorie, dans l'ordre de `modele.classes`. */
export function predireSvm(ageBrut: number, region: RegionCorps, symptomes: Symptomes): number[] {
  const age = modele.ages[Math.min(Math.max(Math.round(ageBrut), 0), modele.ages.length - 1)];
  const iRegion = modele.regions.indexOf(region);
  const bits = modele.symptomes.reduce((s, c, j) => s + (symptomes[c as keyof Symptomes] ? 1 << j : 0), 0);

  // sommes[c][k] : somme noyau x coefficient des vecteurs de support de la classe c.
  const sommes = modele.supports.map((supports) => {
    const total = new Array<number>(NB_COEFS).fill(0);
    for (const [ageSv, regionSv, bitsSv, ...coefs] of supports) {
      const autre = modele.ages[ageSv];
      let d2 = regionSv === iRegion ? 0 : 2;
      for (let i = 0; i < age.length; i++) d2 += (age[i] - autre[i]) ** 2;
      for (let x = bits ^ bitsSv; x; x &= x - 1) d2 += 1;
      const noyau = Math.exp(-modele.gamma * d2);
      for (let k = 0; k < NB_COEFS; k++) total[k] += noyau * coefs[k];
    }
    return total;
  });

  const r = Array.from({ length: K }, () => new Array<number>(K).fill(0));
  let paire = 0;
  for (let i = 0; i < K; i++) {
    for (let j = i + 1; j < K; j++, paire++) {
      const decision = sommes[i][j - 1] + sommes[j][i] + modele.constantes[paire];
      const p = 1 / (1 + Math.exp(modele.probA[paire] * decision + modele.probB[paire]));
      r[i][j] = Math.min(Math.max(p, 1e-7), 1 - 1e-7);
      r[j][i] = 1 - r[i][j];
    }
  }
  return coupler(r);
}

/** Nombre de lésions d'entraînement pour une région. */
export const effectif = (region: RegionCorps) => modele.effectifs[modele.regions.indexOf(region)] ?? 0;
export const DECALAGE_SVM = modele.decalage;
export const CLASSES_SVM = modele.classes;
