import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { depuis, formaterDate } from '@/domain/libelles';
import { atteint, calculerQualite, type Indicateur } from '@/domain/qualite';
import { nouvelId, useEtat } from '@/domain/store';
import type { Compte, Role } from '@/domain/types';
import { Bouton } from '@/ui/bouton';
import { CadreSoignant } from '@/ui/cadre-soignant';
import { ChoixUnique, Champ, Segments } from '@/ui/formulaire';
import { Icone } from '@/ui/icone';
import { Texte } from '@/ui/texte';
import { Espace, Palette, Rayon } from '@/ui/theme';

type Onglet = 'COMPTES' | 'ANNUAIRE' | 'QUALITE' | 'JOURNAL';

export default function Administration() {
  return (
    <CadreSoignant roles={['ADMINISTRATEUR']}>
      <Contenu />
    </CadreSoignant>
  );
}

function Contenu() {
  const [onglet, setOnglet] = useState<Onglet>('COMPTES');
  return (
    <ScrollView contentContainerStyle={styles.corps}>
      <View style={styles.colonne}>
        <Texte variante="titre">Administration</Texte>
        <Segments<Onglet>
          libelle="Rubriques d’administration"
          valeur={onglet}
          onChange={setOnglet}
          options={[
            { valeur: 'COMPTES', libelle: 'Comptes' },
            { valeur: 'ANNUAIRE', libelle: 'Annuaire' },
            { valeur: 'QUALITE', libelle: 'Qualité' },
            { valeur: 'JOURNAL', libelle: 'Journal' },
          ]}
        />
        {onglet === 'COMPTES' ? <Comptes /> : null}
        {onglet === 'ANNUAIRE' ? <Annuaire /> : null}
        {onglet === 'QUALITE' ? <Qualite /> : null}
        {onglet === 'JOURNAL' ? <JournalAudit /> : null}
      </View>
    </ScrollView>
  );
}

const ROLES: Record<Role, string> = { MEDECIN: 'Médecin', SOIGNANT: 'Soignant', ADMINISTRATEUR: 'Administrateur' };

function Comptes() {
  const { etat, actions } = useEtat();
  const [ajout, setAjout] = useState(false);
  const sans2FA = etat.comptes.filter((c) => c.actif && !c.doubleAuth).length;

  return (
    <View style={{ gap: Espace.m }}>
      <View style={styles.enteteSection}>
        <Texte variante="compact" couleur={Palette.encreDouce} style={{ flex: 1 }}>
          {etat.comptes.length} comptes. La double authentification est obligatoire pour accéder aux dossiers.
        </Texte>
        {!ajout ? <Bouton compact libelle="Ajouter un compte" icone="plus" onPress={() => setAjout(true)} /> : null}
      </View>
      {sans2FA ? (
        <View style={styles.alerte}>
          <Icone nom="alerte" couleur={Palette.ambre} />
          <Texte variante="compact" style={{ flex: 1 }}>
            {sans2FA} compte actif sans double authentification. Demandez à la personne de l’activer, ou désactivez le compte.
          </Texte>
        </View>
      ) : null}
      {ajout ? <NouveauCompte onFermer={() => setAjout(false)} /> : null}
      <View style={styles.tableau}>
        {etat.comptes.map((c) => (
          <View key={c.id} style={[styles.ligne, !c.actif && { opacity: 0.6 }]}>
            <View style={{ flex: 2, minWidth: 180 }}>
              <Texte variante="compactFort">{c.nom}</Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {c.email}
              </Texte>
            </View>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Texte variante="compact">
                {c.specialite === 'DERMATOLOGUE' ? 'Dermatologue' : c.specialite === 'GENERALISTE' ? 'Généraliste' : ROLES[c.role]}
              </Texte>
              <Texte variante="petit" couleur={c.doubleAuth ? Palette.vert : Palette.ambre}>
                {c.doubleAuth ? 'Double authentification active' : 'Sans double authentification'}
              </Texte>
            </View>
            <View style={styles.interrupteur}>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {c.actif ? 'Actif' : 'Désactivé'}
              </Texte>
              <Switch
                value={c.actif}
                disabled={c.id === etat.session?.id}
                onValueChange={(v) => actions.enregistrerCompte({ ...c, actif: v })}
                trackColor={{ true: Palette.lagon, false: Palette.ligne }}
                thumbColor={Palette.blanc}
                accessibilityLabel={`Compte de ${c.nom} actif`}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function NouveauCompte({ onFermer }: { onFermer: () => void }) {
  const { etat, actions } = useEtat();
  const [nom, setNom] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'DERMATOLOGUE' | 'GENERALISTE' | 'SOIGNANT' | 'ADMINISTRATEUR'>();
  const [etablissement, setEtablissement] = useState('');
  const [erreurs, setErreurs] = useState<Record<string, string | undefined>>({});

  const valider = () => {
    const e: Record<string, string | undefined> = {
      nom: nom.trim() ? undefined : 'Indiquez le nom complet.',
      email: !/^\S+@\S+\.\S+$/.test(email.trim())
        ? 'Indiquez une adresse e-mail valide, par exemple nom@hopital.mg.'
        : etat.comptes.some((c) => c.email === email.trim().toLowerCase())
          ? 'Un compte utilise déjà cette adresse.'
          : undefined,
      etablissement: etablissement.trim() ? undefined : 'Indiquez l’établissement.',
    };
    setErreurs(e);
    if (Object.values(e).some(Boolean) || !role) return;
    const compte: Compte = {
      id: nouvelId('c'),
      nom: nom.trim(),
      email: email.trim().toLowerCase(),
      role: role === 'DERMATOLOGUE' || role === 'GENERALISTE' ? 'MEDECIN' : role,
      specialite: role === 'DERMATOLOGUE' || role === 'GENERALISTE' ? role : undefined,
      etablissement: etablissement.trim(),
      doubleAuth: false,
      actif: true,
      disponible: role === 'DERMATOLOGUE' || role === 'GENERALISTE',
    };
    actions.enregistrerCompte(compte);
    onFermer();
  };

  return (
    <View style={styles.formulaire}>
      <Texte variante="sousTitre">Nouveau compte</Texte>
      <Champ libelle="Nom complet" value={nom} onChangeText={setNom} erreur={erreurs.nom} />
      <Champ libelle="Adresse e-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} erreur={erreurs.email} />
      <Champ libelle="Établissement" value={etablissement} onChangeText={setEtablissement} erreur={erreurs.etablissement} />
      <Texte variante="compactFort">Rôle</Texte>
      <ChoixUnique
        libelle="Rôle"
        valeur={role}
        onChange={setRole}
        options={[
          { valeur: 'DERMATOLOGUE', libelle: 'Dermatologue', detail: 'Voit les dossiers orientés en dermatologie' },
          { valeur: 'GENERALISTE', libelle: 'Généraliste', detail: 'Voit les dossiers orientés en médecine générale' },
          { valeur: 'SOIGNANT', libelle: 'Soignant', detail: 'Relit les dossiers incertains' },
          { valeur: 'ADMINISTRATEUR', libelle: 'Administrateur', detail: 'Gère les comptes, sans accès aux dossiers' },
        ]}
      />
      <Texte variante="petit" couleur={Palette.encreDouce}>
        La personne reçoit un e-mail pour choisir son mot de passe et activer la double authentification.
      </Texte>
      <View style={{ flexDirection: 'row', gap: Espace.s, flexWrap: 'wrap' }}>
        <Bouton libelle="Créer le compte" onPress={valider} desactive={!role} />
        <Bouton libelle="Annuler" variante="discret" onPress={onFermer} />
      </View>
    </View>
  );
}

function Annuaire() {
  const { etat, actions } = useEtat();
  const medecins = etat.comptes.filter((c) => c.role === 'MEDECIN');
  const dermatoDispo = medecins.some((c) => c.specialite === 'DERMATOLOGUE' && c.actif && c.disponible);

  return (
    <View style={{ gap: Espace.m }}>
      <Texte variante="compact" couleur={Palette.encreDouce}>
        Les médecins disponibles reçoivent les dossiers de leur spécialité.
      </Texte>
      {!dermatoDispo ? (
        <View style={styles.alerte}>
          <Icone nom="alerte" couleur={Palette.ambre} />
          <Texte variante="compact" style={{ flex: 1 }}>
            Aucun dermatologue disponible : les nouveaux dossiers partent en téléexpertise.
          </Texte>
        </View>
      ) : null}
      <View style={styles.tableau}>
        {medecins.map((c) => (
          <View key={c.id} style={styles.ligne}>
            <View style={{ flex: 2, minWidth: 180 }}>
              <Texte variante="compactFort">{c.nom}</Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {c.etablissement}
              </Texte>
            </View>
            <Texte variante="compact" style={{ flex: 1, minWidth: 120 }}>
              {c.specialite === 'DERMATOLOGUE' ? 'Dermatologue' : 'Généraliste'}
            </Texte>
            <View style={styles.interrupteur}>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {!c.actif ? 'Compte désactivé' : c.disponible ? 'Disponible' : 'Indisponible'}
              </Texte>
              <Switch
                value={c.disponible && c.actif}
                disabled={!c.actif}
                onValueChange={(v) => actions.enregistrerCompte({ ...c, disponible: v })}
                trackColor={{ true: Palette.lagon, false: Palette.ligne }}
                thumbColor={Palette.blanc}
                accessibilityLabel={`${c.nom} disponible`}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function Qualite() {
  const { etat } = useEtat();
  const q = useMemo(() => calculerQualite(etat.dossiers), [etat.dossiers]);

  return (
    <View style={{ gap: Espace.m }}>
      <Texte variante="compact" couleur={Palette.encreDouce}>
        Calculé sur {q.nbRevus} dossiers revus par un médecin. Les seuils sont ceux proposés par le cahier des
        charges, à confirmer avec le comité médical.
      </Texte>
      <View style={styles.grilleIndicateurs}>
        {q.indicateurs.map((i) => (
          <CarteIndicateur key={i.code} indicateur={i} />
        ))}
      </View>

      <View style={styles.formulaire}>
        <Texte variante="sousTitre">Accord par couleur de peau</Texte>
        <Texte variante="petit" couleur={Palette.encreDouce}>
          Phototypes de Fitzpatrick, du plus clair (I) au plus foncé (VI).
        </Texte>
        {q.parPeau.map((g) => (
          <View key={g.phototype} style={styles.barreLigne} accessible accessibilityLabel={`Phototype ${g.phototype} : ${g.accord === null ? 'pas de données' : `${Math.round(g.accord)} % d’accord`}, ${g.total} dossiers`}>
            <Texte variante="compactFort" style={{ width: 64 }}>
              {g.phototype}
            </Texte>
            <View style={styles.piste}>
              <View style={[styles.remplissage, { width: `${g.accord ?? 0}%` }]} />
              <View style={[styles.repere, { left: '80%' }]} />
            </View>
            <Texte variante="compactFort" style={{ width: 56, textAlign: 'right' }}>
              {g.accord === null ? '—' : `${Math.round(g.accord)} %`}
            </Texte>
            <Texte variante="petit" couleur={Palette.encreDouce} style={{ width: 64 }}>
              {g.total} dossiers
            </Texte>
          </View>
        ))}
        <Texte variante="petit" couleur={Palette.encreDouce}>
          Le trait vertical marque le seuil de 80 % d’accord.
        </Texte>
      </View>

      <View style={styles.formulaire}>
        <Texte variante="sousTitre">Fausses alertes</Texte>
        <Texte variante="corps">
          {q.faussesAlertes.nombre} orientations aux urgences sur {q.faussesAlertes.total} ont été jugées non urgentes
          par un médecin.
        </Texte>
        <Texte variante="petit" couleur={Palette.encreDouce}>
          Si ce nombre augmente, le comité médical revoit les règles d’alerte.
        </Texte>
      </View>
    </View>
  );
}

function CarteIndicateur({ indicateur: i }: { indicateur: Indicateur }) {
  const ok = atteint(i);
  const couleur = ok === null ? Palette.encreDouce : ok ? Palette.vert : Palette.urgence;
  const valeur = i.valeur === null ? '—' : `${Math.round(i.valeur)}${i.unite === '%' ? ' %' : ' pts'}`;
  return (
    <View style={styles.indicateur}>
      <Texte variante="compactFort">{i.libelle}</Texte>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Espace.xs }}>
        <Texte variante="titre" couleur={couleur}>
          {valeur}
        </Texte>
        <Texte variante="petit" couleur={Palette.encreDouce}>
          seuil {i.sens === 'MIN' ? '≥' : '≤'} {i.cible}
          {i.unite === '%' ? ' %' : ' pts'}
        </Texte>
      </View>
      <View style={[styles.statut, { backgroundColor: ok === null ? Palette.surfaceCreuse : ok ? Palette.vertFond : Palette.urgenceFond }]}>
        <Texte variante="petit" couleur={couleur}>
          {ok === null ? 'Pas assez de données' : ok ? 'Seuil atteint' : 'Seuil non atteint'}
        </Texte>
      </View>
      <Texte variante="petit" couleur={Palette.encreDouce}>
        {i.detail}
      </Texte>
    </View>
  );
}

function JournalAudit() {
  const { etat } = useEtat();
  return (
    <View style={{ gap: Espace.m }}>
      <Texte variante="compact" couleur={Palette.encreDouce}>
        Chaque consultation et chaque modification d’un dossier est enregistrée.
      </Texte>
      <View style={styles.tableau}>
        {etat.journal.slice(0, 50).map((j) => (
          <View key={j.id} style={styles.ligne}>
            <Icone nom={j.action === 'CONSULTATION' ? 'oeil' : 'correction'} taille={18} couleur={Palette.encreDouce} />
            <View style={{ flex: 1 }}>
              <Texte variante="compact">
                {j.acteur} {j.action === 'CONSULTATION' ? 'a consulté' : 'a modifié'} le dossier {j.dossier}
              </Texte>
              <Texte variante="petit" couleur={Palette.encreDouce}>
                {formaterDate(j.date, true)}, {depuis(j.date)}
              </Texte>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { padding: Espace.l, paddingBottom: Espace.xxl, alignItems: 'center' },
  colonne: { width: '100%', maxWidth: 1000, gap: Espace.l },
  enteteSection: { flexDirection: 'row', alignItems: 'center', gap: Espace.m, flexWrap: 'wrap' },
  alerte: {
    flexDirection: 'row',
    gap: Espace.s,
    padding: Espace.m,
    borderRadius: Rayon.moyen,
    backgroundColor: Palette.ambreFond,
    alignItems: 'flex-start',
  },
  tableau: { backgroundColor: Palette.surface, borderRadius: Rayon.moyen, overflow: 'hidden' },
  ligne: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Espace.m,
    padding: Espace.m,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.ligne,
  },
  interrupteur: { flexDirection: 'row', alignItems: 'center', gap: Espace.xs, marginLeft: 'auto' },
  formulaire: { gap: Espace.s, padding: Espace.m, backgroundColor: Palette.surface, borderRadius: Rayon.moyen },
  grilleIndicateurs: { flexDirection: 'row', flexWrap: 'wrap', gap: Espace.m },
  indicateur: {
    flexGrow: 1,
    flexBasis: 220,
    gap: Espace.xs,
    padding: Espace.m,
    backgroundColor: Palette.surface,
    borderRadius: Rayon.moyen,
  },
  statut: { alignSelf: 'flex-start', paddingHorizontal: Espace.xs, paddingVertical: 2, borderRadius: Rayon.plein },
  barreLigne: { flexDirection: 'row', alignItems: 'center', gap: Espace.s },
  piste: { flex: 1, height: 12, borderRadius: 6, backgroundColor: Palette.surfaceCreuse, overflow: 'visible' },
  remplissage: { height: '100%', borderRadius: 6, backgroundColor: Palette.lagon },
  repere: { position: 'absolute', top: -3, width: 2, height: 18, backgroundColor: Palette.encre },
});
