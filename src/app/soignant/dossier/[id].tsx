import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { useEtat } from '@/domain/store';
import { estVisible } from '@/domain/tri';
import { CadreSoignant, useMargeBas } from '@/ui/cadre-soignant';
import { Icone } from '@/ui/icone';
import { RevueDossier } from '@/ui/revue-dossier';
import { Texte } from '@/ui/texte';
import { Espace, Palette } from '@/ui/theme';

/** Fiche d'un dossier sur petit écran (sur grand écran, elle s'affiche à côté de la liste). */
export default function DossierSoignant() {
  return (
    <CadreSoignant roles={['MEDECIN', 'SOIGNANT']}>
      <Contenu />
    </CadreSoignant>
  );
}

function Contenu() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const margeBas = useMargeBas();
  const { etat } = useEtat();
  const dossier = etat.dossiers.find((d) => d.id === id);
  const autorise = dossier && etat.session && estVisible(dossier, etat.session);

  return (
    <ScrollView contentContainerStyle={[styles.corps, { paddingBottom: margeBas }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/soignant'))}
        style={styles.retour}>
        <Icone nom="retour" taille={20} couleur={Palette.lagon} />
        <Texte variante="compactFort" couleur={Palette.lagon}>
          Tous les dossiers
        </Texte>
      </Pressable>
      {autorise ? (
        <RevueDossier dossier={dossier} />
      ) : (
        <Texte variante="corps" couleur={Palette.encreDouce}>
          Ce dossier n’existe pas ou ne vous est pas attribué.
        </Texte>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  corps: { padding: Espace.m, gap: Espace.m, paddingBottom: Espace.xxl },
  retour: { flexDirection: 'row', alignItems: 'center', gap: Espace.xxs, minHeight: 44 },
});
