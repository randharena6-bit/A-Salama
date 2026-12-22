import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { QUESTIONS_ALERTE, evaluerAlertes } from '@/domain/alertes';
import { ETAPES_DEMANDE } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function QuestionsAlerte() {
  const { etat, actions } = useEtat();
  const [index, setIndex] = useState(0);
  const question = QUESTIONS_ALERTE[index];
  const reponse = etat.brouillon.reponses[question.code];

  const repondre = (valeur: boolean) => {
    const reponses = { ...etat.brouillon.reponses, [question.code]: valeur };
    actions.majBrouillon({ reponses });
    // Un signe grave mène aux urgences tout de suite, avant toute photo.
    if (evaluerAlertes(reponses)) {
      router.replace('/demande/urgence');
      return;
    }
    if (index < QUESTIONS_ALERTE.length - 1) setIndex(index + 1);
    else router.push('/demande/zone');
  };

  const precedent = () => (index > 0 ? setIndex(index - 1) : router.back());

  return (
    <Ecran
      barre={
        <BarreHaut
          titre="Signes d’alerte"
          etape={{ courante: 1, total: ETAPES_DEMANDE }}
          retour={precedent}
        />
      }
      pied={
        <View style={styles.reponses}>
          <BoutonReponse libelle="Oui" choisi={reponse === true} onPress={() => repondre(true)} />
          <BoutonReponse libelle="Non" choisi={reponse === false} onPress={() => repondre(false)} />
        </View>
      }>
      <View style={styles.corps}>
        <Texte variante="compactFort" couleur={Palette.encreDouce}>
          Question {index + 1} sur {QUESTIONS_ALERTE.length}
        </Texte>
        <Texte variante="titre" accessibilityRole="header" accessibilityLiveRegion="polite">
          {question.question}
        </Texte>
        {question.aide ? (
          <View style={styles.aide}>
            <Icone nom="info" taille={20} couleur={Palette.lagon} />
            <Texte variante="corps" couleur={Palette.encreDouce} style={{ flex: 1 }}>
              {question.aide}
            </Texte>
          </View>
        ) : null}
      </View>
    </Ecran>
  );
}

function BoutonReponse({ libelle, choisi, onPress }: { libelle: string; choisi: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={libelle}
      accessibilityState={{ selected: choisi }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.reponse,
        choisi && styles.reponseChoisie,
        pressed && { transform: [{ scale: 0.98 }], opacity: 0.9 },
      ]}>
      <Texte variante="sousTitre" couleur={choisi ? Palette.blanc : Palette.encre}>
        {libelle}
      </Texte>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.m, paddingTop: Espace.xl },
  aide: {
    flexDirection: 'row',
    gap: Espace.xs,
    padding: Espace.m,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
  },
  reponses: { flexDirection: 'row', gap: Espace.s },
  reponse: {
    flex: 1,
    minHeight: 72,
    borderRadius: Rayon.moyen,
    borderWidth: 2,
    borderColor: Palette.encre,
    backgroundColor: Palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reponseChoisie: { backgroundColor: Palette.encre },
});
