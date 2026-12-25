import { Image } from 'expo-image';
import { useNetworkState } from 'expo-network';
import { router } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { analyser } from '@/domain/analyse';
import { ANCIENNETES, ETAPES_DEMANDE, REGIONS, TYPES_LESION, ZONES } from '@/domain/libelles';
import { orienter } from '@/domain/orientation';
import { useEtat } from '@/domain/store';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Lentille } from '@/ui/lentille';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

const MORCEAUX = 12;

type Phase = 'resume' | 'envoi' | 'analyse';

export default function Envoi() {
  const { etat, actions } = useEtat();
  const { brouillon } = etat;
  const reseau = useNetworkState();
  const [phase, setPhase] = useState<Phase>('resume');
  const [envoyes, setEnvoyes] = useState(0);
  const [coupureSimulee, setCoupureSimulee] = useState(false);
  const horsLigne = coupureSimulee || reseau.isConnected === false;

  // Envoi par morceaux : chaque morceau confirmé est acquis, l'envoi reprend où il s'est arrêté.
  useEffect(() => {
    if (phase !== 'envoi' || horsLigne) return;
    const t = setTimeout(() => {
      const suivant = envoyes + 1;
      setEnvoyes(suivant);
      if (suivant >= MORCEAUX) setPhase('analyse');
    }, 220);
    return () => clearTimeout(t);
  }, [phase, envoyes, horsLigne]);

  // Analyse et orientation, une fois tout reçu. Lit l'état le plus récent au moment de finir.
  const finaliser = useEffectEvent(() => {
    if (!brouillon.description || !brouillon.photoUri) return;
    const analyse = analyser({
      age: etat.patient?.anneeNaissance && new Date().getFullYear() - etat.patient.anneeNaissance,
      zone: brouillon.zone,
      region: brouillon.region,
      description: brouillon.description,
    });
    const dermatologueDisponible = etat.comptes.some(
      (c) => c.specialite === 'DERMATOLOGUE' && c.actif && c.disponible,
    );
    const orientation = orienter({
      reponses: brouillon.reponses,
      description: brouillon.description,
      controle: brouillon.controle,
      analyse,
      dermatologueDisponible,
    });
    const id = actions.creerDossier({
      statut: orientation.destination === 'RELECTURE_SOIGNANT' ? 'EN_RELECTURE' : 'ORIENTE',
      zone: brouillon.zone,
      region: brouillon.region,
      reponses: brouillon.reponses,
      description: brouillon.description,
      photoUri: brouillon.photoUri,
      controle: brouillon.controle,
      analyse,
      orientations: [orientation],
    });
    router.dismissAll();
    router.push({ pathname: '/dossier/[id]', params: { id, nouveau: '1' } });
  });

  useEffect(() => {
    if (phase !== 'analyse') return;
    const t = setTimeout(finaliser, 1400);
    return () => clearTimeout(t);
  }, [phase]);

  const pourcentage = Math.round((envoyes / MORCEAUX) * 100);

  if (phase === 'resume' && (!brouillon.description || !brouillon.photoUri)) {
    return (
      <Ecran barre={<BarreHaut titre="Envoi" />} pied={<Bouton libelle="Revenir à l’accueil" onPress={() => router.replace('/')} />}>
        <View style={styles.corps}>
          <Texte variante="titre">Cette demande est incomplète</Texte>
          <Texte variante="corps" couleur={Palette.encreDouce}>
            Recommencez la demande depuis l’accueil pour répondre aux questions et prendre la photo.
          </Texte>
        </View>
      </Ecran>
    );
  }

  if (phase !== 'resume') {
    return (
      <Ecran barre={<BarreHaut titre="Envoi" etape={{ courante: 5, total: ETAPES_DEMANDE }} retour={false} />}>
        <View style={styles.progressionZone}>
          {phase === 'analyse' ? (
            <Animated.View entering={FadeIn.duration(300)} style={{ alignItems: 'center', gap: Espace.m }}>
              <Lentille taille={200} recherche couleur={Palette.lagon} />
              <Texte variante="titre" centre>
                Nous préparons votre orientation
              </Texte>
              <Texte variante="corps" couleur={Palette.encreDouce} centre>
                Vos réponses sont analysées. Votre photo sera regardée par un soignant.
              </Texte>
            </Animated.View>
          ) : (
            <>
              <Texte variante="titre" centre>
                {horsLigne ? 'Envoi en pause' : 'Envoi de votre demande'}
              </Texte>
              <View
                style={styles.jauge}
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="Progression de l’envoi"
                accessibilityValue={{ min: 0, max: 100, now: pourcentage }}>
                <Remplissage part={envoyes / MORCEAUX} couleur={horsLigne ? Palette.encreFaible : Palette.lagon} />
              </View>
              <Texte variante="compactFort" couleur={Palette.encreDouce} centre>
                {pourcentage} %
              </Texte>
              {horsLigne ? (
                <View style={styles.horsLigne} accessibilityLiveRegion="polite">
                  <Icone nom="reseauCoupe" couleur={Palette.ambre} />
                  <Texte variante="corps" style={{ flex: 1 }}>
                    Pas de réseau. Votre demande est gardée sur le téléphone et l’envoi reprendra tout seul.
                  </Texte>
                </View>
              ) : null}
              {__DEV__ ? (
                <Bouton
                  compact
                  variante="secondaire"
                  libelle={coupureSimulee ? 'Rétablir le réseau (démo)' : 'Simuler une coupure réseau (démo)'}
                  onPress={() => setCoupureSimulee((v) => !v)}
                  style={{ alignSelf: 'center', marginTop: Espace.l }}
                />
              ) : null}
            </>
          )}
        </View>
      </Ecran>
    );
  }

  const d = brouillon.description!;

  return (
    <Ecran
      barre={<BarreHaut titre="Vérifier et envoyer" etape={{ courante: 5, total: ETAPES_DEMANDE }} />}
      pied={<Bouton libelle="Envoyer ma demande" icone="envoi" onPress={() => setPhase('envoi')} />}>
      <View style={styles.corps}>
        <Texte variante="titre" accessibilityRole="header">
          Votre demande
        </Texte>
        <View style={styles.recap}>
          <Image source={{ uri: brouillon.photoUri }} style={styles.miniature} contentFit="cover" accessibilityLabel="Votre photo" />
          <View style={{ flex: 1, gap: Espace.xxs }}>
            <Texte variante="corpsFort">{TYPES_LESION[d.type].libelle}</Texte>
            {brouillon.zone ? (
              <Texte variante="compact" couleur={Palette.encreDouce}>
                {(brouillon.region && REGIONS[brouillon.zone][brouillon.region]) ?? ZONES[brouillon.zone].libelle}
              </Texte>
            ) : null}
            <Texte variante="compact" couleur={Palette.encreDouce}>
              {ANCIENNETES[d.anciennete]}
            </Texte>
          </View>
        </View>
        <View style={styles.securite}>
          <Icone nom="cadenas" taille={20} couleur={Palette.lagon} />
          <Texte variante="compact" couleur={Palette.encreDouce} style={{ flex: 1 }}>
            Votre photo est envoyée chiffrée, séparée de votre identité. Seuls les soignants qui suivent votre
            demande peuvent la voir.
          </Texte>
        </View>
      </View>
    </Ecran>
  );
}

/** Avance d'un trait continu entre deux morceaux envoyés. */
function Remplissage({ part, couleur }: { part: number; couleur: string }) {
  const p = useSharedValue(part);
  useEffect(() => {
    p.set(withTiming(part, { duration: 220, easing: Easing.linear }));
  }, [part, p]);
  const style = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return <Animated.View style={[styles.jaugeRemplie, { backgroundColor: couleur }, style]} />;
}

const styles = StyleSheet.create({
  corps: { gap: Espace.l, paddingTop: Espace.l },
  recap: {
    flexDirection: 'row',
    gap: Espace.m,
    padding: Espace.s,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
    alignItems: 'center',
  },
  miniature: { width: 88, height: 88, borderRadius: Rayon.petit, backgroundColor: Palette.surfaceCreuse },
  securite: { flexDirection: 'row', gap: Espace.xs, alignItems: 'flex-start' },
  progressionZone: { flex: 1, justifyContent: 'center', gap: Espace.m, paddingTop: Espace.xxl },
  jauge: {
    height: 14,
    borderRadius: 7,
    backgroundColor: Palette.surfaceCreuse,
    overflow: 'hidden',
    marginTop: Espace.m,
  },
  jaugeRemplie: { height: '100%', borderRadius: 7 },
  horsLigne: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.ambreFond,
    alignItems: 'flex-start',
  },
});
