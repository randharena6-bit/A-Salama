import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icone } from './icone';
import { Texte } from './texte';
import { Espace, LargeurLecture, Palette, Rayon } from './theme';

type Props = {
  children: ReactNode;
  /** Zone fixée en bas de l'écran (action principale, à portée du pouce). */
  pied?: ReactNode;
  /** Barre supérieure : bouton retour, titre court et progression. */
  barre?: ReactNode;
  fond?: string;
  largeur?: number;
  defilement?: boolean;
};

export function Ecran({
  children,
  pied,
  barre,
  fond = Palette.papier,
  largeur = LargeurLecture,
  defilement = true,
}: Props) {
  const corps = <View style={[styles.colonne, { maxWidth: largeur }]}>{children}</View>;
  return (
    <SafeAreaView style={[styles.racine, { backgroundColor: fond }]} edges={['top', 'bottom']}>
      {barre}
      {defilement ? (
        <ScrollView
          contentContainerStyle={styles.defilement}
          keyboardShouldPersistTaps="handled">
          {corps}
        </ScrollView>
      ) : (
        <View style={[styles.defilement, { flex: 1 }]}>{corps}</View>
      )}
      {pied ? (
        <View style={[styles.pied, { backgroundColor: fond }]}>
          <View style={[styles.colonne, { maxWidth: largeur }]}>{pied}</View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

type BarreProps = {
  titre?: string;
  /** Étape courante et total, pour la barre de progression. */
  etape?: { courante: number; total: number };
  retour?: boolean | (() => void);
  surFonce?: boolean;
  droite?: ReactNode;
};

export function BarreHaut({ titre, etape, retour = true, surFonce, droite }: BarreProps) {
  const couleur = surFonce ? Palette.blanc : Palette.encre;
  const surRetour = () => {
    if (typeof retour === 'function') retour();
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <View style={styles.barre}>
      <View style={styles.barreLigne}>
        {retour ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Revenir à l'écran précédent"
            onPress={surRetour}
            hitSlop={8}
            style={({ pressed }) => [styles.boutonRetour, pressed && { opacity: 0.6 }]}>
            <Icone nom="retour" couleur={couleur} />
          </Pressable>
        ) : (
          <View style={styles.boutonRetour} />
        )}
        <Texte variante="compactFort" couleur={couleur} style={styles.barreTitre} numberOfLines={1}>
          {titre ?? ''}
        </Texte>
        <View style={styles.barreDroite}>{droite}</View>
      </View>
      {etape ? (
        <View
          style={styles.progression}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Étape ${etape.courante} sur ${etape.total}`}
          accessibilityValue={{ min: 0, max: etape.total, now: etape.courante }}>
          {Array.from({ length: etape.total }, (_, i) => (
            <View
              key={i}
              style={[
                styles.segment,
                {
                  backgroundColor:
                    i < etape.courante
                      ? surFonce
                        ? Palette.blanc
                        : Palette.lagon
                      : surFonce
                        ? 'rgba(255,255,255,0.3)'
                        : Palette.ligne,
                },
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1 },
  defilement: {
    flexGrow: 1,
    paddingHorizontal: Espace.l,
    paddingTop: Espace.s,
    paddingBottom: Espace.xl,
    alignItems: 'center',
  },
  colonne: { width: '100%' },
  pied: {
    paddingHorizontal: Espace.l,
    paddingTop: Espace.s,
    paddingBottom: Espace.m,
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.ligne,
  },
  barre: {
    paddingHorizontal: Espace.s,
    paddingTop: Espace.xs,
    paddingBottom: Espace.xs,
    gap: Espace.xs,
  },
  barreLigne: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  boutonRetour: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Rayon.plein,
  },
  barreTitre: { flex: 1, textAlign: 'center' },
  barreDroite: { minWidth: 48, alignItems: 'flex-end' },
  progression: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: Espace.s,
  },
  segment: { flex: 1, height: 4, borderRadius: 2 },
});
