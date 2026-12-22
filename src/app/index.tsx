import { Link, Redirect, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { DELAIS, DESTINATIONS, STATUTS, formaterDate } from '@/domain/libelles';
import { orientationCourante, useEtat } from '@/domain/store';
import type { Dossier } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function Accueil() {
  const { etat, actions } = useEtat();
  if (!etat.patient.consentementService) return <Redirect href="/bienvenue" />;

  const mesDossiers = etat.dossiers.filter((d) => d.estMoi);

  const commencer = () => {
    actions.nouveauBrouillon();
    router.push('/demande/alerte');
  };

  return (
    <Ecran>
      <View style={styles.entete}>
        <Texte variante="sousTitre" couleur={Palette.lagon}>
          A-Salama
        </Texte>
        <Link href="/compte" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mes données et consentements"
            style={styles.boutonCompte}>
            <Icone nom="personne" couleur={Palette.encre} />
          </Pressable>
        </Link>
      </View>

      <View style={styles.accroche}>
        <Texte variante="titre">Un problème de peau vous inquiète ?</Texte>
        <Texte variante="corps" couleur={Palette.encreDouce}>
          Répondez à quelques questions et prenez une photo. Nous vous disons qui consulter, et dans quel
          délai.
        </Texte>
        <Bouton libelle="Faire une demande" icone="photo" onPress={commencer} />
        <View style={styles.rappel}>
          <Icone nom="info" taille={18} couleur={Palette.encreDouce} />
          <Texte variante="petit" couleur={Palette.encreDouce} style={{ flex: 1 }}>
            A-Salama ne pose pas de diagnostic. Un médecin vérifie chaque orientation.
          </Texte>
        </View>
      </View>

      <View style={styles.section}>
        <Texte variante="sousTitre">Vos demandes</Texte>
        {mesDossiers.length === 0 ? (
          <View style={styles.vide}>
            <Texte variante="corps" couleur={Palette.encreDouce}>
              Vos demandes apparaîtront ici, avec la réponse du médecin.
            </Texte>
          </View>
        ) : (
          <View style={{ gap: Espace.xs }}>
            {mesDossiers.map((d) => (
              <LigneDossier key={d.id} dossier={d} />
            ))}
          </View>
        )}
      </View>

      <View style={styles.soignant}>
        <Link href="/soignant/connexion" asChild>
          <Pressable accessibilityRole="link" hitSlop={8}>
            <Texte variante="compactFort" couleur={Palette.lagon}>
              Vous êtes soignant ? Accéder à l’espace soignant
            </Texte>
          </Pressable>
        </Link>
      </View>
    </Ecran>
  );
}

function LigneDossier({ dossier }: { dossier: Dossier }) {
  const o = orientationCourante(dossier);
  const dest = DESTINATIONS[o.destination];
  const statut = STATUTS[dossier.statut];
  return (
    <Link href={{ pathname: '/dossier/[id]', params: { id: dossier.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Demande du ${formaterDate(dossier.dateCreation)} : ${dest.court}, ${statut.libelle}`}
        style={({ pressed }) => [styles.ligne, pressed && { opacity: 0.85 }]}>
        <View style={[styles.pastille, { backgroundColor: dest.couleur }]} />
        <View style={{ flex: 1, gap: 2 }}>
          <Texte variante="corpsFort">{dest.court}</Texte>
          <Texte variante="petit" couleur={Palette.encreDouce}>
            {DELAIS[o.delai]} · {formaterDate(dossier.dateCreation)}
          </Texte>
          <Texte variante="petit" couleur={statut.couleur}>
            {statut.libelle}
          </Texte>
        </View>
        <Icone nom="suivant" couleur={Palette.encreFaible} />
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  entete: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Espace.s,
  },
  boutonCompte: {
    width: 48,
    height: 48,
    borderRadius: Rayon.plein,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.ligne,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accroche: { gap: Espace.m, paddingTop: Espace.xl, paddingBottom: Espace.l },
  rappel: { flexDirection: 'row', gap: Espace.xs, alignItems: 'flex-start' },
  section: { gap: Espace.s, paddingTop: Espace.l, borderTopWidth: 1, borderTopColor: Palette.ligne },
  vide: {
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Palette.ligne,
  },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.s,
    padding: Espace.m,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
  },
  pastille: { width: 6, alignSelf: 'stretch', borderRadius: 3 },
  soignant: { paddingTop: Espace.xxl, alignItems: 'center' },
});
