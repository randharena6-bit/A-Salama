import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { CaseACocher, Champ } from '@/ui/formulaire';
import { Icone, type NomIcone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

const POINTS: { icone: NomIcone; texte: string }[] = [
  { icone: 'alerte', texte: 'Quelques questions pour repérer un signe grave.' },
  { icone: 'photo', texte: 'Une photo guidée du problème de peau.' },
  { icone: 'medecin', texte: 'Une orientation : qui consulter et dans quel délai, vérifiée par un médecin.' },
];

export default function Bienvenue() {
  const { actions } = useEtat();
  const [annee, setAnnee] = useState('');
  const [erreurAnnee, setErreurAnnee] = useState<string>();
  const [service, setService] = useState(false);
  const [entrainement, setEntrainement] = useState(false);
  const [mineur, setMineur] = useState(false);
  const anneeCourante = new Date().getFullYear();

  const verifierAnnee = (valeur = annee) => {
    const n = Number(valeur);
    if (!valeur) return 'Indiquez votre année de naissance.';
    if (!/^\d{4}$/.test(valeur) || n < 1900 || n > anneeCourante) {
      return `Indiquez une année à 4 chiffres, entre 1900 et ${anneeCourante}.`;
    }
    return undefined;
  };

  const commencer = () => {
    const e = verifierAnnee();
    setErreurAnnee(e);
    if (e || !service) return;
    if (anneeCourante - Number(annee) < 18) {
      setMineur(true);
      return;
    }
    actions.consentir(Number(annee), entrainement);
    router.replace('/');
  };

  if (mineur) {
    return (
      <Ecran pied={<Bouton libelle="Modifier l’année de naissance" variante="secondaire" onPress={() => setMineur(false)} />}>
        <View style={styles.mineur}>
          <Texte variante="titre">A-Salama est réservé aux adultes pour le moment</Texte>
          <Texte variante="corps" couleur={Palette.encreDouce}>
            Pour un enfant ou un adolescent, consultez directement un médecin ou un centre de santé.
          </Texte>
          <Texte variante="corps" couleur={Palette.encreDouce}>
            En cas de fièvre, de difficulté à respirer ou de gonflement du visage, allez aux urgences sans
            attendre.
          </Texte>
        </View>
      </Ecran>
    );
  }

  return (
    <Ecran
      pied={
        <Bouton
          libelle="Commencer"
          onPress={commencer}
          desactive={!service}
          indice={service ? undefined : 'Acceptez d’abord les conditions d’utilisation'}
        />
      }>
      <View style={styles.marque}>
        <Texte variante="affiche" couleur={Palette.lagon}>
          Salama.
        </Texte>
        <Texte variante="sousTitre">
          Une photo de votre peau, et nous vous disons qui consulter.
        </Texte>
      </View>

      <View style={styles.points}>
        {POINTS.map((p) => (
          <View key={p.texte} style={styles.point}>
            <View style={styles.pointIcone}>
              <Icone nom={p.icone} couleur={Palette.lagon} />
            </View>
            <Texte variante="corps" style={{ flex: 1 }}>
              {p.texte}
            </Texte>
          </View>
        ))}
      </View>

      <View style={styles.avertissement}>
        <Texte variante="compactFort">Ce n’est pas un diagnostic</Texte>
        <Texte variante="compact" couleur={Palette.encreDouce}>
          A-Salama ne remplace pas un médecin et ne prescrit pas de médicament. Si votre état s’aggrave,
          consultez sans attendre.
        </Texte>
      </View>

      <View style={styles.formulaire}>
        <Champ
          libelle="Votre année de naissance"
          aide="Le service est réservé aux personnes de 18 ans et plus."
          placeholder="Par exemple 1990"
          keyboardType="number-pad"
          maxLength={4}
          value={annee}
          onChangeText={(v) => {
            setAnnee(v);
            if (erreurAnnee) setErreurAnnee(verifierAnnee(v));
          }}
          onBlur={() => annee && setErreurAnnee(verifierAnnee())}
          erreur={erreurAnnee}
        />

        <CaseACocher
          coche={service}
          onChange={setService}
          description="Vos réponses et vos photos sont chiffrées et ne sont vues que par les soignants qui suivent votre demande.">
          J’accepte que mes réponses et mes photos servent à m’orienter
        </CaseACocher>

        <CaseACocher
          coche={entrainement}
          onChange={setEntrainement}
          description="Facultatif. Vous pouvez changer d’avis à tout moment dans Mes données.">
          J’accepte que mes photos, sans mon nom, servent à améliorer l’outil
        </CaseACocher>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  marque: { gap: Espace.s, paddingTop: Espace.xl },
  points: { gap: Espace.m, paddingTop: Espace.xl },
  point: { flexDirection: 'row', gap: Espace.s, alignItems: 'center' },
  pointIcone: {
    width: 44,
    height: 44,
    borderRadius: Rayon.plein,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avertissement: {
    marginTop: Espace.xl,
    padding: Espace.m,
    borderLeftWidth: 4,
    borderLeftColor: Palette.lagon,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.petit,
    gap: Espace.xxs,
  },
  formulaire: { gap: Espace.m, paddingTop: Espace.xl },
  mineur: { gap: Espace.m, paddingTop: Espace.xxl },
});
