import { Palette } from '@/ui/theme';
import type { NomIcone } from '@/ui/icone';

import type {
  Anciennete,
  Compte,
  DelaiConseille,
  Destination,
  RegionCorps,
  Role,
  StatutDossier,
  Symptomes,
  TypeLesion,
  ZoneCorps,
} from './types';

/** Nombre d'étapes du parcours de demande (barre de progression). */
export const ETAPES_DEMANDE = 5;

/** Présentation de chaque destination : la couleur porte le sens, partout dans l'application. */
export const DESTINATIONS: Record<
  Destination,
  { titre: string; court: string; couleur: string; fond: string; icone: NomIcone; consigne: string }
> = {
  URGENCES: {
    titre: 'Allez aux urgences',
    court: 'Urgences',
    couleur: Palette.urgence,
    fond: Palette.urgenceFond,
    icone: 'urgence',
    consigne: 'Rendez-vous aux urgences les plus proches maintenant, ou appelez les secours.',
  },
  DERMATOLOGUE: {
    titre: 'Consultez un dermatologue',
    court: 'Dermatologue',
    couleur: Palette.ambre,
    fond: Palette.ambreFond,
    icone: 'medecin',
    consigne: 'Prenez rendez-vous avec un dermatologue dans le délai indiqué.',
  },
  TELEEXPERTISE: {
    titre: 'Un dermatologue va examiner votre photo',
    court: 'Téléexpertise',
    couleur: Palette.ambre,
    fond: Palette.ambreFond,
    icone: 'medecin',
    consigne: 'Votre dossier est envoyé à un dermatologue à distance. Vous recevrez sa réponse ici.',
  },
  GENERALISTE: {
    titre: 'Consultez un médecin généraliste',
    court: 'Généraliste',
    couleur: Palette.bleu,
    fond: Palette.bleuFond,
    icone: 'medecin',
    consigne: 'Prenez rendez-vous avec un médecin généraliste dans le délai indiqué.',
  },
  RELECTURE_SOIGNANT: {
    titre: 'Un soignant va regarder votre dossier',
    court: 'Relecture',
    couleur: Palette.violet,
    fond: Palette.violetFond,
    icone: 'oeil',
    consigne: 'Un soignant décidera de votre orientation. Vous recevrez sa réponse ici.',
  },
};

export const DELAIS: Record<DelaiConseille, string> = {
  IMMEDIAT: 'Maintenant',
  RAPIDE: 'Dans les prochains jours',
  RENDEZ_VOUS_PROGRAMME: 'Rendez-vous dans les semaines à venir',
  QUELQUES_JOURS: 'Dans les 3 à 5 jours',
  A_FIXER_PAR_EQUIPE: 'Réponse sous 24 heures',
};

export const STATUTS: Record<StatutDossier, { libelle: string; couleur: string }> = {
  EN_ATTENTE_ENVOI: { libelle: 'En attente d’envoi', couleur: Palette.encreDouce },
  EN_ANALYSE: { libelle: 'En cours d’analyse', couleur: Palette.encreDouce },
  EN_RELECTURE: { libelle: 'Relecture par un soignant', couleur: Palette.violet },
  ORIENTE: { libelle: 'En attente du médecin', couleur: Palette.encreDouce },
  CONFIRME: { libelle: 'Confirmé par un médecin', couleur: Palette.vert },
  CORRIGE: { libelle: 'Corrigé par un médecin', couleur: Palette.ambre },
  CLOS: { libelle: 'Terminé', couleur: Palette.encreFaible },
};

export const ZONES: Record<ZoneCorps, { libelle: string; detail: string }> = {
  TETE_COU: { libelle: 'Tête, visage ou cou', detail: 'Sauf les yeux et l’intérieur de la bouche' },
  BRAS_MAINS: { libelle: 'Bras ou mains', detail: 'Épaules, bras, poignets, mains' },
  TRONC: { libelle: 'Poitrine, ventre ou dos', detail: 'Sauf les parties intimes' },
  JAMBES_PIEDS: { libelle: 'Jambes ou pieds', detail: 'Cuisses, genoux, chevilles, pieds' },
};

/** Endroits précis de chaque zone, connus du modèle. */
export const REGIONS: Record<ZoneCorps, Partial<Record<RegionCorps, string>>> = {
  TETE_COU: {
    FACE: 'Visage',
    NOSE: 'Nez',
    EAR: 'Oreille',
    LIP: 'Lèvre',
    SCALP: 'Cuir chevelu',
    NECK: 'Cou',
  },
  BRAS_MAINS: { ARM: 'Bras', FOREARM: 'Avant-bras', HAND: 'Main' },
  TRONC: { CHEST: 'Poitrine', ABDOMEN: 'Ventre', BACK: 'Dos' },
  JAMBES_PIEDS: { THIGH: 'Cuisse', FOOT: 'Pied' },
};

export const ROLES: Record<Role, string> = {
  MEDECIN: 'Médecin',
  SOIGNANT: 'Soignant',
  ADMINISTRATEUR: 'Administrateur',
};

/** Fonction affichée d'un soignant : sa spécialité, sinon son rôle. */
export const fonction = (c: Pick<Compte, 'role' | 'specialite'>) =>
  c.specialite === 'DERMATOLOGUE' ? 'Dermatologue' : c.specialite === 'GENERALISTE' ? 'Généraliste' : ROLES[c.role];

export const TYPES_LESION: Record<TypeLesion, { libelle: string; detail: string }> = {
  GRAIN_DE_BEAUTE: { libelle: 'Un grain de beauté ou une tache', detail: 'Plat ou en relief, brun, noir ou coloré' },
  ERUPTION: { libelle: 'Des boutons, plaques ou rougeurs', detail: 'Sur une zone ou à plusieurs endroits' },
  BOUTON_PLAIE: { libelle: 'Un bouton, un abcès ou une plaie', detail: 'À un seul endroit' },
  AUTRE: { libelle: 'Autre chose', detail: 'Démangeaisons, peau sèche, changement de couleur…' },
};

export const ANCIENNETES: Record<Anciennete, string> = {
  MOINS_SEMAINE: 'Moins d’une semaine',
  UNE_A_QUATRE_SEMAINES: 'Entre une et quatre semaines',
  PLUS_MOIS: 'Plus d’un mois',
};

export const SYMPTOMES: Record<keyof Symptomes, string> = {
  grandit: 'Elle a grandi',
  aChange: 'Elle a changé de couleur ou de forme',
  saigne: 'Elle saigne ou a saigné',
  demange: 'Elle démange',
  douloureux: 'Elle fait mal',
  enRelief: 'Elle est en relief, on la sent sous le doigt',
};

export function formaterDate(iso: string, avecHeure = false) {
  const d = new Date(iso);
  const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  if (!avecHeure) return jour;
  const heure = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${jour} à ${heure}`;
}

export function depuis(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.round(heures / 24);
  return `il y a ${jours} j`;
}
