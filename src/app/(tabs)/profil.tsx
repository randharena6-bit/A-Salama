import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { formaterDate } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function Profil() {
  const { etat, actions } = useEtat();
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const { patient } = etat;
  if (!patient) return null;
  const nbDemandes = etat.dossiers.filter((d) => d.estMoi).length;
  const accesDemande = patient.demandesDroits.find((d) => d.type === 'ACCES');

  return (
    <Ecran onglet>
      <View style={{ gap: Espace.xl, paddingTop: Espace.m }}>
        <View style={styles.identite}>
          <View style={styles.initiale}>
            <Texte variante="titre" couleur={Palette.halo}>
              {patient.prenom.charAt(0).toUpperCase()}
            </Texte>
          </View>
          <View style={{ flex: 1 }}>
            <Texte variante="titre" accessibilityRole="header" numberOfLines={1}>
              {patient.prenom}
            </Texte>
            <Texte variante="compact" couleur={Palette.encreDouce} numberOfLines={1}>
              {patient.email}
            </Texte>
          </View>
        </View>

        <View style={styles.section}>
          <Texte variante="sousTitre">Consentements</Texte>
          <View style={styles.ligne}>
            <Icone nom="cocheRonde" couleur={Palette.vert} />
            <View style={{ flex: 1 }}>
              <Texte variante="corpsFort">Utilisation pour m’orienter</Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                Nécessaire au service. Pour le retirer, supprimez vos données.
              </Texte>
            </View>
          </View>
          <View style={styles.ligne}>
            <Icone nom="graphique" couleur={Palette.lagon} />
            <View style={{ flex: 1 }}>
              <Texte variante="corpsFort">Améliorer l’outil avec mes photos</Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                Photos sans votre nom, revues par des dermatologues. Facultatif.
              </Texte>
            </View>
            <Switch
              value={patient.consentementEntrainement}
              onValueChange={actions.definirConsentementEntrainement}
              trackColor={{ true: Palette.lagon, false: Palette.ligne }}
              thumbColor={Palette.blanc}
              accessibilityLabel="Améliorer l’outil avec mes photos"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Texte variante="sousTitre">Vos droits</Texte>
          <Texte variante="compact" couleur={Palette.encreDouce}>
            {nbDemandes ? `Vous avez fait ${nbDemandes} demande${nbDemandes > 1 ? 's' : ''}. ` : ''}Vous pouvez obtenir une copie de vos
            données ou les faire supprimer.
          </Texte>
          {accesDemande ? (
            <View style={styles.confirmation}>
              <Icone nom="telechargement" couleur={Palette.lagon} />
              <Texte variante="corps" style={{ flex: 1 }}>
                Copie demandée le {formaterDate(accesDemande.date)}. Vous la recevrez sous 30 jours.
              </Texte>
            </View>
          ) : (
            <Bouton
              libelle="Demander une copie de mes données"
              icone="telechargement"
              variante="secondaire"
              onPress={() => actions.demanderAcces()}
            />
          )}

          {confirmerSuppression ? (
            <Animated.View entering={FadeIn.duration(180)} style={styles.danger}>
              <Texte variante="corpsFort">Supprimer votre compte{nbDemandes ? ` et ${nbDemandes} demande${nbDemandes > 1 ? 's' : ''}` : ''} ?</Texte>
              <Texte variante="compact" couleur={Palette.encreDouce}>
                Cette action est définitive. Les médecins ne pourront plus voir vos demandes.
              </Texte>
              <Bouton
                libelle="Supprimer mes données"
                variante="danger"
                icone="corbeille"
                onPress={actions.supprimerPatient}
              />
              <Bouton libelle="Garder mes données" variante="discret" onPress={() => setConfirmerSuppression(false)} />
            </Animated.View>
          ) : (
            <Bouton
              libelle="Supprimer mes données"
              variante="discret"
              icone="corbeille"
              onPress={() => setConfirmerSuppression(true)}
              style={{ alignSelf: 'flex-start' }}
            />
          )}
        </View>

        <View style={styles.section}>
          <Texte variante="sousTitre">Sécurité</Texte>
          <View style={styles.ligne}>
            <Icone nom="bouclier" couleur={Palette.lagon} />
            <Texte variante="compact" couleur={Palette.encreDouce} style={{ flex: 1 }}>
              Vos photos sont chiffrées et rangées séparément de votre identité. Chaque consultation de votre
              dossier par un soignant est enregistrée.
            </Texte>
          </View>
        </View>

        <View style={{ gap: Espace.xs }}>
          <Bouton libelle="Se déconnecter" icone="deconnexion" variante="secondaire" onPress={actions.deconnecterPatient} />
          <Bouton
            compact
            libelle="Ouvrir l’espace soignant"
            icone="medecin"
            variante="discret"
            onPress={() => router.push('/soignant/connexion')}
          />
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  section: { gap: Espace.s },
  identite: { flexDirection: 'row', alignItems: 'center', gap: Espace.m },
  initiale: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Palette.nuit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligne: {
    flexDirection: 'row',
    gap: Espace.s,
    alignItems: 'center',
    padding: Espace.m,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
    minHeight: 56,
  },
  confirmation: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
  },
  danger: {
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    borderWidth: 1.5,
    borderColor: Palette.urgence,
    backgroundColor: Palette.surface,
  },
});
