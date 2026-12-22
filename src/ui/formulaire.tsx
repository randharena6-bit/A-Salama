import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { CibleTactile, Espace, Palette, Polices, Rayon } from './theme';

/** Champ de saisie avec libellé visible, aide et message d'erreur. */
export function Champ({
  libelle,
  aide,
  erreur,
  ...props
}: TextInputProps & { libelle: string; aide?: string; erreur?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={styles.champ}>
      <Texte variante="compactFort">{libelle}</Texte>
      {aide ? (
        <Texte variante="petit" couleur={Palette.encreDouce}>
          {aide}
        </Texte>
      ) : null}
      <TextInput
        {...props}
        accessibilityLabel={libelle}
        accessibilityHint={aide}
        placeholderTextColor={Palette.encreFaible}
        onFocus={(e) => {
          setFocus(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocus(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.saisie,
          focus && { borderColor: Palette.lagon },
          !!erreur && { borderColor: Palette.urgence },
          props.multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: Espace.s },
          props.style,
        ]}
      />
      {erreur ? (
        <View style={styles.erreur} accessibilityLiveRegion="polite">
          <Icone nom="alerte" taille={16} couleur={Palette.urgence} />
          <Texte variante="petit" couleur={Palette.urgence}>
            {erreur}
          </Texte>
        </View>
      ) : null}
    </View>
  );
}

/** Case à cocher accessible, toute la ligne est cliquable. */
export function CaseACocher({
  coche,
  onChange,
  children,
  description,
}: {
  coche: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
  description?: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: coche }}
      onPress={() => onChange(!coche)}
      style={({ pressed }) => [styles.case, pressed && { opacity: 0.8 }]}>
      <View style={[styles.carre, coche && styles.carreCoche]}>
        {coche ? <Icone nom="coche" taille={18} couleur={Palette.blanc} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Texte variante="corps">{children}</Texte>
        {description ? (
          <Texte variante="petit" couleur={Palette.encreDouce}>
            {description}
          </Texte>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Liste de choix exclusifs présentée en grandes lignes tactiles. */
export function ChoixUnique<T extends string>({
  options,
  valeur,
  onChange,
  libelle,
}: {
  options: { valeur: T; libelle: string; detail?: string; icone?: NomIcone }[];
  valeur: T | undefined;
  onChange: (v: T) => void;
  libelle: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={libelle} style={{ gap: Espace.xs }}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Pressable
            key={o.valeur}
            accessibilityRole="radio"
            accessibilityState={{ checked: actif }}
            onPress={() => onChange(o.valeur)}
            style={({ pressed }) => [
              styles.option,
              actif && styles.optionActive,
              pressed && { opacity: 0.85 },
            ]}>
            {o.icone ? (
              <Icone nom={o.icone} couleur={actif ? Palette.lagon : Palette.encreDouce} />
            ) : null}
            <View style={{ flex: 1 }}>
              <Texte variante="corpsFort">{o.libelle}</Texte>
              {o.detail ? (
                <Texte variante="petit" couleur={Palette.encreDouce}>
                  {o.detail}
                </Texte>
              ) : null}
            </View>
            <View style={[styles.rond, actif && styles.rondActif]}>
              {actif ? <View style={styles.rondPlein} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Sélecteur segmenté compact (filtres, onglets d'un même écran). */
export function Segments<T extends string>({
  options,
  valeur,
  onChange,
  libelle,
}: {
  options: { valeur: T; libelle: string; compte?: number }[];
  valeur: T;
  onChange: (v: T) => void;
  libelle: string;
}) {
  return (
    <View style={styles.segments} accessibilityRole="tablist" accessibilityLabel={libelle}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Pressable
            key={o.valeur}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            onPress={() => onChange(o.valeur)}
            style={[styles.segment, actif && styles.segmentActif]}>
            <Texte variante="compactFort" couleur={actif ? Palette.encre : Palette.encreDouce}>
              {o.libelle}
              {o.compte !== undefined ? `  ${o.compte}` : ''}
            </Texte>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  champ: { gap: Espace.xxs },
  saisie: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: Palette.ligne,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.surface,
    paddingHorizontal: Espace.m,
    fontFamily: Polices.normal,
    fontSize: 17,
    color: Palette.encre,
    marginTop: Espace.xxs,
  },
  erreur: { flexDirection: 'row', gap: Espace.xxs, alignItems: 'center' },
  case: {
    flexDirection: 'row',
    gap: Espace.s,
    alignItems: 'flex-start',
    paddingVertical: Espace.xs,
    minHeight: 48,
  },
  carre: {
    width: 28,
    height: 28,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Palette.encreDouce,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.surface,
  },
  carreCoche: { backgroundColor: Palette.lagon, borderColor: Palette.lagon },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Espace.s,
    minHeight: CibleTactile,
    paddingHorizontal: Espace.m,
    paddingVertical: Espace.s,
    borderRadius: Rayon.moyen,
    borderWidth: 1.5,
    borderColor: Palette.ligne,
    backgroundColor: Palette.surface,
  },
  optionActive: { borderColor: Palette.lagon, backgroundColor: Palette.lagonClair },
  rond: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Palette.encreFaible,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rondActif: { borderColor: Palette.lagon },
  rondPlein: { width: 12, height: 12, borderRadius: 6, backgroundColor: Palette.lagon },
  segments: {
    flexDirection: 'row',
    backgroundColor: Palette.surfaceCreuse,
    borderRadius: Rayon.moyen,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Rayon.petit + 2,
    paddingHorizontal: Espace.s,
  },
  segmentActif: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.ligne,
  },
});
