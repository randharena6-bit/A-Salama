"""Moteur de règles d'alerte : fixe, écrit par des médecins, sans IA.

Même logique que src/domain/alertes.ts et que la fonction SQL regle_declenchee().
Le serveur réévalue les réponses avec le jeu de règles actif, sans se fier au
calcul fait sur le téléphone.
"""

import re
from collections.abc import Iterable, Mapping
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.erreurs import ErreurMetier
from app.models import JeuRegles, QuestionAlerte, RegleAlerte


def condition_satisfaite(condition: Mapping[str, Any], reponses: Mapping[str, bool]) -> bool:
    """{"toutes": [...], "une_parmi": [...]} : toutes à oui, et au moins une de la liste si elle existe."""
    oui = {code for code, valeur in reponses.items() if valeur}
    toutes = condition.get("toutes") or []
    une_parmi = condition.get("une_parmi")
    if not toutes and not une_parmi:
        return False  # une condition vide ne doit jamais déclencher d'alerte
    if any(code not in oui for code in toutes):
        return False
    return not une_parmi or any(code in oui for code in une_parmi)


def _cle_tri(regle: RegleAlerte) -> tuple[Any, ...]:
    """R2 avant R10."""
    return tuple(int(p) if p.isdigit() else p for p in re.split(r"(\d+)", regle.code))


def regle_declenchee(regles: Iterable[RegleAlerte], reponses: Mapping[str, bool]) -> RegleAlerte | None:
    return next((r for r in sorted(regles, key=_cle_tri) if condition_satisfaite(r.condition, reponses)), None)


def codes_cites(condition: Mapping[str, Any]) -> set[str]:
    return set(condition.get("toutes") or []) | set(condition.get("une_parmi") or [])


async def jeu_actif(session: AsyncSession) -> JeuRegles:
    jeu = await session.scalar(select(JeuRegles).where(JeuRegles.actif))
    if jeu is None:
        raise ErreurMetier("Aucun jeu de règles d'alerte n'est actif", statut=503, code="REGLES_ABSENTES")
    return jeu


async def questions(session: AsyncSession) -> list[QuestionAlerte]:
    return list(await session.scalars(select(QuestionAlerte).order_by(QuestionAlerte.ordre)))
