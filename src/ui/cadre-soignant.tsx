import { Link, Redirect, router, usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useEtat } from '@/domain/store';
import type { Role } from '@/domain/types';

import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

const ROLES: Record<Role, string> = {
  MEDECIN: 'Médecin',
  SOIGNANT: 'Soignant',
  ADMINISTRATEUR: 'Administrateur',
};

/**
 * Cadre de l'espace soignant : vérifie la session, affiche l'identité,
 * la navigation selon les droits et la déconnexion.
 */
export function CadreSoignant({ children, roles }: { children: ReactNode; roles: Role[] }) {
  const { etat, actions } = useEtat();
  const chemin = usePathname();
  const session = etat.session;

  if (!session) return <Redirect href="/soignant/connexion" />;
  if (!roles.includes(session.role)) {
    return <Redirect href={session.role === 'ADMINISTRATEUR' ? '/soignant/admin' : '/soignant'} />;
  }

  const liens: { href: '/soignant' | '/soignant/admin'; libelle: string; icone: NomIcone }[] =
    session.role === 'ADMINISTRATEUR'
      ? [{ href: '/soignant/admin', libelle: 'Administration', icone: 'equipe' }]
      : [{ href: '/soignant', libelle: 'Dossiers', icone: 'liste' }];

  return (
    <SafeAreaView style={styles.racine} edges={['top', 'bottom']}>
      <View style={styles.entete}>
        <View style={styles.marque}>
          <Texte variante="sousTitre" couleur={Palette.blanc}>
            A-Salama
          </Texte>
          <Texte variante="petit" couleur="rgba(255,255,255,0.75)">
            Espace soignant
          </Texte>
        </View>
        <View style={styles.nav}>
          {liens.map((l) => {
            const actif = chemin === l.href;
            return (
              <Link key={l.href} href={l.href} asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityState={{ selected: actif }}
                  style={[styles.lien, actif && styles.lienActif]}>
                  <Icone nom={l.icone} taille={18} couleur={Palette.blanc} />
                  <Texte variante="compactFort" couleur={Palette.blanc}>
                    {l.libelle}
                  </Texte>
                </Pressable>
              </Link>
            );
          })}
        </View>
        <View style={styles.identite}>
          <View style={{ alignItems: 'flex-end' }}>
            <Texte variante="compactFort" couleur={Palette.blanc} numberOfLines={1}>
              {session.nom}
            </Texte>
            <Texte variante="petit" couleur="rgba(255,255,255,0.75)">
              {session.specialite === 'DERMATOLOGUE'
                ? 'Dermatologue'
                : session.specialite === 'GENERALISTE'
                  ? 'Généraliste'
                  : ROLES[session.role]}
            </Texte>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Se déconnecter"
            onPress={() => {
              actions.deconnecter();
              router.replace('/soignant/connexion');
            }}
            style={styles.deconnexion}>
            <Icone nom="deconnexion" taille={20} couleur={Palette.blanc} />
          </Pressable>
        </View>
      </View>
      <View style={styles.contenu}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  racine: { flex: 1, backgroundColor: Palette.encre },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Espace.m,
    paddingHorizontal: Espace.l,
    paddingVertical: Espace.s,
  },
  marque: { gap: 0 },
  nav: { flexDirection: 'row', gap: Espace.xs, flex: 1 },
  lien: {
    flexDirection: 'row',
    gap: Espace.xs,
    alignItems: 'center',
    paddingHorizontal: Espace.s,
    minHeight: 40,
    borderRadius: Rayon.petit,
  },
  lienActif: { backgroundColor: 'rgba(255,255,255,0.14)' },
  identite: { flexDirection: 'row', alignItems: 'center', gap: Espace.s },
  deconnexion: {
    width: 40,
    height: 40,
    borderRadius: Rayon.petit,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  contenu: { flex: 1, backgroundColor: Palette.papier },
});
