import { StyleSheet, View } from 'react-native';

import { SYMPTOMES } from '@/domain/libelles';
import { SEUIL_INCERTITUDE } from '@/domain/orientation';
import type { DetailAnalyse } from '@/domain/types';

import { Texte } from './texte';
import { Espace, Palette } from './theme';

const SEUIL_HAUT = 1 - SEUIL_INCERTITUDE;
const indice = (x: number) => Math.round(x * 100);
/** Écart d'indice en dessous duquel une réponse est considérée sans effet. */
const EFFET_MIN = 3;

function verdict(s: number) {
  if (s > SEUIL_HAUT) return { libelle: 'Suspicion', couleur: Palette.urgence };
  if (s >= SEUIL_INCERTITUDE) return { libelle: 'Incertain, à relire', couleur: Palette.violet };
  return { libelle: 'Pas de suspicion', couleur: Palette.vert };
}

/** Détail de l'analyse, pour le soignant : suspicion, avis de chaque modèle et poids des réponses. */
export function AnalyseDetaillee({ detail }: { detail: DetailAnalyse }) {
  const v = verdict(detail.suspicion);
  const accord = new Set(detail.parModele.map((m) => verdict(m.suspicion).libelle)).size === 1;
  const effet = (i: DetailAnalyse['influences'][number]) => indice(i.suspicionSiInverse) - indice(detail.suspicion);
  const presents = detail.influences.filter((i) => i.present && Math.abs(effet(i)) >= EFFET_MIN);
  const aVerifier = detail.influences.filter(
    (i) => !i.present && verdict(i.suspicionSiInverse).libelle !== v.libelle && effet(i) > 0,
  );

  return (
    <View style={{ gap: Espace.s }}>
      <View style={{ gap: 2 }}>
        <Texte variante="corpsFort" couleur={v.couleur}>
          {v.libelle} · indice {indice(detail.suspicion)} sur 100
        </Texte>
        <Texte variante="petit" couleur={Palette.encreDouce}>
          Relecture dès {indice(SEUIL_INCERTITUDE)}, suspicion au-delà de {indice(SEUIL_HAUT)}. Cet indice n’est pas une
          probabilité de cancer.
        </Texte>
      </View>

      <View style={{ gap: 2 }}>
        <Texte variante="compactFort">
          {accord ? 'Les deux modèles sont d’accord' : 'Les deux modèles divergent : le plus prudent est retenu'}
        </Texte>
        {detail.parModele.map((m) => (
          <Ligne key={m.nom} libelle={m.nom} valeur={`${indice(m.suspicion)} · ${verdict(m.suspicion).libelle}`} />
        ))}
      </View>

      {presents.length ? (
        <View style={{ gap: 2 }}>
          <Texte variante="compactFort">Réponses qui ont compté</Texte>
          {presents.map((i) => (
            <Ligne
              key={i.symptome}
              libelle={SYMPTOMES[i.symptome]}
              valeur={effet(i) < 0 ? `augmente de ${-effet(i)}` : `diminue de ${effet(i)}`}
            />
          ))}
        </View>
      ) : null}

      {aVerifier.length ? (
        <View style={{ gap: 2 }}>
          <Texte variante="compactFort">À vérifier avec le patient</Texte>
          <Texte variante="petit" couleur={Palette.encreDouce}>
            Non coché. Si c’était vrai, le résultat changerait :
          </Texte>
          {aVerifier.map((i) => (
            <Ligne
              key={i.symptome}
              libelle={SYMPTOMES[i.symptome]}
              valeur={`${indice(i.suspicionSiInverse)} · ${verdict(i.suspicionSiInverse).libelle}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Ligne({ libelle, valeur }: { libelle: string; valeur: string }) {
  return (
    <View style={styles.ligne} accessible accessibilityLabel={`${libelle} : ${valeur}`}>
      <Texte variante="compact" couleur={Palette.encreDouce} style={{ flex: 1 }}>
        {libelle}
      </Texte>
      <Texte variante="compactFort">{valeur}</Texte>
    </View>
  );
}

const styles = StyleSheet.create({
  ligne: { flexDirection: 'row', gap: Espace.s, justifyContent: 'space-between' },
});
