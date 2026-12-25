import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DELAIS, DESTINATIONS, STATUTS, formaterDate } from '@/domain/libelles';
import { orientationCourante } from '@/domain/store';
import type { Dossier } from '@/domain/types';

import { Appui } from './appui';
import { Icone } from './icone';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

/** Une demande du patient : la destination, le délai, puis où en est la vérification. */
export function LigneDossier({ dossier }: { dossier: Dossier }) {
  const o = orientationCourante(dossier);
  const dest = DESTINATIONS[o.destination];
  const statut = STATUTS[dossier.statut];
  return (
    <Appui
      echelle={0.98}
      accessibilityRole="button"
      accessibilityLabel={`Demande du ${formaterDate(dossier.dateCreation)} : ${dest.court}, ${DELAIS[o.delai]}, ${statut.libelle}`}
      onPress={() => router.push({ pathname: '/dossier/[id]', params: { id: dossier.id } })}
      style={styles.ligne}>
      <View style={[styles.icone, { backgroundColor: dest.fond }]}>
        <Icone nom={dest.icone} couleur={dest.couleur} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texte variante="corpsFort">{dest.court}</Texte>
        <Texte variante="compact" couleur={Palette.encreDouce}>
          {DELAIS[o.delai]}
        </Texte>
        <Texte variante="petit" couleur={statut.couleur}>
          {statut.libelle}, envoyée le {formaterDate(dossier.dateCreation)}
        </Texte>
      </View>
      <Icone nom="suivant" couleur={Palette.encreFaible} />
    </Appui>
  );
}

const styles = StyleSheet.create({
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.s,
    padding: Espace.m,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
  },
  icone: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
