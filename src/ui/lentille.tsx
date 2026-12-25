import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Palette } from './theme';

/** Écart de chaque cercle quand l'image est floue, en fraction du diamètre. */
const CERCLES = [
  { diametre: 1, dx: 0.1, dy: -0.07, trait: 1.5, opacite: 0.35 },
  { diametre: 0.78, dx: -0.13, dy: 0.05, trait: 1.5, opacite: 0.6 },
  { diametre: 0.56, dx: 0.09, dy: 0.12, trait: 2.5, opacite: 1 },
];

type Props = {
  taille: number;
  /** 0 : cercles dispersés (flou). 1 : cercles alignés (net). */
  nettete?: number;
  /** Cherche la mise au point en continu, pendant une attente. */
  recherche?: boolean;
  couleur?: string;
};

/**
 * L'objectif d'A-Salama : des cercles qui s'alignent sur un grain de beauté.
 * C'est le geste du service, faire la mise au point. Il montre l'avancement, il ne décore pas.
 */
export function Lentille({ taille, nettete = 1, recherche, couleur = Palette.halo }: Props) {
  const reduit = useReducedMotion();
  const point = useSharedValue(reduit ? nettete : 0);

  useEffect(() => {
    if (recherche && !reduit) {
      const pas = { duration: 900, easing: Easing.inOut(Easing.cubic) };
      point.set(withRepeat(withSequence(withTiming(0.95, pas), withTiming(0.35, pas)), -1));
    } else {
      point.set(withTiming(nettete, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    }
  }, [nettete, recherche, reduit, point]);

  return (
    <View
      style={{ width: taille, height: taille }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none">
      {CERCLES.map((c) => (
        <Cercle key={c.diametre} {...c} taille={taille} point={point} couleur={couleur} />
      ))}
      <View style={styles.centre}>
        <View style={[styles.peau, { width: taille * 0.34, height: taille * 0.34 }]}>
          <View style={[styles.grain, { width: taille * 0.11, height: taille * 0.09 }]} />
        </View>
      </View>
    </View>
  );
}

function Cercle({
  taille,
  diametre,
  dx,
  dy,
  trait,
  opacite,
  point,
  couleur,
}: (typeof CERCLES)[number] & { taille: number; point: SharedValue<number>; couleur: string }) {
  const d = taille * diametre;
  const anime = useAnimatedStyle(() => {
    const flou = 1 - point.get();
    return { transform: [{ translateX: dx * taille * flou }, { translateY: dy * taille * flou }, { scale: 1 + 0.08 * flou }] };
  });
  return (
    <View style={styles.centre}>
      <Animated.View
        style={[
          { width: d, height: d, borderRadius: d / 2, borderWidth: trait, borderColor: couleur, opacity: opacite },
          anime,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  peau: { borderRadius: 999, backgroundColor: Palette.peau, alignItems: 'center', justifyContent: 'center' },
  grain: { borderRadius: 999, backgroundColor: Palette.grain, transform: [{ rotate: '-18deg' }] },
});
