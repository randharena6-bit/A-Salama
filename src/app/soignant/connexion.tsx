import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CODE_OTP_DEMO, MOT_DE_PASSE_DEMO } from '@/domain/demo';
import { useEtat } from '@/domain/store';
import type { Compte } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { CadreAuth, MessageErreur } from '@/ui/cadre-auth';
import { Champ } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function Connexion() {
  const { etat, actions } = useEtat();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [code, setCode] = useState('');
  const [compte, setCompte] = useState<Compte>();
  const [erreur, setErreur] = useState<string>();
  const [erreurEmail, setErreurEmail] = useState<string>();

  const verifierEmail = (v = email) =>
    !v.trim() ? 'Indiquez votre adresse e-mail.' : !/^\S+@\S+\.\S+$/.test(v.trim()) ? 'Cette adresse e-mail n’est pas valide. Exemple : nom@hopital.mg' : undefined;

  const etape1 = () => {
    const e = verifierEmail();
    setErreurEmail(e);
    if (e) return;
    const c = etat.comptes.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!c || motDePasse !== MOT_DE_PASSE_DEMO) {
      setErreur('L’adresse e-mail ou le mot de passe ne correspond pas. Vérifiez-les et réessayez.');
      return;
    }
    if (!c.actif) {
      setErreur('Ce compte est désactivé. Contactez l’administrateur de votre établissement.');
      return;
    }
    setErreur(undefined);
    setCompte(c);
  };

  const etape2 = () => {
    if (!compte) return;
    if (code !== CODE_OTP_DEMO) {
      setErreur('Ce code ne correspond pas. Utilisez le dernier code reçu, il est valable 5 minutes.');
      return;
    }
    actions.connecter(compte);
    router.replace(compte.role === 'ADMINISTRATEUR' ? '/soignant/admin' : '/soignant');
  };

  const reculer = () => {
    setCompte(undefined);
    setCode('');
    setErreur(undefined);
  };

  return (
    <CadreAuth
      titre={compte ? 'Vérification en deux étapes' : 'Espace soignant'}
      sousTitre={
        compte
          ? 'Saisissez le code à 6 chiffres de votre application d’authentification.'
          : 'Votre administrateur crée votre compte.'
      }
      nettete={compte ? 0.6 + (code.length / 6) * 0.4 : (verifierEmail() ? 0 : 0.3) + (motDePasse ? 0.3 : 0)}
      retour={compte ? reculer : undefined}>
        {!compte ? (
          <>
            <Champ
              libelle="Adresse e-mail"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (erreurEmail) setErreurEmail(verifierEmail(v));
              }}
              onBlur={() => email && setErreurEmail(verifierEmail())}
              erreur={erreurEmail}
            />
            <Champ
              libelle="Mot de passe"
              secureTextEntry
              autoComplete="current-password"
              value={motDePasse}
              onChangeText={setMotDePasse}
              onSubmitEditing={etape1}
            />
            {erreur ? <MessageErreur texte={erreur} /> : null}
            <Bouton libelle="Continuer" onPress={etape1} desactive={!email || !motDePasse} />
          </>
        ) : (
          <>
            <Champ
              libelle="Code de vérification"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
              onSubmitEditing={etape2}
              style={styles.code}
            />
            {erreur ? <MessageErreur texte={erreur} /> : null}
            <Bouton libelle="Se connecter" onPress={etape2} desactive={code.length !== 6} />
          </>
        )}

        <View style={styles.demo}>
          <Texte variante="compactFort">Comptes de démonstration</Texte>
          <Texte variante="petit" couleur={Palette.encreDouce}>
            dermato@asalama.test, generaliste@asalama.test, soignant@asalama.test ou admin@asalama.test.
            Mot de passe : {MOT_DE_PASSE_DEMO}. Code : {CODE_OTP_DEMO}.
          </Texte>
        </View>
    </CadreAuth>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 28, letterSpacing: 8, textAlign: 'center' },
  demo: {
    marginTop: Espace.xl,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Palette.ligne,
    gap: Espace.xxs,
  },
});
