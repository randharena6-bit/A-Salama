import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { Espace, Palette } from './theme';

/** Écran ou liste sans contenu : dit ce qui viendra ici, et propose l'action qui le remplit. */
export function Vide({ icone, titre, texte, children }: { icone: NomIcone; titre: string; texte: string; children?: ReactNode }) {
  return (
    <View style={styles.vide}>
      <View style={styles.icone}>
        <Icone nom={icone} taille={30} couleur={Palette.lagon} />
      </View>
      <Texte variante="sousTitre" centre>
        {titre}
      </Texte>
      <Texte variante="corps" couleur={Palette.encreDouce} centre style={{ maxWidth: 360 }}>
        {texte}
      </Texte>
      {children ? <View style={{ paddingTop: Espace.s }}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  vide: { alignItems: 'center', gap: Espace.xs, paddingVertical: Espace.xxl },
  icone: {
    width: 72,
    height: 72,
    borderRadius: 36,
    marginBottom: Espace.xs,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
