import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Ressort } from './theme';

const PressableAnime = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Échelle quand le doigt appuie. Plus la surface est grande, plus elle doit rester proche de 1. */
  echelle?: number;
};

/** Surface pressable qui s'enfonce sous le doigt et remonte avec un ressort. */
export function Appui({ style, echelle = 0.97, onPressIn, onPressOut, ...props }: Props) {
  const appui = useSharedValue(0);
  const anime = useAnimatedStyle(() => ({ transform: [{ scale: 1 - appui.get() * (1 - echelle) }] }));
  return (
    <PressableAnime
      {...props}
      onPressIn={(e) => {
        appui.set(withSpring(1, Ressort.geste));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        appui.set(withSpring(0, Ressort.geste));
        onPressOut?.(e);
      }}
      style={[style, anime]}
    />
  );
}
