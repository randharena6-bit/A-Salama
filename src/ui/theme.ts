import '@/global.css';

import { Platform } from 'react-native';

/**
 * Jetons de design d'A-Salama.
 * Une seule couleur d'action (lagon). Les autres couleurs portent un sens :
 * chacune correspond à une destination d'orientation.
 */
export const Palette = {
  encre: '#16302B',
  encreDouce: '#4A5D57',
  encreFaible: '#6B7C76',
  papier: '#EEF2EE',
  surface: '#FFFFFF',
  surfaceCreuse: '#E3E9E4',
  ligne: '#CFD8D2',
  lagon: '#0B6E5F',
  lagonFonce: '#08584C',
  lagonClair: '#DCEEE9',
  /** Fond des écrans d'entrée et du panneau d'accueil. */
  nuit: '#0A3B33',
  nuitClaire: '#14544A',
  halo: '#8FD9C8',
  /** Peau au centre de l'objectif (voir lentille.tsx), nulle part ailleurs. */
  peau: '#8A5A3C',
  grain: '#3A2015',
  blanc: '#FFFFFF',

  urgence: '#B3261E',
  urgenceFond: '#FBE6E3',
  ambre: '#8F5300',
  ambreFond: '#FFEFD2',
  bleu: '#1F5FA8',
  bleuFond: '#E3EDF9',
  violet: '#5B4BA0',
  violetFond: '#ECE8F7',
  vert: '#2D6A3E',
  vertFond: '#E1F0E4',
} as const;

export const Espace = {
  xxs: 4,
  xs: 8,
  s: 12,
  m: 16,
  l: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Rayon = {
  petit: 8,
  moyen: 14,
  grand: 24,
  plein: 999,
} as const;

/** Ressorts partagés : un geste répond vite, un déplacement se pose sans rebond. */
export const Ressort = {
  geste: { damping: 18, stiffness: 380, mass: 0.6 },
  glisse: { damping: 24, stiffness: 240, mass: 0.8 },
} as const;

/** Hauteur réservée sous le contenu par la barre d'onglets flottante. */
export const HauteurOnglets = 96;

/** Taille minimale d'une cible tactile côté patient. */
export const CibleTactile = 56;

/** Largeur maximale du contenu des écrans patient (lecture confortable). */
export const LargeurLecture = 560;

const famille = (graisse: '400Regular' | '500Medium' | '600SemiBold' | '700Bold' | '800ExtraBold') =>
  Platform.select({
    web: 'AtkinsonHyperlegibleNext_' + graisse,
    default: 'AtkinsonHyperlegibleNext_' + graisse,
  })!;

export const Polices = {
  normal: famille('400Regular'),
  moyen: famille('500Medium'),
  demiGras: famille('600SemiBold'),
  gras: famille('700Bold'),
  extraGras: famille('800ExtraBold'),
} as const;

/** Échelle typographique (taille / interligne). */
export const Echelle = {
  affiche: { fontSize: 40, lineHeight: 44, fontFamily: Polices.extraGras, letterSpacing: -0.8 },
  titre: { fontSize: 28, lineHeight: 34, fontFamily: Polices.gras, letterSpacing: -0.4 },
  sousTitre: { fontSize: 21, lineHeight: 28, fontFamily: Polices.gras, letterSpacing: -0.2 },
  corpsFort: { fontSize: 17, lineHeight: 25, fontFamily: Polices.demiGras },
  corps: { fontSize: 17, lineHeight: 25, fontFamily: Polices.normal },
  compact: { fontSize: 15, lineHeight: 21, fontFamily: Polices.normal },
  compactFort: { fontSize: 15, lineHeight: 21, fontFamily: Polices.demiGras },
  petit: { fontSize: 13, lineHeight: 18, fontFamily: Polices.moyen },
} as const;

export type VarianteTexte = keyof typeof Echelle;
