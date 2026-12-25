import { Redirect, router, usePathname, useLocalSearchParams, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fonction } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import { aTraiter, estVisible, trierParUrgence } from '@/domain/tri';
import type { Role } from '@/domain/types';

import { BarreFlottante } from './barre-flottante';
import { Icone, type NomIcone } from './icone';
import { Lentille } from './lentille';
import { Texte } from './texte';
import { Espace, HauteurOnglets, Palette, Rayon, Ressort } from './theme';

export type OngletAdmin = 'COMPTES' | 'ANNUAIRE' | 'QUALITE' | 'JOURNAL';
type Lien = { cle: string; href: Href; libelle: string; icone: NomIcone; compte?: number };

const lienAdmin = (onglet: OngletAdmin, libelle: string, icone: NomIcone): Lien => ({
  cle: onglet,
  href: { pathname: '/soignant/admin', params: { onglet } },
  libelle,
  icone,
});
const LIENS_ADMIN = [
  lienAdmin('COMPTES', 'Comptes', 'equipe'),
  lienAdmin('ANNUAIRE', 'Annuaire', 'annuaire'),
  lienAdmin('QUALITE', 'Qualité', 'graphique'),
  lienAdmin('JOURNAL', 'Journal', 'journal'),
];
const PROFIL: Lien = { cle: 'PROFIL', href: '/soignant/profil', libelle: 'Profil', icone: 'personne' };

const LARGEUR_BUREAU = 960;

/** Marge sous le contenu : sur téléphone, elle laisse la place de la barre flottante. */
export function useMargeBas() {
  const { width } = useWindowDimensions();
  return width >= LARGEUR_BUREAU ? Espace.xxl : HauteurOnglets + Espace.xl;
}

/**
 * Cadre de l'espace soignant : vérifie la session et affiche la navigation selon les droits.
 * Menu latéral sur grand écran, barre flottante sur téléphone.
 */
export function CadreSoignant({ children, roles }: { children: ReactNode; roles: Role[] }) {
  const { etat } = useEtat();
  const chemin = usePathname();
  const { onglet } = useLocalSearchParams<{ onglet?: OngletAdmin }>();
  const { width } = useWindowDimensions();
  const session = etat.session;

  if (!session) return <Redirect href="/soignant/connexion" />;
  if (!roles.includes(session.role)) {
    return <Redirect href={session.role === 'ADMINISTRATEUR' ? '/soignant/admin' : '/soignant'} />;
  }

  const large = width >= LARGEUR_BUREAU;
  const enAttente =
    session.role === 'ADMINISTRATEUR'
      ? []
      : etat.dossiers.filter((d) => aTraiter(d) && estVisible(d, session)).sort(trierParUrgence);
  const urgent = enAttente[0];
  const liens: Lien[] =
    session.role === 'ADMINISTRATEUR'
      ? [...LIENS_ADMIN, PROFIL]
      : [
          {
            cle: 'DOSSIERS',
            href: '/soignant',
            libelle: 'Dossiers',
            icone: 'liste',
            compte: enAttente.length,
          },
          PROFIL,
        ];
  const actif = chemin === '/soignant/profil' ? 'PROFIL' : chemin === '/soignant/admin' ? (onglet ?? 'COMPTES') : 'DOSSIERS';
  const aller = (l: Lien) => {
    if (l.cle !== actif || chemin.startsWith('/soignant/dossier')) router.replace(l.href);
  };

  if (large) {
    return (
      <View style={[styles.racine, { flexDirection: 'row' }]}>
        <StatusBar style="light" />
        <SafeAreaView style={styles.lateral} edges={['top', 'bottom', 'left']}>
          <View style={styles.marque}>
            <Lentille taille={44} />
            <View>
              <Texte variante="sousTitre" couleur={Palette.blanc}>
                A-Salama
              </Texte>
              <Texte variante="petit" couleur={Palette.halo}>
                Espace soignant
              </Texte>
            </View>
          </View>
          <MenuLateral liens={liens} actif={actif} onAller={aller} />
          <View style={{ marginTop: 'auto', paddingHorizontal: Espace.s }}>
            <Texte variante="compactFort" couleur={Palette.blanc} numberOfLines={1}>
              {session.nom}
            </Texte>
            <Texte variante="petit" couleur={Palette.halo}>
              {fonction(session)}
            </Texte>
          </View>
        </SafeAreaView>
        <View style={styles.contenu}>{children}</View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.telephone} edges={['top']}>
      <StatusBar style="dark" />
      <View style={styles.entete}>
        <View style={styles.initiale}>
          <Texte variante="corpsFort" couleur={Palette.halo} maxFontSizeMultiplier={1.2}>
            {session.nom.replace(/^Dr\s+/, '').charAt(0).toUpperCase()}
          </Texte>
        </View>
        <View style={{ flex: 1 }}>
          <Texte variante="corpsFort" numberOfLines={1}>
            {session.nom}
          </Texte>
          <Texte variante="petit" couleur={Palette.encreDouce}>
            {fonction(session)}
          </Texte>
        </View>
      </View>
      <View style={styles.contenu}>{children}</View>
      <BarreFlottante
        actif={actif}
        onglets={liens.map((l) => ({ ...l, onPress: () => aller(l) }))}
        centre={
          urgent && !chemin.endsWith(`/${urgent.id}`)
            ? {
                libelle: 'Ouvrir le dossier le plus urgent',
                icone: 'medecin',
                onPress: () => {
                  const cible: Href = { pathname: '/soignant/dossier/[id]', params: { id: urgent.id } };
                  if (chemin.startsWith('/soignant/dossier')) router.replace(cible);
                  else router.push(cible);
                },
              }
            : undefined
        }
      />
    </SafeAreaView>
  );
}

const HAUTEUR_LIEN = 52;

function MenuLateral({ liens, actif, onAller }: { liens: Lien[]; actif: string; onAller: (l: Lien) => void }) {
  const cible = HAUTEUR_LIEN * liens.findIndex((l) => l.cle === actif);
  const y = useSharedValue(cible);
  useEffect(() => {
    y.set(withSpring(cible, Ressort.glisse));
  }, [cible, y]);
  const repere = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  return (
    <View accessibilityRole="tablist">
      <Animated.View style={[styles.repere, repere]}>
        <View style={styles.repereFond} />
      </Animated.View>
      {liens.map((l) => {
        const choisi = l.cle === actif;
        const couleur = choisi ? Palette.blanc : Palette.halo;
        return (
          <Pressable
            key={l.cle}
            accessibilityRole="tab"
            accessibilityState={{ selected: choisi }}
            accessibilityLabel={l.compte ? `${l.libelle}, ${l.compte} à traiter` : l.libelle}
            onPress={() => onAller(l)}
            style={styles.lienLateral}>
            <Icone nom={l.icone} taille={22} couleur={couleur} />
            <Texte variante="compactFort" couleur={couleur} numberOfLines={1}>
              {l.libelle}
            </Texte>
            {l.compte ? (
              <Texte variante="compactFort" couleur={Palette.halo} style={{ marginLeft: 'auto' }}>
                {l.compte}
              </Texte>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: Palette.nuit },
  lateral: { width: 232, paddingHorizontal: Espace.s, paddingVertical: Espace.l },
  marque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.s,
    paddingHorizontal: Espace.xs,
    paddingTop: Espace.l,
    paddingBottom: Espace.xl,
  },
  telephone: { flex: 1, backgroundColor: Palette.papier },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Espace.s, paddingHorizontal: Espace.m, paddingVertical: Espace.s },
  initiale: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.nuit,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contenu: { flex: 1, backgroundColor: Palette.papier },
  repere: { position: 'absolute', top: 0, left: 0, padding: 4, height: HAUTEUR_LIEN, width: '100%' },
  repereFond: { flex: 1, borderRadius: Rayon.moyen, backgroundColor: Palette.nuitClaire },
  lienLateral: { height: HAUTEUR_LIEN, flexDirection: 'row', alignItems: 'center', gap: Espace.s, paddingHorizontal: Espace.m },
});
