import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Lentille } from '@/ui/lentille';
import { LigneDossier } from '@/ui/ligne-dossier';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function Accueil() {
  const { etat, actions } = useEtat();
  const mesDossiers = etat.dossiers.filter((d) => d.estMoi);

  const commencer = () => {
    actions.nouveauBrouillon();
    router.push('/demande/alerte');
  };

  return (
    <Ecran onglet>
      <View style={styles.corps}>
        <Texte variante="titre" accessibilityRole="header">
          Salama, {etat.patient?.prenom}
        </Texte>

        <View style={styles.panneau}>
          <View style={styles.lentille}>
            <Lentille taille={176} />
          </View>
          <Texte variante="titre" couleur={Palette.blanc} style={styles.question}>
            Un problème de peau vous inquiète ?
          </Texte>
          <Texte variante="corps" couleur={Palette.halo} style={styles.explication}>
            Quelques questions et une photo suffisent pour savoir qui consulter, et quand.
          </Texte>
          <Bouton libelle="Faire une demande" icone="photo" variante="surNuit" onPress={commencer} />
        </View>

        <View style={styles.urgence}>
          <Icone nom="alerte" couleur={Palette.urgence} />
          <Texte variante="compact" style={{ flex: 1 }}>
            Difficulté à respirer, visage gonflé ou forte fièvre : allez aux urgences sans attendre.
          </Texte>
        </View>

        {mesDossiers.length ? (
          <View style={{ gap: Espace.s }}>
            <View style={styles.titreSection}>
              <Texte variante="sousTitre">Votre dernière demande</Texte>
              {mesDossiers.length > 1 ? (
                <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.navigate('/demandes')}>
                  <Texte variante="compactFort" couleur={Palette.lagon}>
                    Tout voir ({mesDossiers.length})
                  </Texte>
                </Pressable>
              ) : null}
            </View>
            <LigneDossier dossier={mesDossiers[0]} />
          </View>
        ) : null}

        <Texte variante="petit" couleur={Palette.encreDouce}>
          A-Salama ne pose pas de diagnostic. Un médecin vérifie chaque orientation.
        </Texte>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.l, paddingTop: Espace.m },
  panneau: { backgroundColor: Palette.nuit, borderRadius: 32, padding: Espace.l, paddingTop: 128, gap: Espace.s, overflow: 'hidden' },
  lentille: { position: 'absolute', top: -44, right: -24 },
  question: { maxWidth: 300 },
  explication: { maxWidth: 380, marginBottom: Espace.xs },
  urgence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.s,
    paddingHorizontal: Espace.m,
    paddingVertical: Espace.s,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.urgenceFond,
  },
  titreSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
});
