import {
  AtkinsonHyperlegibleNext_400Regular,
  AtkinsonHyperlegibleNext_500Medium,
  AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold,
  AtkinsonHyperlegibleNext_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible-next';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { FournisseurEtat, useEtat } from '@/domain/store';
import { Palette } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

export default function Racine() {
  const [chargees, erreur] = useFonts({
    AtkinsonHyperlegibleNext_400Regular,
    AtkinsonHyperlegibleNext_500Medium,
    AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold,
    AtkinsonHyperlegibleNext_800ExtraBold,
  });

  useEffect(() => {
    if (chargees || erreur) SplashScreen.hideAsync();
  }, [chargees, erreur]);

  if (!chargees && !erreur) return null;

  return (
    <FournisseurEtat>
      <StatusBar style="dark" />
      <Navigation />
    </FournisseurEtat>
  );
}

/** Le patient connecté voit ses écrans, sinon la bienvenue. Le changement de garde fait la navigation. */
function Navigation() {
  const { etat } = useEtat();
  const connecte = !!etat.patient;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Palette.papier } }}>
      <Stack.Protected guard={!connecte}>
        <Stack.Screen name="bienvenue" options={{ animation: 'fade' }} />
        <Stack.Screen name="connexion" />
        <Stack.Screen name="inscription" />
      </Stack.Protected>
      <Stack.Protected guard={connecte}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="demande/alerte" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="demande/zone" />
        <Stack.Screen name="demande/description" />
        <Stack.Screen name="demande/photo" />
        <Stack.Screen name="demande/envoi" />
        <Stack.Screen name="demande/urgence" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="dossier/[id]" />
        <Stack.Screen name="conversation/[id]" />
      </Stack.Protected>
      <Stack.Screen name="soignant/connexion" />
      <Stack.Screen name="soignant/index" options={{ animation: 'fade' }} />
      <Stack.Screen name="soignant/profil" options={{ animation: 'fade' }} />
      <Stack.Screen name="soignant/admin" options={{ animation: 'fade' }} />
      <Stack.Screen name="soignant/dossier/[id]" />
    </Stack>
  );
}
