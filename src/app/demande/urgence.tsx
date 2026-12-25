import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { orientationUrgence } from '@/domain/orientation';
import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

/**
 * Consigne d'urgence : affichée aussitôt, sans attendre le réseau ni l'IA.
 * Le dossier est enregistré et transmis à l'équipe dès que possible.
 */
export default function Urgence() {
  const { etat, actions } = useEtat();
  const reponses = etat.brouillon.reponses;
  // Calculée une fois : créer le dossier vide le brouillon, donc les réponses.
  const [orientation] = useState(() => orientationUrgence(reponses));
  const idDossier = useRef<string | null>(null);

  useEffect(() => {
    if (!orientation || idDossier.current) return;
    idDossier.current = actions.creerDossier({
      statut: 'ORIENTE',
      reponses,
      orientations: [orientation],
    });
    // Enregistré une seule fois à l'affichage de la consigne.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <StatusBar style="light" />
      <Ecran
        fond={Palette.urgence}
        pied={
          <View style={{ gap: Espace.xs }}>
            <Bouton
              libelle="J’ai compris"
              variante="surFonce"
              onPress={() => {
                if (idDossier.current) {
                  router.replace({ pathname: '/dossier/[id]', params: { id: idDossier.current } });
                } else router.replace('/');
              }}
            />
          </View>
        }>
        <View style={styles.corps} accessibilityRole="alert">
          <View style={styles.icone}>
            <Onde />
            <Icone nom="urgence" taille={40} couleur={Palette.urgence} />
          </View>
          <Texte variante="affiche" couleur={Palette.blanc}>
            Allez aux urgences maintenant
          </Texte>
          <Texte variante="sousTitre" couleur={Palette.blanc}>
            Ou appelez les secours. N’attendez pas de rendez-vous.
          </Texte>
          {orientation ? (
            <View style={styles.raison}>
              <Texte variante="compactFort" couleur={Palette.blanc}>
                Pourquoi
              </Texte>
              <Texte variante="corps" couleur={Palette.blanc}>
                {orientation.raison}
              </Texte>
            </View>
          ) : null}
          <View style={styles.conseils}>
            <Conseil texte="Faites-vous accompagner si possible. Ne conduisez pas vous-même." />
            <Conseil texte="Montrez cet écran à l’accueil des urgences." />
            <Conseil texte="Votre demande est transmise à l’équipe médicale dès que le réseau le permet." />
          </View>
        </View>
      </Ecran>
    </>
  );
}

/** Trois ondes pour attirer l'œil sur la consigne, puis l'écran reste immobile. */
function Onde() {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(300, withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), 3)));
  }, [p]);
  const anime = useAnimatedStyle(() => ({
    opacity: p.get() === 0 ? 0 : 0.7 * (1 - p.get()),
    transform: [{ scale: 1 + 0.9 * p.get() }],
  }));
  return <Animated.View style={[styles.onde, anime]} />;
}

function Conseil({ texte }: { texte: string }) {
  return (
    <View style={styles.conseil}>
      <Icone nom="coche" taille={20} couleur={Palette.blanc} />
      <Texte variante="corps" couleur={Palette.blanc} style={{ flex: 1 }}>
        {texte}
      </Texte>
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.m, paddingTop: Espace.xxl },
  icone: {
    width: 72,
    height: 72,
    borderRadius: Rayon.plein,
    backgroundColor: Palette.blanc,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Espace.xs,
  },
  onde: { ...StyleSheet.absoluteFill, borderRadius: Rayon.plein, borderWidth: 3, borderColor: Palette.blanc },
  raison: {
    marginTop: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: 'rgba(0,0,0,0.18)',
    gap: Espace.xxs,
  },
  conseils: { gap: Espace.s, paddingTop: Espace.s },
  conseil: { flexDirection: 'row', gap: Espace.xs, alignItems: 'flex-start' },
});
