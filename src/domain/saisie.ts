/** Contrôles de saisie communs aux formulaires de compte. Renvoient le message d'erreur, ou undefined. */
export const LONGUEUR_MOT_DE_PASSE = 10; // comme backend/app/schemas/comptes.py

export function erreurEmail(v: string) {
  if (!v.trim()) return 'Indiquez votre adresse e-mail.';
  return /^\S+@\S+\.\S+$/.test(v.trim()) ? undefined : 'Cette adresse e-mail n’est pas valide. Exemple : nom@exemple.mg';
}

export function erreurMotDePasse(v: string) {
  return v.length >= LONGUEUR_MOT_DE_PASSE ? undefined : `Choisissez au moins ${LONGUEUR_MOT_DE_PASSE} caractères.`;
}

export function erreurAnnee(v: string) {
  const courante = new Date().getFullYear();
  const n = Number(v);
  return /^\d{4}$/.test(v) && n >= 1900 && n <= courante
    ? undefined
    : `Indiquez une année à 4 chiffres, entre 1900 et ${courante}.`;
}

export const memeEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
