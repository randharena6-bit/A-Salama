import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { DESTINATIONS, depuis } from '@/domain/libelles';
import { orientationCourante, useEtat } from '@/domain/store';
import type { Dossier } from '@/domain/types';
import { Appui } from '@/ui/appui';
import { Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';
import { Vide } from '@/ui/vide';

const dernier = (d: Dossier) => d.messages[d.messages.length - 1];

export default function Messages() {
  const { etat } = useEtat();
  const fils = etat.dossiers
    .filter((d) => d.estMoi)
    .sort((a, b) => (dernier(b)?.date ?? b.dateCreation).localeCompare(dernier(a)?.date ?? a.dateCreation));

  return (
    <Ecran onglet>
      <View style={{ gap: Espace.l, paddingTop: Espace.m }}>
        <Texte variante="titre" accessibilityRole="header">
          Messages
        </Texte>
        {fils.length === 0 ? (
          <Vide
            icone="message"
            titre="Pas encore de message"
            texte="Après une première demande, vous pourrez écrire ici à l’équipe soignante."
          />
        ) : (
          <View style={styles.liste}>
            {fils.map((d, i) => {
              const m = dernier(d);
              return (
                <Appui
                  key={d.id}
                  echelle={0.985}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: d.id } })}
                  style={[styles.fil, i > 0 && styles.separe]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={styles.haut}>
                      <Texte variante="corpsFort" style={{ flex: 1 }} numberOfLines={1}>
                        {DESTINATIONS[orientationCourante(d).destination].court}, dossier {d.code}
                      </Texte>
                      {m ? (
                        <Texte variante="petit" couleur={Palette.encreDouce}>
                          {depuis(m.date)}
                        </Texte>
                      ) : null}
                    </View>
                    <Texte variante="compact" couleur={Palette.encreDouce} numberOfLines={2}>
                      {m ? `${m.nomAuteur} : ${m.contenu}` : 'Poser une question à l’équipe'}
                    </Texte>
                  </View>
                  <Icone nom="suivant" couleur={Palette.encreFaible} />
                </Appui>
              );
            })}
          </View>
        )}
      </View>
    </Ecran>
  );
}

const styles = StyleSheet.create({
  liste: { backgroundColor: Palette.surface, borderRadius: Rayon.grand, overflow: 'hidden' },
  fil: { flexDirection: 'row', alignItems: 'center', gap: Espace.s, padding: Espace.m, minHeight: 76 },
  separe: { borderTopWidth: 1, borderTopColor: Palette.papier },
  haut: { flexDirection: 'row', alignItems: 'baseline', gap: Espace.xs },
});
