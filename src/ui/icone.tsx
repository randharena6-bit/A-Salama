import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'sf-symbols-typescript';
import type { AndroidSymbol } from 'expo-symbols';

import { Palette } from './theme';

/** Icônes de l'application : nom iOS (SF Symbols) et nom Android/web (Material Symbols). */
const ICONES = {
  retour: ['chevron.left', 'arrow_back'],
  accueil: ['house', 'home'],
  suivant: ['chevron.right', 'chevron_right'],
  fermer: ['xmark', 'close'],
  photo: ['camera', 'photo_camera'],
  urgence: ['cross.case', 'emergency'],
  alerte: ['exclamationmark.triangle', 'warning'],
  info: ['info.circle', 'info'],
  coche: ['checkmark', 'check'],
  cocheRonde: ['checkmark.circle', 'check_circle'],
  horloge: ['clock', 'schedule'],
  medecin: ['stethoscope', 'stethoscope'],
  message: ['bubble.left', 'chat_bubble'],
  calendrier: ['calendar', 'calendar_month'],
  personne: ['person', 'person'],
  cadenas: ['lock', 'lock'],
  reseauCoupe: ['wifi.slash', 'wifi_off'],
  envoi: ['arrow.up.circle', 'upload'],
  soleil: ['sun.max', 'light_mode'],
  regle: ['ruler', 'straighten'],
  mise: ['scope', 'center_focus_strong'],
  bouclier: ['shield', 'shield'],
  liste: ['list.bullet', 'list'],
  equipe: ['person.2', 'group'],
  graphique: ['chart.bar', 'bar_chart'],
  deconnexion: ['rectangle.portrait.and.arrow.right', 'logout'],
  plus: ['plus', 'add'],
  corbeille: ['trash', 'delete'],
  telechargement: ['arrow.down.doc', 'download'],
  correction: ['pencil', 'edit'],
  oeil: ['eye', 'visibility'],
  oeilBarre: ['eye.slash', 'visibility_off'],
  annuaire: ['book.closed', 'menu_book'],
  journal: ['clock.arrow.circlepath', 'history'],
  telephone: ['phone', 'call'],
  video: ['video', 'videocam'],
} as const satisfies Record<string, readonly [SFSymbol, AndroidSymbol]>;

export type NomIcone = keyof typeof ICONES;

export function Icone({
  nom,
  taille = 22,
  couleur = Palette.encre,
}: {
  nom: NomIcone;
  taille?: number;
  couleur?: string;
}) {
  const [ios, android] = ICONES[nom];
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={taille}
      tintColor={couleur}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
