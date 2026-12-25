import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { COMPTES_DEMO, PATIENT_DEMO, dossiersDemo, journalDemo } from './demo';
import type {
  Brouillon,
  Compte,
  ComptePatient,
  DemandeRendezVous,
  Dossier,
  Journal,
  Message,
  Orientation,
  Revue,
} from './types';

/**
 * État de l'application, en mémoire.
 * Dans le prototype, l'espace patient et l'espace soignant partagent ce même état :
 * un dossier envoyé par le patient apparaît aussitôt dans la file du médecin.
 * À remplacer par l'API (FastAPI) et un stockage local chiffré.
 */
type Etat = {
  /** Patient connecté sur cet appareil. */
  patient?: ComptePatient;
  patients: ComptePatient[];
  brouillon: Brouillon;
  dossiers: Dossier[];
  comptes: Compte[];
  journal: Journal[];
  session?: Compte;
};

let compteur = 0;
export const nouvelId = (prefixe: string) => `${prefixe}${Date.now().toString(36)}${(compteur++).toString(36)}`;

function nouveauCode() {
  return `AS-${Math.floor(1000 + Math.random() * 9000)}`;
}

function creerEtatInitial(): Etat {
  return {
    patients: [PATIENT_DEMO],
    brouillon: { reponses: {} },
    dossiers: dossiersDemo(),
    comptes: COMPTES_DEMO,
    journal: journalDemo(),
  };
}

/** Un appareil peut servir à plusieurs patients : chacun ne voit que ses propres dossiers. */
const attribuer = (dossiers: Dossier[], patientId: string) =>
  dossiers.map((d) => (d.patientId ? { ...d, estMoi: d.patientId === patientId } : d));

/** Modifie le patient connecté, dans la session et dans la liste des comptes. */
function majPatient(e: Etat, f: (p: ComptePatient) => ComptePatient): Etat {
  if (!e.patient) return e;
  const patient = f(e.patient);
  return { ...e, patient, patients: e.patients.map((p) => (p.id === patient.id ? patient : p)) };
}

function useMagasin() {
  const [etat, setEtat] = useState<Etat>(creerEtatInitial);

  const majDossier = useCallback((id: string, f: (d: Dossier) => Dossier) => {
    setEtat((e) => ({ ...e, dossiers: e.dossiers.map((d) => (d.id === id ? f(d) : d)) }));
  }, []);

  const tracer = useCallback((action: Journal['action'], dossier?: string) => {
    setEtat((e) =>
      e.session
        ? {
            ...e,
            journal: [
              { id: nouvelId('j'), date: new Date().toISOString(), acteur: e.session.nom, action, dossier },
              ...e.journal,
            ],
          }
        : e,
    );
  }, []);

  const actions = useMemo(
    () => ({
      inscrirePatient(p: Omit<ComptePatient, 'id' | 'consentementService' | 'demandesDroits'>) {
        const patient: ComptePatient = { ...p, id: nouvelId('p'), consentementService: true, demandesDroits: [] };
        setEtat((e) => ({
          ...e,
          patient,
          patients: [...e.patients, patient],
          brouillon: { reponses: {} },
          dossiers: attribuer(e.dossiers, patient.id),
        }));
      },
      connecterPatient(patient: ComptePatient) {
        setEtat((e) => ({
          ...e,
          patient,
          brouillon: { reponses: {} },
          dossiers: attribuer(e.dossiers, patient.id),
        }));
      },
      deconnecterPatient() {
        setEtat((e) => ({ ...e, patient: undefined, brouillon: { reponses: {} } }));
      },
      definirConsentementEntrainement(valeur: boolean) {
        setEtat((e) => majPatient(e, (p) => ({ ...p, consentementEntrainement: valeur })));
      },
      demanderAcces() {
        setEtat((e) =>
          majPatient(e, (p) => ({
            ...p,
            demandesDroits: [...p.demandesDroits, { type: 'ACCES', date: new Date().toISOString() }],
          })),
        );
      },
      /** Supprime le compte du patient connecté et toutes ses demandes. */
      supprimerPatient() {
        setEtat((e) => ({
          ...e,
          patient: undefined,
          patients: e.patients.filter((p) => p.id !== e.patient?.id),
          brouillon: { reponses: {} },
          dossiers: e.dossiers.filter((d) => !d.patientId || d.patientId !== e.patient?.id),
        }));
      },

      majBrouillon(partiel: Partial<Brouillon>) {
        setEtat((e) => ({ ...e, brouillon: { ...e.brouillon, ...partiel } }));
      },
      nouveauBrouillon() {
        setEtat((e) => ({ ...e, brouillon: { reponses: {} } }));
      },

      /** Crée le dossier du patient de cet appareil et renvoie son identifiant. */
      creerDossier(d: Omit<Dossier, 'id' | 'code' | 'estMoi' | 'patientId' | 'patient' | 'dateCreation' | 'revues' | 'messages'>) {
        const id = nouvelId('m');
        setEtat((e) => {
          const age = e.patient?.anneeNaissance ? new Date().getFullYear() - e.patient.anneeNaissance : 0;
          const dossier: Dossier = {
            ...d,
            id,
            code: nouveauCode(),
            estMoi: true,
            patientId: e.patient?.id,
            patient: { age, nom: e.patient?.prenom ?? 'Vous' },
            dateCreation: new Date().toISOString(),
            revues: [],
            messages: [],
          };
          return { ...e, dossiers: [dossier, ...e.dossiers], brouillon: { reponses: {} } };
        });
        return id;
      },

      reviser(id: string, revue: Omit<Revue, 'id' | 'date'>, correction?: Omit<Orientation, 'date' | 'source'>) {
        const date = new Date().toISOString();
        majDossier(id, (d) => ({
          ...d,
          statut: revue.decision === 'CONFIRMEE' ? 'CONFIRME' : 'CORRIGE',
          revues: [...d.revues, { ...revue, id: nouvelId('r'), date }],
          orientations: correction
            ? [...d.orientations, { ...correction, source: 'SOIGNANT', date }]
            : d.orientations,
        }));
        tracer('MODIFICATION', id);
      },

      envoyerMessage(id: string, m: Omit<Message, 'id' | 'date'>) {
        majDossier(id, (d) => ({
          ...d,
          messages: [...d.messages, { ...m, id: nouvelId('msg'), date: new Date().toISOString() }],
        }));
      },

      demanderRendezVous(id: string, rdv: Omit<DemandeRendezVous, 'date' | 'statut'>) {
        majDossier(id, (d) => ({
          ...d,
          rendezVous: { ...rdv, date: new Date().toISOString(), statut: 'OUVERTE' },
        }));
      },

      connecter(compte: Compte) {
        setEtat((e) => ({ ...e, session: compte }));
      },
      deconnecter() {
        setEtat((e) => ({ ...e, session: undefined }));
      },
      tracer,

      enregistrerCompte(c: Compte) {
        setEtat((e) => ({
          ...e,
          comptes: e.comptes.some((x) => x.id === c.id)
            ? e.comptes.map((x) => (x.id === c.id ? c : x))
            : [...e.comptes, c],
        }));
      },
    }),
    [majDossier, tracer],
  );

  return { etat, actions };
}

type Magasin = ReturnType<typeof useMagasin>;
const Contexte = createContext<Magasin | null>(null);

export function FournisseurEtat({ children }: { children: ReactNode }) {
  const magasin = useMagasin();
  return <Contexte.Provider value={magasin}>{children}</Contexte.Provider>;
}

export function useEtat() {
  const m = useContext(Contexte);
  if (!m) throw new Error('useEtat doit être utilisé dans <FournisseurEtat>.');
  return m;
}

/** Orientation courante d'un dossier (la plus récente). */
export const orientationCourante = (d: Dossier) => d.orientations[d.orientations.length - 1];
