import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { useEtat } from '@/domain/store';
import { aTraiter } from '@/domain/tri';
import { Bouton } from '@/ui/bouton';
import { Ecran } from '@/ui/ecran';
import { Segments } from '@/ui/formulaire';
import { LigneDossier } from '@/ui/ligne-dossier';
import { Texte } from '@/ui/texte';
import { Espace } from '@/ui/theme';
import { Vide } from '@/ui/vide';

type Filtre = 'TOUTES' | 'ATTENTE' | 'VERIFIEES';

export default function Demandes() {
  const { etat, actions } = useEtat();
  const [filtre, setFiltre] = useState<Filtre>('TOUTES');
  const miens = etat.dossiers.filter((d) => d.estMoi);
  const attente = miens.filter(aTraiter);
  const verifiees = miens.filter((d) => !aTraiter(d));
  const liste = filtre === 'TOUTES' ? miens : filtre === 'ATTENTE' ? attente : verifiees;

  return (
    <Ecran onglet>
      <View style={{ gap: Espace.l, paddingTop: Espace.m }}>
        <Texte variante="titre" accessibilityRole="header">
          Vos demandes
        </Texte>
        {miens.length === 0 ? (
          <Vide icone="liste" titre="Aucune demande" texte="Vos demandes apparaîtront ici, avec la réponse du médecin.">
            <Bouton
              libelle="Faire une demande"
              icone="photo"
              onPress={() => {
                actions.nouveauBrouillon();
                router.push('/demande/alerte');
              }}
            />
          </Vide>
        ) : (
          <>
            <Segments<Filtre>
              libelle="Filtrer vos demandes"
              valeur={filtre}
              onChange={setFiltre}
              options={[
                { valeur: 'TOUTES', libelle: 'Toutes' },
                { valeur: 'ATTENTE', libelle: 'En attente' },
                { valeur: 'VERIFIEES', libelle: 'Vérifiées' },
              ]}
            />
            <View style={{ gap: Espace.xs }}>
              {liste.map((d) => (
                <Animated.View key={d.id} entering={FadeIn.duration(200)} layout={LinearTransition.duration(220)}>
                  <LigneDossier dossier={d} />
                </Animated.View>
              ))}
              {liste.length === 0 ? (
                <Vide
                  icone="horloge"
                  titre={filtre === 'ATTENTE' ? 'Rien en attente' : 'Pas encore de réponse'}
                  texte={
                    filtre === 'ATTENTE'
                      ? 'Un médecin a vérifié toutes vos demandes.'
                      : 'Une demande passe ici dès qu’un médecin l’a vérifiée.'
                  }
                />
              ) : null}
            </View>
          </>
        )}
      </View>
    </Ecran>
  );
}
