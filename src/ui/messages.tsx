import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { formaterDate } from '@/domain/libelles';
import type { Message } from '@/domain/types';

import { Bouton } from './bouton';
import { Champ } from './formulaire';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

export function FilMessages({
  messages,
  moi,
  vide,
  onEnvoyer,
}: {
  messages: Message[];
  moi: Message['auteur'];
  vide: string;
  onEnvoyer: (contenu: string) => void;
}) {
  const [texte, setTexte] = useState('');
  // Seuls les messages ajoutés après l'ouverture sont animés.
  const [ouvert, setOuvert] = useState(false);
  const envoyer = () => {
    const contenu = texte.trim();
    if (!contenu) return;
    setOuvert(true);
    onEnvoyer(contenu);
    setTexte('');
  };

  return (
    <View style={{ gap: Espace.s }}>
      {messages.length === 0 ? (
        <Texte variante="compact" couleur={Palette.encreDouce}>
          {vide}
        </Texte>
      ) : (
        <View style={{ gap: Espace.xs }} accessibilityLiveRegion="polite">
          {messages.map((m) => {
            const deMoi = m.auteur === moi;
            return (
              <Animated.View
                key={m.id}
                entering={ouvert ? FadeInDown.duration(220) : undefined}
                style={[styles.bulle, deMoi ? styles.bulleMoi : styles.bulleAutre]}>
                <Texte variante="petit" couleur={deMoi ? 'rgba(255,255,255,0.85)' : Palette.encreDouce}>
                  {m.nomAuteur}, {formaterDate(m.date, true)}
                </Texte>
                <Texte variante="corps" couleur={deMoi ? Palette.blanc : Palette.encre}>
                  {m.contenu}
                </Texte>
              </Animated.View>
            );
          })}
        </View>
      )}
      <Champ libelle="Votre message" value={texte} onChangeText={setTexte} multiline maxLength={1000} />
      <Bouton libelle="Envoyer le message" icone="message" variante="secondaire" desactive={!texte.trim()} onPress={envoyer} />
    </View>
  );
}

const styles = StyleSheet.create({
  bulle: { padding: Espace.s, borderRadius: Rayon.moyen, maxWidth: '88%', gap: 2 },
  bulleMoi: { alignSelf: 'flex-end', backgroundColor: Palette.lagon, borderBottomRightRadius: 4 },
  bulleAutre: { alignSelf: 'flex-start', backgroundColor: Palette.surface, borderBottomLeftRadius: 4 },
});
