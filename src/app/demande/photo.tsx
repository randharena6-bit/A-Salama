import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ETAPES_DEMANDE } from '@/domain/libelles';
import { controlerPhotoSimule } from '@/domain/simulation';
import { useEtat } from '@/domain/store';
import type { ControleQualite } from '@/domain/types';
import { Appui } from '@/ui/appui';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { Icone, type NomIcone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

type Phase = 'conseils' | 'camera' | 'controle';

const CONSEILS: { icone: NomIcone; titre: string; detail: string }[] = [
  { icone: 'soleil', titre: 'À la lumière du jour', detail: 'Près d’une fenêtre, sans flash.' },
  { icone: 'regle', titre: 'À une main de distance', detail: 'Environ 15 cm entre le téléphone et la peau.' },
  { icone: 'mise', titre: 'Le problème au centre', detail: 'Avec un peu de peau saine autour.' },
];

export default function Photo() {
  const { etat, actions } = useEtat();
  const [permission, demanderPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>(etat.brouillon.photoUri ? 'controle' : 'conseils');
  const [uri, setUri] = useState<string | undefined>(etat.brouillon.photoUri);
  const [controle, setControle] = useState<ControleQualite | undefined>(etat.brouillon.controle);
  const [tentative, setTentative] = useState(0);
  const [prete, setPrete] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const camera = useRef<CameraView>(null);

  const ouvrirCamera = async () => {
    if (!permission?.granted) {
      const r = await demanderPermission();
      if (!r.granted) return;
    }
    setPrete(false);
    setPhase('camera');
  };

  const prendre = async () => {
    if (!camera.current || enCours) return;
    setEnCours(true);
    try {
      // exif: false : aucune position GPS ni métadonnée n'est conservée avec la photo.
      const photo = await camera.current.takePictureAsync({ quality: 0.8, exif: false, shutterSound: false });
      const n = tentative + 1;
      setTentative(n);
      setUri(photo.uri);
      setControle(undefined);
      setPhase('controle');
      // Contrôle sur le téléphone (simulé dans le prototype).
      setTimeout(() => setControle(controlerPhotoSimule(photo.uri, n)), 700);
    } finally {
      setEnCours(false);
    }
  };

  const utiliser = () => {
    actions.majBrouillon({ photoUri: uri, controle });
    router.push('/demande/envoi');
  };

  if (phase === 'camera') {
    return (
      <View style={styles.camera}>
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" onCameraReady={() => setPrete(true)} />
        <SafeAreaView style={styles.calque} edges={['top', 'bottom']}>
          <BarreHaut titre="Photo" surFonce retour={() => setPhase('conseils')} />
          <View style={styles.viseurZone} pointerEvents="none">
            <Viseur pret={prete} />
            <Texte variante="corpsFort" couleur={Palette.blanc} centre style={styles.consigneCamera}>
              Placez le problème dans le cercle
            </Texte>
          </View>
          <View style={styles.declencheurZone}>
            <Appui
              accessibilityRole="button"
              accessibilityLabel="Prendre la photo"
              disabled={!prete || enCours}
              onPress={prendre}
              echelle={0.86}
              style={[styles.declencheur, !prete && { opacity: 0.6 }]}>
              {enCours ? <ActivityIndicator color={Palette.encre} /> : <View style={styles.declencheurCoeur} />}
            </Appui>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (phase === 'controle' && uri) {
    return (
      <Ecran
        barre={<BarreHaut titre="Vérification de la photo" etape={{ courante: 4, total: ETAPES_DEMANDE }} retour={() => setPhase('conseils')} />}
        pied={
          !controle ? null : controle.exploitable ? (
            <View style={{ gap: Espace.xs }}>
              <Bouton libelle="Utiliser cette photo" onPress={utiliser} />
              <Bouton libelle="Reprendre la photo" variante="discret" onPress={ouvrirCamera} />
            </View>
          ) : (
            <Bouton libelle="Reprendre la photo" icone="photo" onPress={ouvrirCamera} />
          )
        }>
        <View style={styles.corps}>
          <Image source={{ uri }} style={styles.apercu} contentFit="cover" accessibilityLabel="Votre photo" />
          {!controle ? (
            <View style={styles.analyse} accessibilityLiveRegion="polite">
              <ActivityIndicator color={Palette.lagon} />
              <Texte variante="corps">Vérification de la netteté et de la lumière…</Texte>
            </View>
          ) : (
            <View style={{ gap: Espace.s }} accessibilityLiveRegion="polite">
              <Texte variante="sousTitre">
                {controle.exploitable ? 'La photo est bonne' : 'Il faut reprendre la photo'}
              </Texte>
              <Critere libelle="Netteté" ok={controle.nettete >= 0.6} />
              <Critere libelle="Lumière" ok={controle.luminosite >= 0.5} />
              <Critere libelle="Cadrage" ok={controle.cadrage >= 0.6} />
              {controle.conseil ? (
                <View style={styles.conseilReprise}>
                  <Texte variante="corps">{controle.conseil}</Texte>
                </View>
              ) : null}
            </View>
          )}
        </View>
      </Ecran>
    );
  }

  const refusDefinitif = permission && !permission.granted && !permission.canAskAgain;

  return (
    <Ecran
      barre={<BarreHaut titre="Prendre la photo" etape={{ courante: 4, total: ETAPES_DEMANDE }} />}
      pied={
        refusDefinitif ? (
          <Bouton libelle="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
        ) : (
          <Bouton libelle="Ouvrir l’appareil photo" icone="photo" onPress={ouvrirCamera} />
        )
      }>
      <View style={styles.corps}>
        <Texte variante="titre" accessibilityRole="header">
          Pour une photo utile
        </Texte>
        <View style={{ gap: Espace.m }}>
          {CONSEILS.map((c) => (
            <View key={c.titre} style={styles.conseil}>
              <View style={styles.conseilIcone}>
                <Icone nom={c.icone} couleur={Palette.lagon} />
              </View>
              <View style={{ flex: 1 }}>
                <Texte variante="corpsFort">{c.titre}</Texte>
                <Texte variante="compact" couleur={Palette.encreDouce}>
                  {c.detail}
                </Texte>
              </View>
            </View>
          ))}
        </View>
        {refusDefinitif ? (
          <View style={styles.conseilReprise}>
            <Texte variante="corps">
              L’accès à l’appareil photo est refusé. Autorisez-le dans les réglages du téléphone pour continuer.
            </Texte>
          </View>
        ) : (
          <Texte variante="compact" couleur={Palette.encreDouce}>
            La position du téléphone n’est jamais enregistrée avec la photo.
          </Texte>
        )}
      </View>
    </Ecran>
  );
}

/** Le cercle se resserre et devient plein quand l'appareil photo est prêt. */
function Viseur({ pret }: { pret: boolean }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(pret ? 1 : 0, { duration: 450, easing: Easing.out(Easing.cubic) }));
  }, [pret, p]);
  const anime = useAnimatedStyle(() => ({ opacity: 0.4 + 0.6 * p.get(), transform: [{ scale: 1.2 - 0.2 * p.get() }] }));
  return <Animated.View style={[styles.viseur, anime]} />;
}

function Critere({ libelle, ok }: { libelle: string; ok: boolean }) {
  return (
    <View style={styles.critere}>
      <Icone nom={ok ? 'cocheRonde' : 'alerte'} couleur={ok ? Palette.vert : Palette.urgence} />
      <Texte variante="corps">{libelle}</Texte>
      <Texte variante="compactFort" couleur={ok ? Palette.vert : Palette.urgence} style={{ marginLeft: 'auto' }}>
        {ok ? 'Bonne' : 'À améliorer'}
      </Texte>
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.l, paddingTop: Espace.l },
  conseil: { flexDirection: 'row', gap: Espace.s, alignItems: 'center' },
  conseilIcone: {
    width: 48,
    height: 48,
    borderRadius: Rayon.plein,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
  camera: { flex: 1, backgroundColor: '#000' },
  calque: { flex: 1, justifyContent: 'space-between' },
  viseurZone: { alignItems: 'center', gap: Espace.m },
  viseur: {
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 3,
    borderColor: Palette.blanc,
  },
  consigneCamera: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: Espace.m,
    paddingVertical: Espace.xs,
    borderRadius: Rayon.plein,
    overflow: 'hidden',
  },
  declencheurZone: { alignItems: 'center', paddingBottom: Espace.xl },
  declencheur: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: Palette.blanc,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declencheurCoeur: { width: 62, height: 62, borderRadius: 31, backgroundColor: Palette.blanc },
  apercu: { width: '100%', aspectRatio: 1, borderRadius: Rayon.grand, backgroundColor: Palette.surfaceCreuse },
  analyse: { flexDirection: 'row', gap: Espace.s, alignItems: 'center' },
  critere: {
    flexDirection: 'row',
    gap: Espace.s,
    alignItems: 'center',
    paddingVertical: Espace.xs,
    borderBottomWidth: 1,
    borderBottomColor: Palette.ligne,
  },
  conseilReprise: {
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.ambreFond,
  },
});
