import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icone } from './icone';
import { Lentille } from './lentille';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

/** Cadre commun à la connexion et à l'inscription : l'objectif en haut, la feuille du formulaire en bas. */
export function CadreAuth({
  titre,
  sousTitre,
  nettete,
  retour,
  children,
}: {
  titre: string;
  sousTitre?: string;
  /** Avancement du formulaire, de 0 à 1 : les cercles s'alignent au fur et à mesure. */
  nettete: number;
  retour?: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.racine}>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.haut}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Revenir à l’écran précédent"
                onPress={retour ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
                style={styles.retour}>
                <Icone nom="retour" couleur={Palette.blanc} />
              </Pressable>
              <View style={styles.titreLigne}>
                {/* La clé relance le fondu quand le titre change d'une étape à l'autre. */}
                <Animated.View key={titre} entering={FadeIn.duration(250)} style={{ flex: 1, gap: Espace.xxs }}>
                  <Texte variante="titre" couleur={Palette.blanc} accessibilityRole="header">
                    {titre}
                  </Texte>
                  {sousTitre ? (
                    <Texte variante="compact" couleur={Palette.halo}>
                      {sousTitre}
                    </Texte>
                  ) : null}
                </Animated.View>
                <Lentille taille={104} nettete={nettete} />
              </View>
            </View>
            <Animated.View entering={SlideInDown.duration(420)} style={styles.feuille}>
              <SafeAreaView edges={['bottom']} style={styles.colonne}>
                {children}
              </SafeAreaView>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

/** Erreur du formulaire entier (identifiants refusés, code faux). */
export function MessageErreur({ texte }: { texte: string }) {
  return (
    <Animated.View entering={FadeIn.duration(180)} style={styles.erreur} accessibilityRole="alert">
      <Icone nom="alerte" taille={20} couleur={Palette.urgence} />
      <Texte variante="compact" style={{ flex: 1 }}>
        {texte}
      </Texte>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: Palette.nuit },
  haut: { paddingHorizontal: Espace.l, paddingBottom: Espace.l, width: '100%', maxWidth: 528, alignSelf: 'center' },
  retour: { width: 48, height: 48, marginLeft: -Espace.s, alignItems: 'center', justifyContent: 'center' },
  titreLigne: { flexDirection: 'row', alignItems: 'center', gap: Espace.m },
  feuille: {
    flexGrow: 1,
    backgroundColor: Palette.papier,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: Espace.l,
    paddingTop: Espace.xl,
    paddingBottom: Espace.l,
    alignItems: 'center',
  },
  colonne: { width: '100%', maxWidth: 480, gap: Espace.m },
  erreur: {
    flexDirection: 'row',
    gap: Espace.xs,
    padding: Espace.s,
    borderRadius: Rayon.petit,
    backgroundColor: Palette.urgenceFond,
    alignItems: 'flex-start',
  },
});
