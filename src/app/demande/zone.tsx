import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ETAPES_DEMANDE, ZONES } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import type { ZoneCorps } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { ChoixUnique } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function Zone() {
  const { etat, actions } = useEtat();
  const zone = etat.brouillon.zone;

  return (
    <Ecran
      barre={<BarreHaut titre="Où est le problème ?" etape={{ courante: 2, total: ETAPES_DEMANDE }} />}
      pied={<Bouton libelle="Continuer" desactive={!zone} onPress={() => router.push('/demande/description')} />}>
      <View style={styles.corps}>
        <Texte variante="titre" accessibilityRole="header">
          Sur quelle partie du corps ?
        </Texte>
        <ChoixUnique<ZoneCorps>
          libelle="Partie du corps"
          valeur={zone}
          onChange={(z) => actions.majBrouillon({ zone: z })}
          options={(Object.keys(ZONES) as ZoneCorps[]).map((z) => ({
            valeur: z,
            libelle: ZONES[z].libelle,
            detail: ZONES[z].detail,
          }))}
        />
        <View style={styles.exclus}>
          <Texte variante="compactFort">Pour les yeux, la bouche, les parties intimes ou une plaie ancienne</Texte>
          <Texte variante="compact" couleur={Palette.encreDouce}>
            A-Salama ne peut pas encore vous orienter. Consultez directement un médecin ou un centre de
            santé.
          </Texte>
        </View>
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.l, paddingTop: Espace.l },
  exclus: {
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Palette.ligne,
    gap: Espace.xxs,
  },
});
