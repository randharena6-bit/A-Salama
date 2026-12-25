import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { DELAIS, DESTINATIONS, STATUTS, depuis } from '@/domain/libelles';
import { orientationCourante, useEtat } from '@/domain/store';
import { aTraiter, estVisible, trierParUrgence } from '@/domain/tri';
import type { Dossier } from '@/domain/types';
import { Appui } from '@/ui/appui';
import { CadreSoignant, useMargeBas } from '@/ui/cadre-soignant';
import { Segments } from '@/ui/formulaire';
import { Icone } from '@/ui/icone';
import { RevueDossier } from '@/ui/revue-dossier';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

type Filtre = 'A_TRAITER' | 'TRAITES';

export default function FileDossiers() {
  return (
    <CadreSoignant roles={['MEDECIN', 'SOIGNANT']}>
      <Contenu />
    </CadreSoignant>
  );
}

function Contenu() {
  const { etat } = useEtat();
  const { width } = useWindowDimensions();
  const margeBas = useMargeBas();
  const large = width >= 960;
  const [filtre, setFiltre] = useState<Filtre>('A_TRAITER');
  const [selection, setSelection] = useState<string>();

  const visibles = useMemo(
    () => etat.dossiers.filter((d) => etat.session && estVisible(d, etat.session)),
    [etat.dossiers, etat.session],
  );
  const enAttente = useMemo(() => visibles.filter(aTraiter).sort(trierParUrgence), [visibles]);
  const traites = useMemo(
    () =>
      visibles
        .filter((d) => !aTraiter(d))
        .sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime())
        .slice(0, 30),
    [visibles],
  );
  const liste = filtre === 'A_TRAITER' ? enAttente : traites;
  const urgents = enAttente.filter((d) => orientationCourante(d).destination === 'URGENCES').length;

  const choisie = large ? visibles.find((d) => d.id === (selection ?? liste[0]?.id)) : undefined;

  const ouvrir = (d: Dossier) => {
    if (large) setSelection(d.id);
    else router.push({ pathname: '/soignant/dossier/[id]', params: { id: d.id } });
  };

  const colonneListe = (
    <View style={[styles.colonneListe, large && styles.colonneListeLarge]}>
      <View style={{ gap: Espace.xs, padding: Espace.m }}>
        <Texte variante="titre" accessibilityRole="header">
          Dossiers
        </Texte>
        <Texte variante="compact" couleur={Palette.encreDouce}>
          {enAttente.length} à traiter
          {urgents ? `, dont ${urgents} aux urgences` : ''}. Les plus urgents en premier.
        </Texte>
        <Segments<Filtre>
          libelle="Filtrer les dossiers"
          valeur={filtre}
          onChange={(f) => {
            setFiltre(f);
            setSelection(undefined);
          }}
          options={[
            { valeur: 'A_TRAITER', libelle: 'À traiter', compte: enAttente.length },
            { valeur: 'TRAITES', libelle: 'Traités' },
          ]}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.liste, { paddingBottom: margeBas }]}>
        {liste.length === 0 ? (
          <View style={styles.vide}>
            <Icone nom="cocheRonde" taille={32} couleur={Palette.vert} />
            <Texte variante="corpsFort" centre>
              {filtre === 'A_TRAITER' ? 'Aucun dossier en attente' : 'Aucun dossier traité'}
            </Texte>
            <Texte variante="compact" couleur={Palette.encreDouce} centre>
              {filtre === 'A_TRAITER'
                ? 'Les nouvelles demandes apparaîtront ici, triées par urgence.'
                : 'Les dossiers que vous confirmez ou corrigez apparaîtront ici.'}
            </Texte>
          </View>
        ) : (
          liste.map((d) => (
            <Animated.View key={d.id} entering={FadeIn.duration(200)} layout={LinearTransition.duration(240)}>
              <LigneFile dossier={d} active={choisie?.id === d.id} onPress={() => ouvrir(d)} />
            </Animated.View>
          ))
        )}
      </ScrollView>
    </View>
  );

  if (!large) return colonneListe;

  return (
    <View style={styles.partage}>
      {colonneListe}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.detail}>
        {choisie ? (
          <RevueDossier key={choisie.id} dossier={choisie} />
        ) : (
          <View style={styles.vide}>
            <Texte variante="corps" couleur={Palette.encreDouce}>
              Choisissez un dossier dans la liste.
            </Texte>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function LigneFile({ dossier, active, onPress }: { dossier: Dossier; active: boolean; onPress: () => void }) {
  const o = orientationCourante(dossier);
  const dest = DESTINATIONS[o.destination];
  const nouveau = !!dossier.patientId && aTraiter(dossier);
  return (
    <Appui
      echelle={0.98}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${dossier.code}, ${dest.court}, ${DELAIS[o.delai]}, reçu ${depuis(dossier.dateCreation)}`}
      onPress={onPress}
      style={[styles.ligne, active && styles.ligneActive]}>
      <View style={[styles.icone, { backgroundColor: dest.fond }]}>
        <Icone nom={dest.icone} couleur={dest.couleur} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.ligneHaut}>
          <Texte variante="compactFort">{dossier.code}</Texte>
          {nouveau ? (
            <View style={styles.nouveau}>
              <Texte variante="petit" couleur={Palette.lagon}>
                Nouveau
              </Texte>
            </View>
          ) : null}
          <Texte variante="petit" couleur={Palette.encreDouce} style={{ marginLeft: 'auto' }}>
            {depuis(dossier.dateCreation)}
          </Texte>
        </View>
        <Texte variante="compactFort" couleur={dest.couleur}>
          {dest.court}, {DELAIS[o.delai].toLowerCase()}
        </Texte>
        <Texte variante="petit" couleur={Palette.encreDouce} numberOfLines={1}>
          {dossier.patient.age} ans, {STATUTS[dossier.statut].libelle.toLowerCase()}
        </Texte>
      </View>
    </Appui>
  );
}

const styles = StyleSheet.create({
  partage: { flex: 1, flexDirection: 'row' },
  colonneListe: { flex: 1, backgroundColor: Palette.papier },
  colonneListeLarge: {
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 380,
    borderRightWidth: 1,
    borderRightColor: Palette.ligne,
  },
  liste: { paddingHorizontal: Espace.m, paddingBottom: Espace.xl, gap: Espace.xs },
  ligne: {
    flexDirection: 'row',
    gap: Espace.s,
    alignItems: 'center',
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  ligneActive: { borderColor: Palette.lagon },
  icone: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  ligneHaut: { flexDirection: 'row', alignItems: 'center', gap: Espace.xs },
  nouveau: {
    backgroundColor: Palette.lagonClair,
    paddingHorizontal: Espace.xs,
    borderRadius: Rayon.plein,
  },
  detail: { padding: Espace.l, maxWidth: 1000, width: '100%' },
  vide: { alignItems: 'center', gap: Espace.xs, padding: Espace.xl },
});
