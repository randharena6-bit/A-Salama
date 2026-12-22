import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CODE_OTP_DEMO, MOT_DE_PASSE_DEMO } from '@/domain/demo';
import { useEtat } from '@/domain/store';
import type { Compte } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { Champ } from '@/ui/formulaire';
import { Icone } from '@/ui/icone';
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

  return (
    <Ecran
      largeur={440}
      barre={<BarreHaut titre="Espace soignant" retour={compte ? () => { setCompte(undefined); setCode(''); setErreur(undefined); } : true} />}>
      <View style={styles.corps}>
        <View style={styles.icone}>
          <Icone nom="cadenas" taille={28} couleur={Palette.lagon} />
        </View>
        {!compte ? (
          <>
            <Texte variante="titre" accessibilityRole="header">
              Connexion
            </Texte>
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
            <Texte variante="titre" accessibilityRole="header">
              Vérification en deux étapes
            </Texte>
            <Texte variante="corps" couleur={Palette.encreDouce}>
              Saisissez le code à 6 chiffres affiché dans votre application d’authentification.
            </Texte>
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
      </View>
    </Ecran>
  );
}

function MessageErreur({ texte }: { texte: string }) {
  return (
    <View style={styles.erreur} accessibilityRole="alert">
      <Icone nom="alerte" taille={20} couleur={Palette.urgence} />
      <Texte variante="compact" style={{ flex: 1 }}>
        {texte}
      </Texte>
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.m, paddingTop: Espace.l },
  icone: {
    width: 56,
    height: 56,
    borderRadius: Rayon.plein,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  code: { fontSize: 28, letterSpacing: 8, textAlign: 'center' },
  erreur: {
    flexDirection: 'row',
    gap: Espace.xs,
    padding: Espace.s,
    borderRadius: Rayon.petit,
    backgroundColor: Palette.urgenceFond,
    alignItems: 'flex-start',
  },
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
