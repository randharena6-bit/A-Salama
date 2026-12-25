import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PATIENT_DEMO } from '@/domain/demo';
import { erreurEmail, memeEmail } from '@/domain/saisie';
import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { CadreAuth, MessageErreur } from '@/ui/cadre-auth';
import { Champ } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace, Palette } from '@/ui/theme';

export default function Connexion() {
  const { etat, actions } = useEtat();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [errEmail, setErrEmail] = useState<string>();
  const [erreur, setErreur] = useState<string>();
  const emailBon = !erreurEmail(email);

  const connecter = () => {
    const e = erreurEmail(email);
    setErrEmail(e);
    if (e) return;
    const patient = etat.patients.find((p) => memeEmail(p.email, email));
    if (!patient || patient.motDePasse !== motDePasse) {
      setErreur(
        etat.comptes.some((c) => memeEmail(c.email, email))
          ? 'Cette adresse est celle d’un compte soignant. Utilisez l’espace soignant, plus bas.'
          : 'L’adresse e-mail ou le mot de passe ne correspond pas. Vérifiez-les et réessayez.',
      );
      return;
    }
    // Le garde de la navigation (src/app/_layout.tsx) ouvre alors les onglets.
    actions.connecterPatient(patient);
  };

  return (
    <CadreAuth
      titre="Content de vous revoir"
      sousTitre="Connectez-vous pour suivre vos demandes."
      nettete={0.2 + (emailBon ? 0.4 : 0) + (motDePasse ? 0.4 : 0)}>
      <Champ
        libelle="Adresse e-mail"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={(v) => {
          setEmail(v);
          setErreur(undefined);
          if (errEmail) setErrEmail(erreurEmail(v));
        }}
        onBlur={() => email && setErrEmail(erreurEmail(email))}
        erreur={errEmail}
      />
      <Champ
        libelle="Mot de passe"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        value={motDePasse}
        onChangeText={(v) => {
          setMotDePasse(v);
          setErreur(undefined);
        }}
        onSubmitEditing={connecter}
      />
      {erreur ? <MessageErreur texte={erreur} /> : null}
      <Bouton libelle="Se connecter" onPress={connecter} desactive={!email || !motDePasse} />
      <Bouton libelle="Créer un compte" variante="secondaire" onPress={() => router.replace('/inscription')} />

      <View style={styles.bas}>
        <Bouton
          compact
          libelle="Remplir avec le compte de démonstration"
          variante="discret"
          onPress={() => {
            setEmail(PATIENT_DEMO.email);
            setMotDePasse(PATIENT_DEMO.motDePasse);
            setErrEmail(undefined);
            setErreur(undefined);
          }}
        />
        <Texte variante="compact" couleur={Palette.encreDouce}>
          Vous êtes soignant ?
        </Texte>
        <Bouton
          compact
          libelle="Ouvrir l’espace soignant"
          icone="medecin"
          variante="discret"
          onPress={() => router.push('/soignant/connexion')}
        />
      </View>
    </CadreAuth>
  );
}

const styles = StyleSheet.create({
  bas: { alignItems: 'center', gap: Espace.xxs, paddingTop: Espace.s },
});
