import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEtat } from '@/domain/store';

import { Appui } from './appui';
import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { Espace, Palette, Ressort } from './theme';

const ONGLETS: Record<string, { libelle: string; icone: NomIcone }> = {
  index: { libelle: 'Accueil', icone: 'accueil' },
  demandes: { libelle: 'Demandes', icone: 'liste' },
  messages: { libelle: 'Messages', icone: 'message' },
  profil: { libelle: 'Profil', icone: 'personne' },
};
const LARGEUR_REPERE = 28;

/** Barre flottante du patient. Le déclencheur central, comme sur un appareil photo, lance une demande. */
export function BarreOnglets({ state, navigation }: BottomTabBarProps) {
  const { actions } = useEtat();
  const insets = useSafeAreaInsets();
  const [largeur, setLargeur] = useState(0);
  // Cinq cases égales : deux onglets, le déclencheur, deux onglets.
  const caseDe = (i: number) => (i < 2 ? i : i + 1);
  const cible = (largeur / 5) * (caseDe(state.index) + 0.5) - LARGEUR_REPERE / 2;
  const x = useSharedValue(0);

  useEffect(() => {
    // À la première mesure, le repère se place sans glisser depuis le bord.
    x.set((avant) => (avant === 0 ? cible : withSpring(cible, Ressort.glisse)));
  }, [cible, x]);
  const repere = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const boutons = state.routes.map((route, i) => {
    const o = ONGLETS[route.name];
    const actif = state.index === i;
    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityLabel={o.libelle}
        accessibilityState={{ selected: actif }}
        onPress={() => {
          const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!actif && !e.defaultPrevented) navigation.navigate(route.name, route.params);
        }}
        style={styles.onglet}>
        <Icone nom={o.icone} taille={24} couleur={actif ? Palette.lagon : Palette.encreFaible} />
        <Texte variante="petit" couleur={actif ? Palette.lagon : Palette.encreDouce} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {o.libelle}
        </Texte>
      </Pressable>
    );
  });

  return (
    <View style={[styles.zone, { paddingBottom: Math.max(insets.bottom, Espace.s) }]} pointerEvents="box-none">
      <View style={styles.barre} accessibilityRole="tablist" onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
        {largeur ? <Animated.View style={[styles.repere, repere]} /> : null}
        {boutons.slice(0, 2)}
        <View style={styles.onglet}>
          <Appui
            accessibilityRole="button"
            accessibilityLabel="Faire une demande"
            echelle={0.88}
            onPress={() => {
              actions.nouveauBrouillon();
              router.push('/demande/alerte');
            }}
            style={styles.declencheur}>
            <View style={styles.declencheurCoeur}>
              <Icone nom="photo" taille={26} couleur={Palette.blanc} />
            </View>
          </Appui>
        </View>
        {boutons.slice(2)}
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
