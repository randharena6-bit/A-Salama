import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { CibleTactile, Palette, Rayon, Espace } from './theme';

type Variante = 'principal' | 'secondaire' | 'discret' | 'danger' | 'surFonce';

const COULEURS: Record<Variante, { fond: string; texte: string; bord: string }> = {
  principal: { fond: Palette.lagon, texte: Palette.blanc, bord: Palette.lagon },
  secondaire: { fond: Palette.surface, texte: Palette.encre, bord: Palette.ligne },
  discret: { fond: 'transparent', texte: Palette.lagon, bord: 'transparent' },
  danger: { fond: Palette.urgence, texte: Palette.blanc, bord: Palette.urgence },
  surFonce: { fond: Palette.blanc, texte: Palette.urgence, bord: Palette.blanc },
};

type Props = {
  libelle: string;
  onPress: () => void;
  variante?: Variante;
  icone?: NomIcone;
  desactive?: boolean;
  chargement?: boolean;
  compact?: boolean;
  style?: ViewStyle;
  indice?: string;
};

export function Bouton({
  libelle,
  onPress,
  variante = 'principal',
  icone,
  desactive,
  chargement,
  compact,
  style,
  indice,
}: Props) {
  const c = COULEURS[variante];
  const inactif = desactive || chargement;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityHint={indice}
      accessibilityState={{ disabled: !!inactif, busy: !!chargement }}
      disabled={inactif}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.normal,
        { backgroundColor: c.fond, borderColor: c.bord },
        variante === 'discret' && styles.discret,
        pressed && styles.presse,
        inactif && styles.inactif,
        style,
      ]}>
      {chargement ? (
        <ActivityIndicator color={c.texte} />
      ) : (
        <View style={styles.contenu}>
          {icone ? <Icone nom={icone} couleur={c.texte} taille={compact ? 18 : 22} /> : null}
          <Texte variante={compact ? 'compactFort' : 'corpsFort'} couleur={c.texte}>
            {libelle}
          </Texte>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1.5,
    borderRadius: Rayon.moyen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  normal: {
    minHeight: CibleTactile,
    paddingHorizontal: Espace.l,
  },
  compact: {
    minHeight: 40,
    paddingHorizontal: Espace.m,
    borderRadius: Rayon.petit,
  },
  discret: {
    paddingHorizontal: Espace.s,
  },
  contenu: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.xs,
  },
  presse: {
    opacity: 0.82,
    transform: [{ scale: 0.99 }],
  },
  inactif: {
    opacity: 0.45,
  },
});
