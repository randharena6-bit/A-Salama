import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Appui } from './appui';
import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { Espace, Palette, Ressort } from './theme';

export type Onglet = { cle: string; libelle: string; icone: NomIcone; compte?: number; onPress: () => void };
const LARGEUR_REPERE = 28;

/**
 * Barre de navigation flottante, commune au patient et au soignant.
 * `centre` : action principale, posée au milieu comme un déclencheur d'appareil photo.
 */
export function BarreFlottante({
  onglets,
  actif,
  centre,
}: {
  onglets: Onglet[];
  actif: string;
  centre?: { libelle: string; icone: NomIcone; onPress: () => void };
}) {
  const insets = useSafeAreaInsets();
  const [largeur, setLargeur] = useState(0);
  const moitie = Math.ceil(onglets.length / 2);
  const cases = onglets.length + (centre ? 1 : 0);
  const index = onglets.findIndex((o) => o.cle === actif);
  const cible = (largeur / cases) * (index + (centre && index >= moitie ? 1 : 0) + 0.5) - LARGEUR_REPERE / 2;
  const x = useSharedValue(0);

  useEffect(() => {
    if (!largeur) return;
    // À la première mesure, le repère se place sans glisser depuis le bord.
    x.set((avant) => (avant === 0 ? cible : withSpring(cible, Ressort.glisse)));
  }, [cible, largeur, x]);
  const repere = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const boutons = onglets.map((o) => {
    const choisi = o.cle === actif;
    return (
      <Pressable
        key={o.cle}
        accessibilityRole="tab"
        accessibilityLabel={o.compte ? `${o.libelle}, ${o.compte} à traiter` : o.libelle}
        accessibilityState={{ selected: choisi }}
        onPress={o.onPress}
        style={styles.onglet}>
        <View>
          <Icone nom={o.icone} taille={24} couleur={choisi ? Palette.lagon : Palette.encreFaible} />
          {o.compte ? (
            <View style={styles.pastille}>
              <Texte variante="petit" couleur={Palette.blanc} style={styles.pastilleTexte} maxFontSizeMultiplier={1}>
                {o.compte}
              </Texte>
            </View>
          ) : null}
        </View>
        <Texte
          variante="petit"
          couleur={choisi ? Palette.lagon : Palette.encreDouce}
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}>
          {o.libelle}
        </Texte>
      </Pressable>
    );
  });

  return (
    <View style={[styles.zone, { paddingBottom: Math.max(insets.bottom, Espace.s) }]} pointerEvents="box-none">
      <View style={styles.barre} accessibilityRole="tablist" onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        {largeur ? <Animated.View style={[styles.repere, repere]} /> : null}
        {boutons.slice(0, moitie)}
        {centre ? (
          <View style={styles.onglet}>
            <Appui
              accessibilityRole="button"
              accessibilityLabel={centre.libelle}
              echelle={0.88}
              onPress={centre.onPress}
              style={styles.declencheur}>
              <View style={styles.declencheurCoeur}>
                <Icone nom={centre.icone} taille={26} couleur={Palette.blanc} />
              </View>
            </Appui>
          </View>
        ) : null}
        {boutons.slice(moitie)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  zone: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Espace.m, alignItems: 'center' },
  barre: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 480,
    height: 68,
    borderRadius: 34,
    backgroundColor: Palette.surface,
    boxShadow: '0 8px 24px rgba(10, 59, 51, 0.16)',
  },
  onglet: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  repere: { position: 'absolute', top: 0, left: 0, width: LARGEUR_REPERE, height: 4, borderRadius: 2, backgroundColor: Palette.lagon },
  pastille: {
    position: 'absolute',
    top: -6,
    left: 15,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Palette.lagon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pastilleTexte: { fontSize: 11, lineHeight: 14 },
  declencheur: {
    width: 72,
    height: 72,
    marginTop: -28,
    borderRadius: 36,
    padding: 5,
    backgroundColor: Palette.surface,
    borderWidth: 3,
    borderColor: Palette.lagon,
  },
  declencheurCoeur: { flex: 1, borderRadius: 30, backgroundColor: Palette.lagon, alignItems: 'center', justifyContent: 'center' },
});
