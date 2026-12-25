import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { DESTINATIONS, formaterDate } from '@/domain/libelles';
import { orientationCourante, useEtat } from '@/domain/store';
import type { DemandeRendezVous, Dossier } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { BarreHaut, Ecran } from '@/ui/ecran';
import { ChoixUnique } from '@/ui/formulaire';
import { Icone } from '@/ui/icone';
import { FilMessages } from '@/ui/messages';
import { Texte } from '@/ui/texte';
import { TicketOrientation } from '@/ui/ticket';
import { Espace, Palette, Rayon } from '@/ui/theme';

export default function DossierPatient() {
  const { id, nouveau } = useLocalSearchParams<{ id: string; nouveau?: string }>();
  const { etat, actions } = useEtat();
  const dossier = etat.dossiers.find((d) => d.id === id && d.estMoi);

  if (!dossier) {
    return (
      <Ecran barre={<BarreHaut titre="Demande" />} pied={<Bouton libelle="Revenir à l’accueil" onPress={() => router.replace('/')} />}>
        <View style={styles.section}>
          <Texte variante="titre">Cette demande n’existe plus</Texte>
          <Texte variante="corps" couleur={Palette.encreDouce}>
            Elle a peut-être été supprimée à votre demande.
          </Texte>
        </View>
      </Ecran>
    );
  }

  const o = orientationCourante(dossier);
  const dest = DESTINATIONS[o.destination];
  const urgent = o.destination === 'URGENCES';
  const derniereRevue = dossier.revues[dossier.revues.length - 1];

  return (
    <Ecran
      barre={
        <BarreHaut
          titre={`Demande du ${formaterDate(dossier.dateCreation)}`}
          retour={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      }>
      <View style={{ gap: Espace.l, paddingTop: Espace.s }}>
        {derniereRevue?.decision === 'CORRIGEE' ? (
          <View style={styles.miseAJour} accessibilityLiveRegion="polite">
            <Icone nom="correction" couleur={Palette.ambre} />
            <Texte variante="corps" style={{ flex: 1 }}>
              {derniereRevue.auteur} a mis à jour votre orientation. Suivez la nouvelle consigne ci-dessous.
            </Texte>
          </View>
        ) : null}

        <TicketOrientation orientation={o} code={dossier.code} date={o.date} anime={nouveau === '1'} />

        <View style={styles.section}>
          <Texte variante="sousTitre">Pourquoi</Texte>
          <Texte variante="corps">{o.raison}</Texte>
        </View>

        <View style={styles.section}>
          <Texte variante="sousTitre">Que faire maintenant</Texte>
          <Texte variante="corps">{dest.consigne}</Texte>
        </View>

        <View style={styles.aggravation}>
          <Icone nom="alerte" couleur={Palette.urgence} />
          <Texte variante="corps" style={{ flex: 1 }}>
            Si votre état s’aggrave avant le rendez-vous (fièvre, douleur forte, rougeur qui s’étend), allez aux
            urgences sans attendre.
          </Texte>
        </View>

        <Suivi dossier={dossier} />

        {!urgent ? <RendezVous dossier={dossier} onDemander={(r) => actions.demanderRendezVous(dossier.id, r)} /> : null}

        <View style={styles.section}>
          <Texte variante="sousTitre">Messages avec l’équipe</Texte>
          <FilMessages
            messages={dossier.messages}
            moi="PATIENT"
            vide="Une question sur votre orientation ? Écrivez à l’équipe soignante, elle vous répondra ici."
            onEnvoyer={(contenu) =>
              actions.envoyerMessage(dossier.id, { auteur: 'PATIENT', nomAuteur: 'Vous', contenu })
            }
          />
        </View>
      </View>
    </Ecran>
  );
}

function Suivi({ dossier }: { dossier: Dossier }) {
  const revue = dossier.revues[dossier.revues.length - 1];
  const etapes = [
    { libelle: 'Demande reçue', detail: formaterDate(dossier.dateCreation, true), fait: true },
    {
      libelle: dossier.statut === 'EN_RELECTURE' ? 'Relecture par un soignant' : 'Orientation proposée',
      detail: dossier.statut === 'EN_RELECTURE' ? 'En cours' : formaterDate(dossier.orientations[0].date, true),
      fait: dossier.statut !== 'EN_RELECTURE',
    },
    {
      libelle: revue ? (revue.decision === 'CONFIRMEE' ? 'Confirmée par un médecin' : 'Corrigée par un médecin') : 'Vérification par un médecin',
      detail: revue ? `${revue.auteur}, ${formaterDate(revue.date, true)}` : 'En attente',
      fait: !!revue,
    },
  ];
  return (
    <View style={styles.section}>
      <Texte variante="sousTitre">Suivi</Texte>
      <View>
        {etapes.map((e, i) => (
          <View key={e.libelle} style={styles.etape}>
            <View style={styles.repere}>
              <View style={[styles.point, e.fait ? styles.pointFait : styles.pointAttente]}>
                {e.fait ? <Icone nom="coche" taille={14} couleur={Palette.blanc} /> : null}
              </View>
              {i < etapes.length - 1 ? <View style={[styles.trait, e.fait && { backgroundColor: Palette.lagon }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: Espace.m }}>
              <Texte variante="corpsFort" couleur={e.fait ? Palette.encre : Palette.encreDouce}>
                {e.libelle}
              </Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {e.detail}
              </Texte>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function RendezVous({
  dossier,
  onDemander,
}: {
  dossier: Dossier;
  onDemander: (r: Omit<DemandeRendezVous, 'date' | 'statut'>) => void;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState<DemandeRendezVous['type']>();
  const [moment, setMoment] = useState<DemandeRendezVous['moment']>();

  if (dossier.rendezVous) {
    return (
      <View style={styles.confirmation} accessibilityLiveRegion="polite">
        <Icone nom="calendrier" couleur={Palette.lagon} />
        <View style={{ flex: 1 }}>
          <Texte variante="corpsFort">
            {dossier.rendezVous.type === 'TELECONSULTATION' ? 'Téléconsultation demandée' : 'Rendez-vous demandé'}
          </Texte>
          <Texte variante="compact" couleur={Palette.encreDouce}>
            L’équipe vous propose un créneau par message.
          </Texte>
        </View>
      </View>
    );
  }

  if (!ouvert) {
    return (
      <Bouton
        libelle="Demander un rendez-vous"
        variante="secondaire"
        icone="calendrier"
        onPress={() => setOuvert(true)}
      />
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(220)} style={[styles.section, styles.panneau]}>
      <Texte variante="sousTitre">Demander un rendez-vous</Texte>
      <ChoixUnique<DemandeRendezVous['type']>
        libelle="Type de rendez-vous"
        valeur={type}
        onChange={setType}
        options={[
          { valeur: 'TELECONSULTATION', libelle: 'Par vidéo ou téléphone', icone: 'video' },
          { valeur: 'PRESENTIEL', libelle: 'Au cabinet ou au centre de santé', icone: 'medecin' },
        ]}
      />
      <Texte variante="corpsFort">Quel moment vous arrange ?</Texte>
      <ChoixUnique<DemandeRendezVous['moment']>
        libelle="Moment préféré"
        valeur={moment}
        onChange={setMoment}
        options={[
          { valeur: 'MATIN', libelle: 'Le matin' },
          { valeur: 'APRES_MIDI', libelle: 'L’après-midi' },
          { valeur: 'INDIFFERENT', libelle: 'Peu importe' },
        ]}
      />
      <View style={{ gap: Espace.xs }}>
        <Bouton
          libelle="Envoyer la demande de rendez-vous"
          desactive={!type || !moment}
          onPress={() => type && moment && onDemander({ type, moment })}
        />
        <Bouton libelle="Annuler" variante="discret" onPress={() => setOuvert(false)} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Espace.s },
  miseAJour: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.ambreFond,
    alignItems: 'flex-start',
  },
  aggravation: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    borderLeftWidth: 4,
    borderLeftColor: Palette.urgence,
    backgroundColor: Palette.surface,
    alignItems: 'flex-start',
  },
  etape: { flexDirection: 'row', gap: Espace.s },
  repere: { alignItems: 'center', width: 24 },
  point: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pointFait: { backgroundColor: Palette.lagon },
  pointAttente: { borderWidth: 2, borderColor: Palette.ligne, backgroundColor: Palette.surface },
  trait: { width: 2, flex: 1, backgroundColor: Palette.ligne, marginVertical: 2 },
  confirmation: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.lagonClair,
    alignItems: 'center',
  },
  panneau: { padding: Espace.m, backgroundColor: Palette.surface, borderRadius: Rayon.moyen },
});
