import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useEtat } from '@/domain/store';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { FilMessages } from '@/ui/messages';
import { Texte } from '@/ui/texte';
import { Espace } from '@/ui/theme';

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { etat, actions } = useEtat();
  const dossier = etat.dossiers.find((d) => d.id === id && d.estMoi);

  return (
    <Ecran barre={<BarreHaut titre={dossier ? `Équipe soignante, dossier ${dossier.code}` : 'Messages'} />}>
      <View style={{ paddingTop: Espace.m }}>
        {dossier ? (
          <FilMessages
            messages={dossier.messages}
            moi="PATIENT"
            vide="Une question sur votre orientation ? Écrivez à l’équipe soignante, elle vous répondra ici."
            onEnvoyer={(contenu) =>
              actions.envoyerMessage(dossier.id, { auteur: 'PATIENT', nomAuteur: 'Vous', contenu })
            }
          />
        ) : (
          <Texte variante="corps">Cette demande n’existe plus. Elle a peut-être été supprimée.</Texte>
        )}
      </View>
    </Ecran>
  );
}
