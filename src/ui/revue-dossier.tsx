import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { QUESTIONS_ALERTE } from '@/domain/alertes';
import { ANCIENNETES, DELAIS, DESTINATIONS, REGIONS, SYMPTOMES, TYPES_LESION, ZONES, depuis, formaterDate } from '@/domain/libelles';
import { SEUIL_INCERTITUDE } from '@/domain/orientation';
import { orientationCourante, useEtat } from '@/domain/store';
import type { DelaiConseille, Destination, Dossier, NiveauUrgence, Symptomes } from '@/domain/types';

import { AnalyseDetaillee } from './analyse-detaillee';
import { Bouton } from './bouton';
import { ChoixUnique, Champ } from './formulaire';
import { Icone } from './icone';
import { FilMessages } from './messages';
import { Texte } from './texte';
import { Espace, Palette, Rayon } from './theme';

const NIVEAU_DE: Record<Destination, NiveauUrgence> = {
  URGENCES: 'IMMEDIAT',
  DERMATOLOGUE: 'RAPIDE',
  TELEEXPERTISE: 'RAPIDE',
  GENERALISTE: 'FAIBLE',
  RELECTURE_SOIGNANT: 'NON_EVALUE',
};

const pct = (x: number) => `${Math.round(x * 100)} %`;

export function RevueDossier({ dossier }: { dossier: Dossier }) {
  const { etat, actions } = useEtat();
  const o = orientationCourante(dossier);
  const dest = DESTINATIONS[o.destination];
  const enRelecture = dossier.statut === 'EN_RELECTURE';
  const traite = dossier.statut === 'CONFIRME' || dossier.statut === 'CORRIGE' || dossier.statut === 'CLOS';

  useEffect(() => {
    actions.tracer('CONSULTATION', dossier.code);
  }, [dossier.code, actions]);

  return (
    <View style={{ gap: Espace.l }}>
      <View style={styles.entete}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texte variante="titre">{dossier.code}</Texte>
          <Texte variante="compact" couleur={Palette.encreDouce}>
            {dossier.patient.age} ans · reçu {depuis(dossier.dateCreation)}
            {dossier.zone ? ` · ${(dossier.region && REGIONS[dossier.zone][dossier.region]) ?? ZONES[dossier.zone].libelle}` : ''}
          </Texte>
        </View>
        <View style={[styles.etiquette, { backgroundColor: dest.fond }]}>
          <Texte variante="compactFort" couleur={dest.couleur}>
            {dest.court}
          </Texte>
        </View>
      </View>

      <View style={styles.grille}>
        <View style={styles.colonnePhoto}>
          {dossier.photoUri ? (
            <Image source={{ uri: dossier.photoUri }} style={styles.photo} contentFit="cover" accessibilityLabel="Photo envoyée par le patient" />
          ) : (
            <View style={[styles.photo, styles.photoVide]}>
              <Icone nom="photo" taille={32} couleur={Palette.encreFaible} />
              <Texte variante="petit" couleur={Palette.encreDouce} centre>
                {Object.keys(dossier.reponses).length && !dossier.description
                  ? 'Pas de photo : orienté aux urgences avant la photo'
                  : 'Photo de démonstration non disponible'}
              </Texte>
            </View>
          )}
          {dossier.controle ? (
            <View style={styles.bloc}>
              <Texte variante="compactFort">Qualité de la photo</Texte>
              <Mesure libelle="Netteté" valeur={dossier.controle.nettete} />
              <Mesure libelle="Lumière" valeur={dossier.controle.luminosite} />
              <Mesure libelle="Cadrage" valeur={dossier.controle.cadrage} />
            </View>
          ) : null}
        </View>

        <View style={styles.colonneInfos}>
          <View style={[styles.bloc, { borderLeftWidth: 4, borderLeftColor: dest.couleur }]}>
            <Texte variante="petit" couleur={Palette.encreDouce}>
              {o.source === 'REGLE_ALERTE' ? 'Orientation par règle d’alerte' : o.source === 'SOIGNANT' ? 'Orientation corrigée' : 'Orientation proposée'}
            </Texte>
            <Texte variante="sousTitre">{dest.court}, {DELAIS[o.delai].toLowerCase()}</Texte>
            <Texte variante="compact" couleur={Palette.encreDouce}>
              {o.raison}
            </Texte>
          </View>

          <View style={styles.bloc}>
            <Texte variante="compactFort">Signes d’alerte</Texte>
            {QUESTIONS_ALERTE.map((q) => {
              const r = dossier.reponses[q.code];
              return (
                <View key={q.code} style={styles.ligneReponse}>
                  <Texte variante="compact" style={{ flex: 1 }} couleur={Palette.encreDouce}>
                    {q.question}
                  </Texte>
                  <Texte variante="compactFort" couleur={r ? Palette.urgence : r === false ? Palette.encre : Palette.encreFaible}>
                    {r === undefined ? '—' : r ? 'Oui' : 'Non'}
                  </Texte>
                </View>
              );
            })}
          </View>

          {dossier.description ? (
            <View style={styles.bloc}>
              <Texte variante="compactFort">Description du patient</Texte>
              <Texte variante="compact">{TYPES_LESION[dossier.description.type].libelle}</Texte>
              <Texte variante="compact" couleur={Palette.encreDouce}>
                {ANCIENNETES[dossier.description.anciennete]}
                {dossier.description.grainChange ? ' · a changé, saigne ou diffère des autres' : ''}
                {dossier.description.resisteTraitement ? ' · résiste au traitement ou récidive' : ''}
              </Texte>
              {dossier.description.symptomes ? (
                <Texte variante="compact" couleur={Palette.encreDouce}>
                  {(Object.keys(SYMPTOMES) as (keyof Symptomes)[])
                    .filter((s) => dossier.description?.symptomes?.[s])
                    .map((s) => SYMPTOMES[s])
                    .join(' · ') || 'Aucun symptôme coché'}
                </Texte>
              ) : null}
            </View>
          ) : null}

          {dossier.analyse ? (
            <View style={styles.bloc}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Texte variante="compactFort">Analyse des réponses (sans la photo)</Texte>
                <Texte variante="petit" couleur={Palette.encreFaible}>
                  {dossier.analyse.versionModele}
                </Texte>
              </View>
              {dossier.analyse.scores.length === 0 ? (
                <Texte variante="compact" couleur={Palette.encreDouce}>
                  Ce type de problème n’est pas couvert par le modèle : aucune estimation.
                </Texte>
              ) : null}
              {dossier.analyse.detail ? <AnalyseDetaillee detail={dossier.analyse.detail} /> : null}
              {dossier.analyse.detail ? <Texte variante="compactFort">Catégories les plus proches</Texte> : null}
              {dossier.analyse.scores.slice(0, 3).map((s) => (
                <Mesure key={s.categorie} libelle={s.categorie} valeur={s.probabilite} neutre />
              ))}
              <Texte
                variante="petit"
                couleur={dossier.analyse.incertitude > SEUIL_INCERTITUDE ? Palette.urgence : Palette.encreDouce}>
                Incertitude : {pct(dossier.analyse.incertitude)} (seuil de relecture : {pct(SEUIL_INCERTITUDE)}). Ces
                catégories aident au tri, ce ne sont pas des diagnostics.
              </Texte>
            </View>
          ) : null}
        </View>
      </View>

      {traite ? (
        <Historique dossier={dossier} />
      ) : (
        <Decision
          key={`${dossier.id}-${dossier.statut}`}
          dossier={dossier}
          enRelecture={enRelecture}
          onConfirmer={() => actions.reviser(dossier.id, { auteur: etat.session!.nom, decision: 'CONFIRMEE' })}
          onCorriger={(destination, delai, motif) =>
            actions.reviser(
              dossier.id,
              { auteur: etat.session!.nom, decision: 'CORRIGEE', motif },
              { destination, delai, niveau: NIVEAU_DE[destination], raison: motif },
            )
          }
        />
      )}

      {dossier.patientId || dossier.messages.length ? (
        <View style={styles.bloc}>
          <Texte variante="compactFort">Messages avec le patient</Texte>
          <FilMessages
            messages={dossier.messages}
            moi="SOIGNANT"
            vide="Aucun message pour le moment."
            onEnvoyer={(contenu) =>
              actions.envoyerMessage(dossier.id, { auteur: 'SOIGNANT', nomAuteur: etat.session!.nom, contenu })
            }
          />
        </View>
      ) : null}
    </View>
  );
}

function Mesure({ libelle, valeur, neutre }: { libelle: string; valeur: number; neutre?: boolean }) {
  const couleur = neutre ? Palette.lagon : valeur >= 0.6 ? Palette.vert : Palette.urgence;
  return (
    <View style={styles.mesure} accessible accessibilityLabel={`${libelle} : ${pct(valeur)}`}>
      <Texte variante="compact" style={{ width: 150 }} numberOfLines={1}>
        {libelle}
      </Texte>
      <View style={styles.piste}>
        <View style={[styles.remplissage, { width: `${Math.round(valeur * 100)}%`, backgroundColor: couleur }]} />
      </View>
      <Texte variante="compactFort" style={styles.valeur}>
        {pct(valeur)}
      </Texte>
    </View>
  );
}

function Decision({
  dossier,
  enRelecture,
  onConfirmer,
  onCorriger,
}: {
  dossier: Dossier;
  enRelecture: boolean;
  onConfirmer: () => void;
  onCorriger: (d: Destination, delai: DelaiConseille, motif: string) => void;
}) {
  const [corriger, setCorriger] = useState(enRelecture);
  const [destination, setDestination] = useState<Destination>();
  const [delai, setDelai] = useState<DelaiConseille>();
  const [motif, setMotif] = useState('');
  const [erreurMotif, setErreurMotif] = useState<string>();


  const verifierMotif = (v = motif) =>
    v.trim().length < 10 ? 'Expliquez la raison en une phrase (10 caractères minimum). Elle sert à mesurer la qualité du tri.' : undefined;

  const enregistrer = () => {
    const e = verifierMotif();
    setErreurMotif(e);
    if (e || !destination || !delai) return;
    onCorriger(destination, delai, motif.trim());
  };

  if (!corriger) {
    return (
      <View style={styles.decision}>
        <Texte variante="sousTitre">Votre décision</Texte>
        <View style={styles.boutons}>
          <Bouton libelle="Confirmer l’orientation" icone="coche" onPress={onConfirmer} style={{ flex: 1 }} />
          <Bouton libelle="Corriger" icone="correction" variante="secondaire" onPress={() => setCorriger(true)} style={{ flex: 1 }} />
        </View>
        <Texte variante="petit" couleur={Palette.encreDouce}>
          Le patient est prévenu de votre décision.
        </Texte>
      </View>
    );
  }

  return (
    <View style={styles.decision}>
      <Texte variante="sousTitre">{enRelecture ? 'Décider de l’orientation' : 'Corriger l’orientation'}</Texte>
      <Texte variante="compactFort">Destination</Texte>
      <ChoixUnique<Destination>
        libelle="Destination"
        valeur={destination}
        onChange={setDestination}
        options={(['URGENCES', 'DERMATOLOGUE', 'TELEEXPERTISE', 'GENERALISTE'] as Destination[]).map((d) => ({
          valeur: d,
          libelle: DESTINATIONS[d].court,
        }))}
      />
      <Texte variante="compactFort">Délai</Texte>
      <ChoixUnique<DelaiConseille>
        libelle="Délai"
        valeur={delai}
        onChange={setDelai}
        options={(['IMMEDIAT', 'RAPIDE', 'RENDEZ_VOUS_PROGRAMME', 'QUELQUES_JOURS'] as DelaiConseille[]).map((d) => ({
          valeur: d,
          libelle: DELAIS[d],
        }))}
      />
      <Champ
        libelle="Motif"
        aide="Il sera montré au patient comme raison de l’orientation."
        multiline
        value={motif}
        onChangeText={(v) => {
          setMotif(v);
          if (erreurMotif) setErreurMotif(verifierMotif(v));
        }}
        onBlur={() => motif && setErreurMotif(verifierMotif())}
        erreur={erreurMotif}
      />
      <View style={styles.boutons}>
        <Bouton
          libelle={enRelecture ? 'Envoyer l’orientation' : 'Enregistrer la correction'}
          onPress={enregistrer}
          desactive={!destination || !delai}
          style={{ flex: 1 }}
        />
        {!enRelecture ? (
          <Bouton libelle="Annuler" variante="discret" onPress={() => setCorriger(false)} />
        ) : null}
      </View>
    </View>
  );
}

function Historique({ dossier }: { dossier: Dossier }) {
  return (
    <View style={styles.decision}>
      <Texte variante="sousTitre">Décisions</Texte>
      {dossier.revues.map((r) => (
        <View key={r.id} style={styles.ligneHistorique}>
          <Icone nom={r.decision === 'CONFIRMEE' ? 'cocheRonde' : 'correction'} couleur={r.decision === 'CONFIRMEE' ? Palette.vert : Palette.ambre} />
          <View style={{ flex: 1 }}>
            <Texte variante="compactFort">
              {r.decision === 'CONFIRMEE' ? 'Confirmée' : 'Corrigée'} par {r.auteur}
            </Texte>
            <Texte variante="petit" couleur={Palette.encreDouce}>
              {formaterDate(r.date, true)}
              {r.motif ? ` · ${r.motif}` : ''}
            </Texte>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  entete: { flexDirection: 'row', alignItems: 'flex-start', gap: Espace.m },
  etiquette: { paddingHorizontal: Espace.s, paddingVertical: Espace.xxs, borderRadius: Rayon.plein },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: Espace.l },
  colonnePhoto: { flexGrow: 1, flexBasis: 260, gap: Espace.m },
  colonneInfos: { flexGrow: 2, flexBasis: 320, gap: Espace.m },
  photo: { width: '100%', aspectRatio: 1, borderRadius: Rayon.moyen, backgroundColor: Palette.surfaceCreuse },
  photoVide: { alignItems: 'center', justifyContent: 'center', gap: Espace.xs, padding: Espace.l },
  bloc: { backgroundColor: Palette.surface, borderRadius: Rayon.moyen, padding: Espace.m, gap: Espace.xs },
  ligneReponse: {
    flexDirection: 'row',
    gap: Espace.s,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.ligne,
  },
  mesure: { flexDirection: 'row', alignItems: 'center', gap: Espace.s },
  piste: { flex: 1, height: 8, borderRadius: 4, backgroundColor: Palette.surfaceCreuse, overflow: 'hidden' },
  remplissage: { height: '100%', borderRadius: 4 },
  valeur: { width: 48, textAlign: 'right' },
  decision: {
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: Palette.lagon,
  },
  boutons: { flexDirection: 'row', gap: Espace.s, flexWrap: 'wrap' },
  ligneHistorique: { flexDirection: 'row', gap: Espace.s, alignItems: 'flex-start' },
});
