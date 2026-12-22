import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { DELAIS, DESTINATIONS, formaterDate } from '@/domain/libelles';
import type { Orientation } from '@/domain/types';

import { Icone } from './icone';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

/**
 * Fiche d'orientation : l'élément que le patient garde et montre au médecin.
 * La couleur est celle de la destination, partout dans l'application.
 */
export function TicketOrientation({
  orientation,
  code,
  date,
  anime,
}: {
  orientation: Orientation;
  code: string;
  date: string;
  anime?: boolean;
}) {
  const dest = DESTINATIONS[orientation.destination];
  return (
    <Animated.View
      entering={anime ? FadeInDown.duration(520).springify().damping(18) : undefined}
      style={[styles.ticket, { backgroundColor: dest.couleur }]}
      accessible
      accessibilityLabel={`Votre orientation : ${dest.titre}. Délai : ${DELAIS[orientation.delai]}. Code du dossier ${code}.`}>
      <View style={styles.haut}>
        <View style={styles.ligneIcone}>
          <Icone nom={dest.icone} couleur={Palette.blanc} taille={20} />
          <Texte variante="compactFort" couleur={Palette.blanc}>
            Votre orientation
          </Texte>
        </View>
        <Texte variante="affiche" couleur={Palette.blanc} style={styles.destination}>
          {dest.titre}
        </Texte>
        <View style={styles.delai}>
          <Icone nom="horloge" couleur={dest.couleur} taille={20} />
          <Texte variante="corpsFort" couleur={dest.couleur}>
            {DELAIS[orientation.delai]}
          </Texte>
        </View>
      </View>

      <View style={styles.perforation} importantForAccessibility="no-hide-descendants">
        <View style={[styles.encoche, styles.encocheGauche]} />
        <View style={styles.pointilles} />
        <View style={[styles.encoche, styles.encocheDroite]} />
      </View>

      <View style={styles.bas}>
        <View>
          <Texte variante="petit" couleur="rgba(255,255,255,0.85)">
            Dossier
          </Texte>
          <Texte variante="sousTitre" couleur={Palette.blanc} style={styles.code}>
            {code}
          </Texte>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Texte variante="petit" couleur="rgba(255,255,255,0.85)">
            Émise le
          </Texte>
          <Texte variante="compactFort" couleur={Palette.blanc}>
            {formaterDate(date)}
          </Texte>
        </View>
      </View>
      <Texte variante="petit" couleur="rgba(255,255,255,0.9)" style={styles.montrer}>
        Montrez cette fiche au médecin que vous consultez.
      </Texte>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ticket: { borderRadius: Rayon.grand, overflow: 'hidden' },
  haut: { padding: Espace.l, paddingBottom: Espace.m, gap: Espace.s },
  ligneIcone: { flexDirection: 'row', alignItems: 'center', gap: Espace.xs },
  destination: { marginTop: Espace.xs },
  delai: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.xs,
    alignSelf: 'flex-start',
    backgroundColor: Palette.blanc,
    paddingHorizontal: Espace.m,
    paddingVertical: Espace.xs,
    borderRadius: Rayon.plein,
    marginTop: Espace.xs,
  },
  perforation: { height: 24, justifyContent: 'center' },
  pointilles: {
    marginHorizontal: Espace.l,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.5)',
  },
  encoche: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.papier,
    top: 0,
  },
  encocheGauche: { left: -12 },
  encocheDroite: { right: -12 },
  bas: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: Espace.l,
    paddingTop: Espace.s,
  },
  code: { letterSpacing: 1 },
  montrer: { paddingHorizontal: Espace.l, paddingTop: Espace.s, paddingBottom: Espace.l },
});
