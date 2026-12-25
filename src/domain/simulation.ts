import type { ControleQualite } from './types';

/**
 * SIMULATION DU PROTOTYPE.
 * Remplace, en attendant le vrai modèle, le contrôle de la photo sur le téléphone.
 * Elle ne regarde pas réellement l'image. Ne pas l'utiliser avec des patients.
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
