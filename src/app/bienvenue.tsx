import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bouton } from '@/ui/bouton';
import { Lentille } from '@/ui/lentille';
import { Texte } from '@/ui/texte';
import { Espace, Palette } from '@/ui/theme';

export default function Bienvenue() {
  const { width, height } = useWindowDimensions();
  const taille = Math.min(width * 0.78, height * 0.3, 340);

  return (
    <SafeAreaView style={styles.racine}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.defilement}>
        <View style={styles.colonne}>
          <View style={styles.lentille}>
            <Lentille taille={taille} />
          </View>
          {/* Le texte arrive quand la mise au point se termine. */}
          <Animated.View entering={FadeIn.delay(550).duration(450)} style={{ gap: Espace.s }}>
            <Texte variante="affiche" couleur={Palette.blanc} accessibilityRole="header">
              Une photo de votre peau, et vous savez qui consulter.
            </Texte>
            <Texte variante="corps" couleur={Palette.halo}>
              A-Salama vous oriente vers le bon soignant, dans le bon délai. Un médecin vérifie chaque réponse. Ce n’est
              pas un diagnostic.
            </Texte>
          </Animated.View>
          <View style={{ gap: Espace.xs }}>
            <Bouton libelle="Créer un compte" variante="surNuit" onPress={() => router.push('/inscription')} />
            <Bouton
              libelle="Se connecter"
              variante="contourNuit"
              onPress={() => router.push('/connexion')}
            />
            <Texte variante="compact" couleur={Palette.blanc} centre style={{ paddingTop: Espace.s }}>
              Difficulté à respirer, visage gonflé ou forte fièvre : allez aux urgences sans attendre.
            </Texte>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: Palette.nuit },
  defilement: { flexGrow: 1, alignItems: 'center', paddingHorizontal: Espace.l, paddingVertical: Espace.l },
  colonne: { flex: 1, width: '100%', maxWidth: 480, justifyContent: 'space-between', gap: Espace.l },
  lentille: { alignItems: 'center', paddingVertical: Espace.s },
});
