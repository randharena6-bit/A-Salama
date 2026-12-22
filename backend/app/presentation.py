"""Construction des réponses de l'API à partir des objets de la base."""

from app import models as m
from app.config import parametres
from app.enums import Destination, SourceOrientation, StatutDossier, TypeUtilisateur
from app.schemas import comptes as sc
from app.schemas import dossiers as sd

PREFIXE = "/api"


def compte(u: m.Utilisateur) -> sc.Compte:
    s = u.soignant
    med = s.medecin if s else None
    return sc.Compte(
        id=u.id,
        type=u.type,
        email=u.email,
        actif=u.actif,
        double_auth_active=u.double_auth_active,
        roles=sorted(r.code for r in u.roles),
        date_creation=u.date_creation,
        derniere_connexion=u.derniere_connexion,
        nom=s.nom if s else None,
        prenom=s.prenom if s else None,
        profession=s.profession if s else None,
        numero_ordre=s.numero_ordre if s else None,
        etablissement_id=s.etablissement_id if s else None,
        etablissement=s.etablissement.nom if s and s.etablissement else None,
        specialite=med.specialite if med else None,
        accepte_teleexpertise=med.accepte_teleexpertise if med else None,
        disponible=med.disponible if med else None,
    )


def profil_patient(p: m.Patient) -> sc.ProfilPatient:
    return sc.ProfilPatient(
        id=p.utilisateur_id,
        email=p.utilisateur.email,
        date_naissance=p.date_naissance,
        age=p.age(),
        langue=p.langue,
        telephone=p.telephone,
        phototype=p.phototype,
        consentements=[sc.Consentement.model_validate(c) for c in p.consentements],
    )


def orientation(o: m.Orientation) -> sd.Orientation:
    return sd.Orientation(
        id=o.id,
        destination=o.destination,
        delai=o.delai,
        niveau=o.niveau,
        raison=o.raison,
        source=o.source,
        date=o.date_emission,
        regle=o.regle.code if o.regle else None,
        rappel_aggravation=o.rappel_aggravation,
        medecin_id=o.medecin_id,
    )


def _description(d: m.Dossier) -> sd.Description | None:
    if d.type_lesion is None or d.anciennete is None:
        return None
    return sd.Description(
        type=d.type_lesion,
        anciennete=d.anciennete,
        grain_change=d.grain_change,
        resiste_traitement=bool(d.resiste_traitement),
    )


def photo(p: m.Photo, espace: str) -> sd.Photo:
    t = p.televersement
    c = p.controle
    return sd.Photo(
        id=p.id,
        date_capture=p.date_capture,
        controle=sd.Controle.model_validate(c) if c else None,
        televersement=sd.Televersement(
            statut=t.statut,
            octets_envoyes=t.octets_envoyes,
            taille_totale=t.taille_totale,
            url=f"{PREFIXE}/televersements/{p.id}",
        )
        if t and espace == "patient"
        else None,
        url=f"{PREFIXE}/soignant/photos/{p.id}"
        if espace == "soignant" and (t is None or t.statut == "TERMINE")
        else None,
    )


def message(msg: m.Message) -> sd.Message:
    auteur = msg.auteur
    est_patient = auteur is not None and auteur.type == TypeUtilisateur.PATIENT
    return sd.Message(
        id=msg.id,
        auteur="PATIENT" if est_patient else "SOIGNANT",
        nom_auteur=auteur.nom_affiche if auteur else "Compte supprimé",
        contenu=msg.contenu,
        date=msg.date_envoi,
        lu=msg.lu,
    )


def rendez_vous(r: m.DemandeRendezVous, dossier: m.Dossier | None = None) -> sd.RendezVous:
    return sd.RendezVous(
        id=r.id,
        type=r.type,
        moment=r.moment,
        creneau_souhaite=r.creneau_souhaite,
        statut=r.statut,
        date=r.date_demande,
        medecin_id=r.medecin_id,
        dossier_id=r.dossier_id,
        code_dossier=dossier.code if dossier else None,
    )


def orientations_visibles_patient(d: m.Dossier) -> list[m.Orientation]:
    """Pendant le pilote supervisé, l'orientation du moteur n'est montrée qu'après la
    relecture d'un soignant, sauf la consigne d'urgence, affichée aussitôt."""
    if not (parametres().pilote_supervise and d.statut == StatutDossier.EN_RELECTURE):
        return list(d.orientations)
    return [
        o
        for o in d.orientations
        if o.source != SourceOrientation.MOTEUR_ORIENTATION
        or o.destination in (Destination.URGENCES, Destination.RELECTURE_SOIGNANT)
    ]


def dossier_patient(d: m.Dossier) -> sd.DossierPatient:
    visibles = [orientation(o) for o in orientations_visibles_patient(d)]
    return sd.DossierPatient(
        id=d.id,
        code=d.code,
        date_creation=d.date_creation,
        date_soumission=d.date_soumission,
        statut=d.statut,
        zone=d.zone_corps,
        description=_description(d),
        reponses=d.reponses_dict,
        photos=[photo(p, "patient") for p in d.photos],
        orientations=visibles,
        orientation_courante=visibles[-1] if visibles else None,
        messages=[message(x) for x in d.messages],
        rendez_vous=[rendez_vous(r) for r in d.rendez_vous],
    )


def dossier_soignant(d: m.Dossier) -> sd.DossierSoignant:
    a = d.analyse
    oc = d.orientation_courante
    return sd.DossierSoignant(
        id=d.id,
        code=d.code,
        date_creation=d.date_creation,
        date_soumission=d.date_soumission,
        date_cloture=d.date_cloture,
        statut=d.statut,
        niveau_urgence=d.niveau_urgence,
        version_regles=d.version_regles,
        patient=sd.PatientResume(age=d.patient.age(), phototype=d.phototype),
        zone=d.zone_corps,
        description=_description(d),
        reponses=d.reponses_dict,
        photos=[photo(p, "soignant") for p in d.photos],
        analyse=sd.Analyse(
            version_modele=a.version_modele,
            date_analyse=a.date_analyse,
            incertitude=a.incertitude,
            urgence_suspectee=a.urgence_suspectee,
            niveau_estime=a.niveau_estime,
            scores=[sd.ScoreCategorie.model_validate(s) for s in sorted(a.scores, key=lambda s: -s.probabilite)],
        )
        if a
        else None,
        orientations=[orientation(o) for o in d.orientations],
        orientation_courante=orientation(oc) if oc else None,
        revues=[
            sd.Revue(
                id=r.id,
                type=r.type,
                decision=r.decision,
                motif=r.motif,
                date=r.date_revue,
                auteur=f"{r.soignant.prenom} {r.soignant.nom}",
                soignant_id=r.soignant_id,
                orientation_id=r.orientation_id,
                orientation_produite_id=r.orientation_produite_id,
            )
            for r in d.revues
        ],
        messages=[message(x) for x in d.messages],
        rendez_vous=[rendez_vous(r) for r in d.rendez_vous],
    )


def element_file(d: m.Dossier) -> sd.ElementFile:
    oc = d.orientation_courante
    return sd.ElementFile(
        id=d.id,
        code=d.code,
        statut=d.statut,
        niveau_urgence=d.niveau_urgence,
        destination=oc.destination if oc else None,
        delai=oc.delai if oc else None,
        raison=oc.raison if oc else None,
        zone=d.zone_corps,
        type_lesion=d.type_lesion,
        age_patient=d.patient.age(),
        date_creation=d.date_creation,
        date_soumission=d.date_soumission,
        messages_non_lus=sum(
            1 for x in d.messages if not x.lu and x.auteur is not None and x.auteur.type == TypeUtilisateur.PATIENT
        ),
    )


def jeu_regles(jeu: m.JeuRegles, questions: list[m.QuestionAlerte] | None = None) -> sd.JeuRegles:
    return sd.JeuRegles(
        version=jeu.version,
        valide_par_comite=jeu.valide_par_comite,
        date_validation=jeu.date_validation,
        actif=jeu.actif,
        questions=[sd.Question(code=q.code, question=q.libelle, aide=q.aide, ordre=q.ordre) for q in questions or []],
        regles=[
            sd.Regle(
                code=r.code,
                situation=r.situation,
                destination=r.destination,
                delai=r.delai,
                niveau=r.niveau,
                condition=sd.Condition.model_validate(r.condition),
            )
            for r in jeu.regles
        ],
    )
