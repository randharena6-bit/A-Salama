import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { lesionCouverte } from '@/domain/analyse';
import { ANCIENNETES, ETAPES_DEMANDE, SYMPTOMES, TYPES_LESION } from '@/domain/libelles';
import { useEtat } from '@/domain/store';
import type { Anciennete, Symptomes, TypeLesion } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { CaseACocher, ChoixUnique } from '@/ui/formulaire';
import { Texte } from '@/ui/texte';
import { Espace } from '@/ui/theme';

type OuiNon = 'OUI' | 'NON';
const OUI_NON = [
  { valeur: 'OUI' as const, libelle: 'Oui' },
  { valeur: 'NON' as const, libelle: 'Non' },
];
const versOuiNon = (b?: boolean): OuiNon | undefined => (b === undefined ? undefined : b ? 'OUI' : 'NON');

const AUCUN_SYMPTOME: Symptomes = {
  demange: false,
  grandit: false,
  douloureux: false,
  aChange: false,
  saigne: false,
  enRelief: false,
};

export default function Description() {
  const { etat, actions } = useEtat();
  const existant = etat.brouillon.description;
  const [type, setType] = useState<TypeLesion | undefined>(existant?.type);
  const [anciennete, setAnciennete] = useState<Anciennete | undefined>(existant?.anciennete);
  const [grainChange, setGrainChange] = useState<OuiNon | undefined>(versOuiNon(existant?.grainChange));
  const [traitement, setTraitement] = useState<OuiNon | undefined>(versOuiNon(existant?.resisteTraitement));
  const [symptomes, setSymptomes] = useState<Symptomes>(existant?.symptomes ?? AUCUN_SYMPTOME);

  const estGrain = type === 'GRAIN_DE_BEAUTE';
  const demanderSymptomes = !!type && !!anciennete && lesionCouverte({ type, anciennete });
  const complet = !!type && !!anciennete && !!traitement && (!estGrain || !!grainChange);

  const continuer = () => {
    if (!complet) return;
    actions.majBrouillon({
      description: {
        type,
        anciennete,
        // Un changement coché dans les symptômes compte aussi pour la règle du grain de beauté.
        grainChange: estGrain
          ? grainChange === 'OUI' || symptomes.aChange || symptomes.saigne || symptomes.grandit
          : undefined,
        resisteTraitement: traitement === 'OUI',
        symptomes: demanderSymptomes ? symptomes : undefined,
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
          <Question anime titre="Ce grain de beauté a-t-il changé, saigne-t-il, ou est-il différent des autres ?">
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

        {demanderSymptomes ? (
          <Question anime titre="Cette marque sur la peau : cochez tout ce qui est vrai">
            <View>
              {(Object.keys(SYMPTOMES) as (keyof Symptomes)[]).map((s) => (
                <CaseACocher key={s} coche={symptomes[s]} onChange={(v) => setSymptomes((e) => ({ ...e, [s]: v }))}>
                  {SYMPTOMES[s]}
                </CaseACocher>
              ))}
            </View>
          </Question>
        ) : null}

        <Question titre="Avez-vous essayé un traitement sans amélioration, ou le problème revient-il ?">
          <ChoixUnique<OuiNon> libelle="Traitement" valeur={traitement} onChange={setTraitement} options={OUI_NON} />
        </Question>
      </View>
    </Ecran>
  );
}

/** `anime` : question révélée par une réponse précédente. */
function Question({ titre, anime, children }: { titre: string; anime?: boolean; children: React.ReactNode }) {
  return (
    <Animated.View entering={anime ? FadeIn.duration(260) : undefined} layout={LinearTransition.duration(240)} style={{ gap: Espace.s }}>
      <Texte variante="sousTitre" accessibilityRole="header">
        {titre}
      </Texte>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Espace.xl, paddingTop: Espace.l },
});
