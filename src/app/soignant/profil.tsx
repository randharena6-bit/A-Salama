import { router } from 'expo-router';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { fonction } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import type { Compte } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { CadreSoignant, useMargeBas } from '@/ui/cadre-soignant';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function ProfilSoignant() {
  const { etat } = useEtat();
  // La session garde le compte tel qu'à la connexion : la liste a la version à jour.
  const compte = etat.comptes.find((c) => c.id === etat.session?.id);
  return (
    <CadreSoignant roles={['MEDECIN', 'SOIGNANT', 'ADMINISTRATEUR']}>
      {compte ? <Contenu compte={compte} /> : null}
    </CadreSoignant>
  );
}

function Contenu({ compte }: { compte: Compte }) {
  const { actions } = useEtat();
  const margeBas = useMargeBas();
  return (
    <ScrollView contentContainerStyle={[styles.corps, { paddingBottom: margeBas }]}>
      <View style={styles.colonne}>
        <View>
          <Texte variante="titre" accessibilityRole="header">
            {compte.nom}
          </Texte>
          <Texte variante="corps" couleur={Palette.encreDouce}>
            {fonction(compte)}, {compte.etablissement}
          </Texte>
        </View>

        <View style={styles.liste}>
          {compte.role === 'MEDECIN' ? (
            <View style={styles.ligne}>
              <View style={{ flex: 1 }}>
                <Texte variante="corpsFort">Recevoir des dossiers</Texte>
                <Texte variante="compact" couleur={Palette.encreDouce}>
                  {compte.disponible
                    ? 'Vous êtes disponible dans l’annuaire.'
                    : 'Vous êtes indisponible : les nouveaux dossiers vont à vos collègues.'}
                </Texte>
              </View>
              <Switch
                value={compte.disponible}
                onValueChange={(disponible) => actions.enregistrerCompte({ ...compte, disponible })}
                trackColor={{ true: Palette.lagon, false: Palette.ligne }}
                thumbColor={Palette.blanc}
                accessibilityLabel="Recevoir des dossiers"
              />
            </View>
          ) : null}
          <View style={styles.ligne}>
            <Icone nom="message" couleur={Palette.encreDouce} />
            <Texte variante="corps" style={{ flex: 1 }}>
              {compte.email}
            </Texte>
          </View>
          <View style={styles.ligne}>
            <Icone nom="bouclier" couleur={compte.doubleAuth ? Palette.vert : Palette.ambre} />
            <Texte variante="corps" style={{ flex: 1 }}>
              {compte.doubleAuth ? 'Double authentification active' : 'Double authentification à activer'}
            </Texte>
          </View>
        </View>

        <Bouton
          libelle="Se déconnecter"
          icone="deconnexion"
          variante="secondaire"
          onPress={() => {
            actions.deconnecter();
            router.replace('/soignant/connexion');
          }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  corps: { padding: Espace.l, alignItems: 'center' },
  colonne: { width: '100%', maxWidth: 560, gap: Espace.l },
  liste: { backgroundColor: Palette.surface, borderRadius: Rayon.grand, paddingHorizontal: Espace.m },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: Espace.s, minHeight: 64, paddingVertical: Espace.s },
});
