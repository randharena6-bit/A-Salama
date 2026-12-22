"""Qualité du tri, calculée à partir des revues des médecins (src/domain/qualite.ts).
Seuils du cahier des charges : propositions à fixer avec le comité médical."""

from datetime import date, datetime, time, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app import models as m
from app.enums import DecisionRevue, Destination, Phototype, TypeRevue
from app.schemas import admin as sa


def _part(n: int, total: int) -> float | None:
    return n / total * 100 if total else None


def _atteint(valeur: float | None, cible: float, sens: str) -> bool | None:
    if valeur is None:
        return None
    return valeur >= cible if sens == "MIN" else valeur <= cible


async def calculer(session: AsyncSession, debut: date, fin: date) -> sa.Qualite:
    borne_debut = datetime.combine(debut, time.min, timezone.utc)
    borne_fin = datetime.combine(fin, time.max, timezone.utc)
    dossiers = list(
        await session.scalars(
            select(m.Dossier).where(m.Dossier.date_creation.between(borne_debut, borne_fin))
        )
    )

    def confirmations(d: m.Dossier) -> list[m.Revue]:
        return [r for r in d.revues if r.type == TypeRevue.CONFIRMATION_MEDECIN]

    revus = [d for d in dossiers if confirmations(d) and d.orientations]

    def initiale(d: m.Dossier) -> Destination:
        return d.orientations[0].destination

    def finale(d: m.Dossier) -> Destination:
        return d.orientations[-1].destination

    def accord(d: m.Dossier) -> bool:
        return confirmations(d)[-1].decision == DecisionRevue.CONFIRMEE

    urgents_reels = [d for d in revus if finale(d) == Destination.URGENCES]
    urgents_reperes = [d for d in urgents_reels if initiale(d) == Destination.URGENCES]

    par_peau = []
    for p in Phototype:
        groupe = [d for d in revus if d.phototype == p]
        par_peau.append(
            sa.AccordPeau(phototype=p, total=len(groupe), accord=_part(sum(map(accord, groupe)), len(groupe)))
        )
    taux = [g.accord for g in par_peau if g.accord is not None]
    ecart = max(taux) - min(taux) if len(taux) > 1 else None

    controles = [ph.controle for d in dossiers for ph in d.photos if ph.controle is not None]
    alertes = [d for d in revus if initiale(d) == Destination.URGENCES]
    fausses = [d for d in alertes if finale(d) != Destination.URGENCES]
    nb_accord = sum(map(accord, revus))
    nb_exploitables = sum(c.exploitable for c in controles)

    def indicateur(code, libelle, valeur, cible, sens, unite, detail) -> sa.Indicateur:
        return sa.Indicateur(
            code=code,
            libelle=libelle,
            valeur=None if valeur is None else round(valeur, 1),
            cible=cible,
            sens=sens,
            unite=unite,
            atteint=_atteint(valeur, cible, sens),
            detail=detail,
        )

    return sa.Qualite(
        periode_debut=debut,
        periode_fin=fin,
        indicateurs=[
            indicateur(
                "URGENTS",
                "Cas urgents correctement repérés",
                _part(len(urgents_reperes), len(urgents_reels)),
                95,
                "MIN",
                "%",
                f"{len(urgents_reperes)} sur {len(urgents_reels)} cas jugés urgents par un médecin. "
                "Chaque cas manqué doit être analysé.",
            ),
            indicateur(
                "ACCORD",
                "Accord des médecins avec l’orientation",
                _part(nb_accord, len(revus)),
                80,
                "MIN",
                "%",
                f"{nb_accord} orientations confirmées sur {len(revus)} revues.",
            ),
            indicateur(
                "PEAU",
                "Écart d’accord entre couleurs de peau",
                ecart,
                5,
                "MAX",
                "points",
                "Différence entre le groupe le mieux et le moins bien orienté.",
            ),
            indicateur(
                "PHOTOS",
                "Photos exploitables après guidage",
                _part(nb_exploitables, len(controles)),
                90,
                "MIN",
                "%",
                f"{len(controles)} photos contrôlées.",
            ),
        ],
        par_peau=par_peau,
        fausses_alertes=sa.FaussesAlertes(nombre=len(fausses), total=len(alertes)),
        nb_revus=len(revus),
    )


def rapport(q: sa.Qualite, auteur_id) -> m.RapportQualite:
    valeurs = {i.code: i.valeur for i in q.indicateurs}

    def taux(v: float | None) -> float | None:
        return None if v is None else round(v / 100, 4)

    fa = q.fausses_alertes
    return m.RapportQualite(
        periode_debut=q.periode_debut,
        periode_fin=q.periode_fin,
        taux_urgences_reperees=taux(valeurs["URGENTS"]),
        taux_accord_dermatologues=taux(valeurs["ACCORD"]),
        ecart_couleurs_peau=taux(valeurs["PEAU"]),
        taux_photos_exploitables=taux(valeurs["PHOTOS"]),
        taux_fausses_alertes=round(fa.nombre / fa.total, 4) if fa.total else None,
        calcule_par=auteur_id,
    )
