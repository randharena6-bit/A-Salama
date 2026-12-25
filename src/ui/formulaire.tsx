import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeIn, ZoomIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Appui } from './appui';
import { Icone, type NomIcone } from './icone';
import { Texte } from './texte';
import { CibleTactile, Espace, Palette, Polices, Rayon, Ressort } from './theme';

/** Champ de saisie avec libellé visible, aide et message d'erreur. */
export function Champ({
  libelle,
  aide,
  erreur,
  ...props
}: TextInputProps & { libelle: string; aide?: string; erreur?: string }) {
  const [focus, setFocus] = useState(false);
  const [visible, setVisible] = useState(false);
  const secret = props.secureTextEntry;
  return (
    <View style={styles.champ}>
      <Texte variante="compactFort">{libelle}</Texte>
      {aide ? (
        <Texte variante="petit" couleur={Palette.encreDouce}>
          {aide}
        </Texte>
      ) : null}
      <View>
        <TextInput
          {...props}
          secureTextEntry={secret && !visible}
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
            secret && { paddingRight: 56 },
            props.style,
          ]}
        />
        {secret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            onPress={() => setVisible((v) => !v)}
            style={styles.voir}>
            <Icone nom={visible ? 'oeilBarre' : 'oeil'} couleur={Palette.encreDouce} />
          </Pressable>
        ) : null}
      </View>
      {erreur ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.erreur} accessibilityLiveRegion="polite">
          <Icone nom="alerte" taille={16} couleur={Palette.urgence} />
          <Texte variante="petit" couleur={Palette.urgence}>
            {erreur}
          </Texte>
        </Animated.View>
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
        {coche ? (
          <Animated.View entering={ZoomIn.duration(160)}>
            <Icone nom="coche" taille={18} couleur={Palette.blanc} />
          </Animated.View>
        ) : null}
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
          <Appui
            key={o.valeur}
            echelle={0.985}
            accessibilityRole="radio"
            accessibilityState={{ checked: actif }}
            onPress={() => onChange(o.valeur)}
            style={[styles.option, actif && styles.optionActive]}>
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
              {actif ? <Animated.View entering={ZoomIn.duration(160)} style={styles.rondPlein} /> : null}
            </View>
          </Appui>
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
  const [largeur, setLargeur] = useState(0);
  const pas = (largeur - 8) / options.length;
  const cible = 4 + pas * options.findIndex((o) => o.valeur === valeur);
  const x = useSharedValue(0);
  useEffect(() => {
    if (!largeur) return;
    x.set((avant) => (avant === 0 ? cible : withSpring(cible, Ressort.glisse)));
  }, [cible, largeur, x]);
  const pastille = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      style={styles.segments}
      accessibilityRole="tablist"
      accessibilityLabel={libelle}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}>
      {largeur ? <Animated.View style={[styles.pastille, { width: pas }, pastille]} /> : null}
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <Pressable
            key={o.valeur}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            onPress={() => onChange(o.valeur)}
            style={styles.segment}>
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
  },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Rayon.petit + 2,
    paddingHorizontal: Espace.s,
  },
  pastille: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    borderRadius: Rayon.petit + 2,
    backgroundColor: Palette.surface,
  },
  voir: { position: 'absolute', right: 0, bottom: 0, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
});
