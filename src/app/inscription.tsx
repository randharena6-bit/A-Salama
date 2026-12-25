import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';

import { LONGUEUR_MOT_DE_PASSE, erreurAnnee, erreurEmail, erreurMotDePasse, memeEmail } from '@/domain/saisie';
import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { CadreAuth, MessageErreur } from '@/ui/cadre-auth';
import { CaseACocher, Champ } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

type Erreurs = Partial<Record<'prenom' | 'email' | 'motDePasse' | 'annee', string>>;

export default function Inscription() {
  const { etat, actions } = useEtat();
  const [etape, setEtape] = useState<1 | 2>(1);
  const [revenu, setRevenu] = useState(false);
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [annee, setAnnee] = useState('');
  const [service, setService] = useState(false);
  const [entrainement, setEntrainement] = useState(false);
  const [erreurs, setErreurs] = useState<Erreurs>({});

  const controles = {
    prenom: () => (prenom.trim() ? undefined : 'Indiquez votre prénom.'),
    email: () =>
      erreurEmail(email) ??
      ([...etat.patients, ...etat.comptes].some((p) => memeEmail(p.email, email))
        ? 'Un compte utilise déjà cette adresse. Connectez-vous, ou choisissez-en une autre.'
        : undefined),
    motDePasse: () => erreurMotDePasse(motDePasse),
    annee: () => erreurAnnee(annee),
  };
  const verifier = (champ: keyof Erreurs) => setErreurs((e) => ({ ...e, [champ]: controles[champ]() }));
  const effacer = (champ: keyof Erreurs) => setErreurs((e) => (e[champ] ? { ...e, [champ]: undefined } : e));

  const mineur = !controles.annee() && new Date().getFullYear() - Number(annee) < 18;
  const remplis = [!controles.prenom(), !controles.email(), !controles.motDePasse(), !controles.annee() && !mineur, service];
  const nettete = remplis.filter(Boolean).length / remplis.length;

  const continuer = () => {
    const e = { prenom: controles.prenom(), email: controles.email(), motDePasse: controles.motDePasse() };
    setErreurs(e);
    if (!Object.values(e).some(Boolean)) setEtape(2);
  };

  const creer = () => {
    const e = controles.annee();
    setErreurs({ annee: e });
    if (e || mineur || !service) return;
    // Le garde de la navigation (src/app/_layout.tsx) ouvre alors les onglets.
    actions.inscrirePatient({
      prenom: prenom.trim(),
      email: email.trim().toLowerCase(),
      motDePasse,
      anneeNaissance: Number(annee),
      consentementEntrainement: entrainement,
    });
  };

  return (
    <CadreAuth
      titre={etape === 1 ? 'Créer votre compte' : 'Votre accord'}
      sousTitre={`Étape ${etape} sur 2`}
      nettete={nettete}
      retour={
        etape === 2
          ? () => {
              setRevenu(true);
              setEtape(1);
            }
          : undefined
      }>
      {etape === 1 ? (
        <Animated.View key="1" entering={revenu ? FadeInLeft.duration(260) : undefined} style={styles.etape}>
          <Champ
            libelle="Prénom"
            autoComplete="given-name"
            maxLength={60}
            value={prenom}
            onChangeText={(v) => {
              setPrenom(v);
              effacer('prenom');
            }}
            onBlur={() => prenom && verifier('prenom')}
            erreur={erreurs.prenom}
          />
          <Champ
            libelle="Adresse e-mail"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              effacer('email');
            }}
            onBlur={() => email && verifier('email')}
            erreur={erreurs.email}
          />
          <Champ
            libelle="Mot de passe"
            aide={`Au moins ${LONGUEUR_MOT_DE_PASSE} caractères.`}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
            maxLength={128}
            value={motDePasse}
            onChangeText={(v) => {
              setMotDePasse(v);
              effacer('motDePasse');
            }}
            onBlur={() => motDePasse && verifier('motDePasse')}
            onSubmitEditing={continuer}
            erreur={erreurs.motDePasse}
          />
          <Bouton libelle="Continuer" onPress={continuer} />
          <Bouton libelle="J’ai déjà un compte" variante="discret" onPress={() => router.replace('/connexion')} />
        </Animated.View>
      ) : (
        <Animated.View key="2" entering={FadeInRight.duration(260)} style={styles.etape}>
          <Champ
            libelle="Votre année de naissance"
            aide="Le service est réservé aux personnes de 18 ans et plus."
            placeholder="Par exemple 1990"
            keyboardType="number-pad"
            maxLength={4}
            value={annee}
            onChangeText={(v) => {
              setAnnee(v);
              effacer('annee');
            }}
            onBlur={() => annee && verifier('annee')}
            erreur={erreurs.annee}
          />
          {mineur ? (
            <MessageErreur texte="A-Salama est réservé aux adultes pour le moment. Pour un enfant ou un adolescent, consultez directement un médecin ou un centre de santé." />
          ) : null}
          <CaseACocher
            coche={service}
            onChange={setService}
            description="Vos réponses et vos photos ne sont vues que par les soignants qui suivent votre demande.">
            J’accepte que mes réponses et mes photos servent à m’orienter
          </CaseACocher>
          <CaseACocher
            coche={entrainement}
            onChange={setEntrainement}
            description="Facultatif. Vous pouvez changer d’avis à tout moment dans votre profil.">
            J’accepte que mes photos, sans mon nom, servent à améliorer l’outil
          </CaseACocher>
          <View style={styles.avertissement}>
            <Texte variante="compactFort">Ce n’est pas un diagnostic</Texte>
            <Texte variante="compact" couleur={Palette.encreDouce}>
              A-Salama ne remplace pas un médecin et ne prescrit pas de médicament. Si votre état s’aggrave, consultez
              sans attendre.
            </Texte>
          </View>
          <Bouton
            libelle="Créer mon compte"
            onPress={creer}
            desactive={!service || mineur}
            indice={service ? undefined : 'Acceptez d’abord que vos réponses servent à vous orienter'}
          />
        </Animated.View>
      )}
    </CadreAuth>
  );
}

const styles = StyleSheet.create({
  etape: { gap: Espace.m },
  avertissement: { padding: Espace.m, backgroundColor: Palette.surface, borderRadius: Rayon.moyen, gap: Espace.xxs },
});
