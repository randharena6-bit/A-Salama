import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ANCIENNETES, ETAPES_DEMANDE, TYPES_LESION } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import type { Anciennete, TypeLesion } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { ChoixUnique } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace } from '@/ui/theme';

type OuiNon = 'OUI' | 'NON';
const OUI_NON = [
  { valeur: 'OUI' as const, libelle: 'Oui' },
  { valeur: 'NON' as const, libelle: 'Non' },
];
const versOuiNon = (b?: boolean): OuiNon | undefined => (b === undefined ? undefined : b ? 'OUI' : 'NON');

export default function Description() {
  const { etat, actions } = useEtat();
  const existant = etat.brouillon.description;
  const [type, setType] = useState<TypeLesion | undefined>(existant?.type);
  const [anciennete, setAnciennete] = useState<Anciennete | undefined>(existant?.anciennete);
  const [grainChange, setGrainChange] = useState<OuiNon | undefined>(versOuiNon(existant?.grainChange));
  const [traitement, setTraitement] = useState<OuiNon | undefined>(versOuiNon(existant?.resisteTraitement));

  const estGrain = type === 'GRAIN_DE_BEAUTE';
  const complet = !!type && !!anciennete && !!traitement && (!estGrain || !!grainChange);

  const continuer = () => {
    if (!complet) return;
    actions.majBrouillon({
      description: {
        type,
        anciennete,
        grainChange: estGrain ? grainChange === 'OUI' : undefined,
        resisteTraitement: traitement === 'OUI',
      },
    });
    router.push('/demande/photo');
  };

  return (
    <Ecran
      barre={<BarreHaut titre="Décrire le problème" etape={{ courante: 3, total: ETAPES_DEMANDE }} />}
      pied={<Bouton libelle="Continuer vers la photo" icone="photo" desactive={!complet} onPress={continuer} />}>
      <View style={styles.corps}>
        <Question titre="À quoi cela ressemble-t-il ?">
          <ChoixUnique<TypeLesion>
            libelle="Aspect"
            valeur={type}
            onChange={setType}
            options={(Object.keys(TYPES_LESION) as TypeLesion[]).map((t) => ({
              valeur: t,
              libelle: TYPES_LESION[t].libelle,
              detail: TYPES_LESION[t].detail,
            }))}
          />
        </Question>

        {estGrain ? (
          <Question titre="Ce grain de beauté a-t-il changé, saigne-t-il, ou est-il différent des autres ?">
            <ChoixUnique<OuiNon> libelle="Changement" valeur={grainChange} onChange={setGrainChange} options={OUI_NON} />
          </Question>
        ) : null}

        <Question titre="Depuis quand ?">
          <ChoixUnique<Anciennete>
            libelle="Ancienneté"
            valeur={anciennete}
            onChange={setAnciennete}
            options={(Object.keys(ANCIENNETES) as Anciennete[]).map((a) => ({ valeur: a, libelle: ANCIENNETES[a] }))}
          />
        </Question>

        <Question titre="Avez-vous essayé un traitement sans amélioration, ou le problème revient-il ?">
          <ChoixUnique<OuiNon> libelle="Traitement" valeur={traitement} onChange={setTraitement} options={OUI_NON} />
        </Question>
      </View>
    </Ecran>
  );
}

function Question({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: Espace.s }}>
      <Texte variante="sousTitre" accessibilityRole="header">
        {titre}
      </Texte>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.xl, paddingTop: Espace.l },
});
