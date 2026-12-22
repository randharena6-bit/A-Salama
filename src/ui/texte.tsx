import { Text, type TextProps } from 'react-native';

import { Echelle, Palette, type VarianteTexte } from './theme';

type Props = TextProps & {
  variante?: VarianteTexte;
  couleur?: string;
  centre?: boolean;
};

export function Texte({ variante = 'corps', couleur = Palette.encre, centre, style, ...props }: Props) {
  return (
    <Text
      {...props}
      style={[Echelle[variante], { color: couleur }, centre && { textAlign: 'center' }, style]}
    />
  );
}
