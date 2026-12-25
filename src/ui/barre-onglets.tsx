import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { useEtat } from '@/domain/store';

import { BarreFlottante } from './barre-flottante';
import type { NomIcone } from './icone';

const ONGLETS: Record<string, { libelle: string; icone: NomIcone }> = {
  index: { libelle: 'Accueil', icone: 'accueil' },
  demandes: { libelle: 'Demandes', icone: 'liste' },
  messages: { libelle: 'Messages', icone: 'message' },
  profil: { libelle: 'Profil', icone: 'personne' },
};

/** Barre du patient. Le bouton central lance une demande. */
export function BarreOnglets({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { actions } = useEtat();
  return (
    <BarreFlottante
      actif={state.routes[state.index].key}
      onglets={state.routes.map((route, i) => ({
        cle: route.key,
        ...ONGLETS[route.name],
        onPress: () => {
          const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (state.index !== i && !e.defaultPrevented) navigateToTab(route.key);
        },
      }))}
      centre={{
        libelle: 'Faire une demande',
        icone: 'photo',
        onPress: () => {
          actions.nouveauBrouillon();
          router.push('/demande/alerte');
        },
      }}
    />
  );
}
