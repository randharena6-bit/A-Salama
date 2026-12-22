import type { AnalyseIA, ControleQualite, Description, NiveauUrgence } from './types';

/**
 * SIMULATIONS DU PROTOTYPE.
 * Ces deux fonctions remplacent, en attendant les vrais modèles :
 * - le modèle léger de contrôle de la photo, sur le téléphone ;
 * - le modèle d'analyse de l'image, sur le serveur.
 * Elles ne regardent pas réellement l'image. Ne pas les utiliser avec des patients.
 */

function hachage(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i += 97) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function controlerPhotoSimule(uri: string, tentative: number): ControleQualite {
  const x = hachage(uri + tentative);
  // La première prise est parfois refusée, pour montrer le guidage.
  const exploitable = tentative > 1 || x > 0.3;
  const nettete = exploitable ? 0.75 + x * 0.2 : 0.4;
  const luminosite = exploitable ? 0.7 + x * 0.25 : x > 0.15 ? 0.35 : 0.8;
  const cadrage = 0.8;
  let conseil: string | undefined;
  if (!exploitable) {
    conseil =
      luminosite < 0.5
        ? 'La photo est trop sombre. Placez-vous près d’une fenêtre, à la lumière du jour, sans flash.'
        : 'La photo est floue. Tenez le téléphone à une main de distance et restez immobile.';
  }
  return { nettete, luminosite, cadrage, exploitable, conseil };
}

export function analyserSimule(uri: string, d: Description): AnalyseIA {
  const x = hachage(uri + d.type);
  const niveauEstime: NiveauUrgence =
    d.type === 'GRAIN_DE_BEAUTE' ? 'RAPIDE' : d.anciennete === 'PLUS_MOIS' ? 'PROGRAMME' : 'FAIBLE';
  const categories: Record<Description['type'], string[]> = {
    GRAIN_DE_BEAUTE: ['Lésion pigmentée', 'Kératose', 'Autre'],
    ERUPTION: ['Eczéma', 'Infection fongique', 'Autre éruption'],
    BOUTON_PLAIE: ['Infection bactérienne', 'Piqûre', 'Autre'],
    AUTRE: ['Autre', 'Non classé', 'Lésion inflammatoire'],
  };
  const p1 = 0.45 + x * 0.35;
  const p2 = (1 - p1) * 0.6;
  return {
    versionModele: 'simulation-0.1',
    incertitude: 0.15 + (1 - x) * 0.3,
    urgenceSuspectee: false,
    niveauEstime,
    scores: categories[d.type].map((categorie, i) => ({
      categorie,
      probabilite: [p1, p2, 1 - p1 - p2][i],
    })),
  };
}
